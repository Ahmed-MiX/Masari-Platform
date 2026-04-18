import express from "express";
import cors from "cors";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { config as dotenvConfig } from "dotenv";
import { analyzeCourseFileContent, analyzeRoadmapSelection, analyzeSkillGap } from "./analysisEngine.js";
import { extractTextFromCourseFile, extractSkillsFromText, validateCurriculumFile } from "./courseFileParser.js";
import { getAllFields, getAllMajors, getFullRoadmapData, getRoadmapsForMajor, getMajorRecommendation } from "./sqliteRoadmapService.js";
import { analyzeCurriculum } from "./curriculumAnalyzer.js";
import { generateRoadmapFromCurriculum, generateRoadmapForMajorWithAI } from "./opencodeService.js";
import { hasCurriculumFile } from "./curriculumFileLoader.js";
import { getCachedRoadmap, saveRoadmapToCache, clearRoadmapCache, getCacheStats } from "./aiRoadmapCache.js";
import { validateEnvironment } from "./startupValidator.js";

// Load .env from project root (one level up from backend/)
const __serverDir = path.dirname(fileURLToPath(import.meta.url));
dotenvConfig({ path: path.resolve(__serverDir, '..', '.env') });

// --- STARTUP VALIDATION ---
validateEnvironment();

const app = express();
const PORT = Number(process.env.AI_BACKEND_PORT || 8787);
const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434/api/generate";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen3:8b";

// --- Disk-based upload using OS temp directory (cross-platform) ---
const UPLOAD_DIR = path.join(os.tmpdir(), "masari-uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const uniqueHex = crypto.randomBytes(12).toString("hex");
    const safeExt = path.extname(file.originalname || "").toLowerCase() || ".bin";
    cb(null, `${Date.now()}-${uniqueHex}${safeExt}`);
  },
});

const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

// Guaranteed file cleanup utility
function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.error(`[cleanup] Failed to delete temp file ${filePath}:`, err.message);
  }
}

// Fallback skills when Ollama is unreachable or crashes
const FALLBACK_SKILLS = [
  "Problem Solving", "Communication", "Documentation",
  "Critical Thinking", "Team Collaboration",
];

// --- PROBLEM 2 FIX: In-memory store for background LLM job results ---
// Stores completed Ollama results keyed by jobId for optional polling.
// Auto-evicts entries older than 10 minutes to prevent memory leaks.
const backgroundResults = new Map();
const BG_RESULT_TTL_MS = 10 * 60 * 1000;
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of backgroundResults) {
    if (now - (entry.completedAt || 0) > BG_RESULT_TTL_MS) {
      backgroundResults.delete(key);
    }
  }
}, 60_000);

// --- DYNAMIC CORS: Reads CORS_ORIGIN from .env, falls back to allow-all in development ---
const corsOptions = {
  origin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',')
    : true, // true = reflect request origin (accept all, for development)
  credentials: true,
};
app.use(cors(corsOptions));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "masari-ai-backend", port: PORT });
});

async function generateOllamaSummary(result) {
  const prompt = [
    "You are a career advisor assistant.",
    "Summarize the student's skill gap result in 5 concise bullet points.",
    "Use plain Arabic language.",
    `Gap Percent: ${result.summary.gapPercent}%`,
    `Readiness Percent: ${result.summary.readinessPercent}%`,
    "Top gaps:",
    ...result.skillGaps.slice(0, 5).map((item) => `${item.skill}: ${item.gapPercent}% (${item.priority})`),
    "Give a compact 4-week study plan.",
  ].join("\n");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000); // 60s timeout

  try {
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt,
        stream: false,
        options: {
          temperature: 0.2,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Ollama failed: ${response.status}`);
    }

    const json = await response.json();
    return json.response || "";
  } finally {
    clearTimeout(timeout);
  }
}

function toBoolean(value, fallback = true) {
  if (value === undefined || value === null || value === "") return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function safeJsonParseFromText(text) {
  const source = String(text || "").trim();
  if (!source) return null;

  try {
    return JSON.parse(source);
  } catch {
    // Try extracting JSON object from markdown/code fences or extra text.
    const fenced = source.match(/```json\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1]);
      } catch {
        // continue
      }
    }

    const objectStart = source.indexOf("{");
    const objectEnd = source.lastIndexOf("}");
    if (objectStart >= 0 && objectEnd > objectStart) {
      const candidate = source.slice(objectStart, objectEnd + 1);
      try {
        return JSON.parse(candidate);
      } catch {
        return null;
      }
    }

    return null;
  }
}

async function extractCourseInsightsWithOllama({ text, major, category, courseName }) {
  const compactText = String(text || "").slice(0, 22000);
  const prompt = [
    "You are a strict academic course analyzer.",
    "Task: infer the course identity and extract only skills that are clearly grounded in the provided content.",
    "Rules:",
    "1) Do NOT hallucinate skills.",
    "2) Keep skills concise and technical.",
    "3) Output JSON only, no explanation.",
    "4) Return between 4 and 16 skills.",
    "JSON schema:",
    "{",
    '  "inferredCourseTitle": "string",',
    '  "confidencePercent": number,',
    '  "skills": ["string"],',
    '  "topics": ["string"],',
    '  "evidence": [{"skill":"string","evidence":"string"}]',
    "}",
    `Major: ${major || "Unknown"}`,
    `Category: ${category || "Unknown"}`,
    `CourseNameHint: ${courseName || "Unknown"}`,
    "Course content:",
    compactText,
  ].join("\n");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000); // 90s timeout for extraction

  try {
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt,
        stream: false,
        format: "json",
        options: {
          temperature: 0.1,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Ollama extraction failed: ${response.status}`);
    }

    const json = await response.json();
    const parsed = safeJsonParseFromText(json.response || "");
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Ollama returned non-JSON extraction payload");
    }

    return {
      inferredCourseTitle: String(parsed.inferredCourseTitle || "").trim(),
      confidencePercent: Number(parsed.confidencePercent || 0),
      skills: Array.isArray(parsed.skills) ? parsed.skills.map((item) => String(item || "").trim()).filter(Boolean) : [],
      topics: Array.isArray(parsed.topics) ? parsed.topics.map((item) => String(item || "").trim()).filter(Boolean) : [],
      evidence: Array.isArray(parsed.evidence) ? parsed.evidence : [],
    };
  } finally {
    clearTimeout(timeout);
  }
}

app.post("/api/ai/analyze-gap", async (req, res) => {
  try {
    const result = analyzeSkillGap(req.body || {});

    const useOllama = Boolean(req.body?.options?.useOllamaSummary);
    let aiNarrative = "";

    if (useOllama) {
      try {
        aiNarrative = await generateOllamaSummary(result);
      } catch (error) {
        aiNarrative = "";
        result.summary.ollamaWarning = error.message;
      }
    }

    res.json({
      ok: true,
      result: {
        ...result,
        aiNarrative,
      },
    });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unexpected analysis error",
    });
  }
});

app.post("/api/ai/roadmap-analysis", async (req, res) => {
  try {
    const result = analyzeRoadmapSelection(req.body || {});

    const useOllama = Boolean(req.body?.options?.useOllamaSummary);
    let aiNarrative = "";

    if (useOllama) {
      try {
        aiNarrative = await generateOllamaSummary(result);
      } catch (error) {
        aiNarrative = "";
        result.summary.ollamaWarning = error.message;
      }
    }

    res.json({
      ok: true,
      result: {
        ...result,
        aiNarrative,
      },
    });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unexpected roadmap analysis error",
    });
  }
});

app.post("/api/ai/analyze-course-file", upload.single("file"), async (req, res) => {
  const uploadedPath = req.file?.path || null;
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: "Course file is required" });
    }

    // ── PHASE A: FAST SYNCHRONOUS WORK (runs in < 500ms) ─────────────

    // A1: Read file from disk into buffer (fast I/O)
    const fileBuffer = fs.readFileSync(uploadedPath);

    // A2: Extract raw text via pdf-parse / mammoth (fast, < 200ms)
    const fileText = await extractTextFromCourseFile({
      buffer: fileBuffer,
      mimetype: req.file.mimetype,
      originalname: req.file.originalname,
    });

    // A3: Parse market requirements from request body (fast JSON parse)
    let parsedMarketRequirements = [];
    try {
      parsedMarketRequirements = req.body?.marketRequirements ? JSON.parse(req.body.marketRequirements) : [];
    } catch {
      parsedMarketRequirements = [];
    }

    // A4: Keyword-based skill extraction (instant, no LLM)
    const keywordSkills = extractSkillsFromText(fileText);
    const immediateLlmExtraction = {
      inferredCourseTitle: req.body?.courseName || req.file.originalname || "",
      confidencePercent: 0,
      skills: keywordSkills.length > 0 ? keywordSkills : FALLBACK_SKILLS,
      topics: [],
      evidence: [],
    };

    // A5: Run deterministic analysis engine with keyword skills
    const result = analyzeCourseFileContent({
      fileText,
      courseCode: req.body?.courseCode,
      courseName: req.body?.courseName,
      major: req.body?.major,
      category: req.body?.category,
      marketRequirements: parsedMarketRequirements,
      llmExtraction: immediateLlmExtraction,
    });

    // A6: Generate a unique job ID for background tracking
    const jobId = crypto.randomBytes(8).toString("hex");
    const useLlmExtraction = toBoolean(req.body?.useLlmExtraction, true);

    // ── PHASE B: IMMEDIATE RESPONSE (HTTP 202 Accepted) ──────────────
    // The frontend receives usable data within milliseconds.
    // The LLM result will be available via jobId if polling is added later.
    res.status(202).json({
      ok: true,
      async: true,
      jobId,
      result: {
        ...result,
        llm: {
          enabled: useLlmExtraction,
          model: useLlmExtraction ? OLLAMA_MODEL : null,
          warning: useLlmExtraction
            ? "LLM processing in background. Keyword-based extraction used for immediate response."
            : null,
          usedFallback: true,
          jobId,
        },
        file: {
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
          size: req.file.size,
        },
      },
    });

    // ── PHASE C: FIRE-AND-FORGET BACKGROUND LLM PROCESSING ───────────
    // This detached promise does NOT block the HTTP response or event loop.
    // File cleanup is deferred to .finally() so the file persists during processing.
    if (useLlmExtraction) {
      const bgContext = {
        text: fileText,
        major: req.body?.major,
        category: req.body?.category,
        courseName: req.body?.courseName,
      };

      extractCourseInsightsWithOllama(bgContext)
        .then((ollamaResult) => {
          backgroundResults.set(jobId, {
            status: "done",
            data: ollamaResult,
            completedAt: Date.now(),
          });
          console.log(`[bg-llm] Job ${jobId} completed successfully. Extracted ${ollamaResult.skills?.length || 0} skills.`);
        })
        .catch((error) => {
          backgroundResults.set(jobId, {
            status: "error",
            error: error instanceof Error ? error.message : "Unknown LLM error",
            completedAt: Date.now(),
          });
          console.error(`[bg-llm] Job ${jobId} failed silently:`, error.message || error);
        })
        .finally(() => {
          // DEFERRED CLEANUP: file stays on disk until Ollama is done
          safeUnlink(uploadedPath);
        });
    } else {
      // No background LLM requested, clean up immediately
      safeUnlink(uploadedPath);
    }

  } catch (error) {
    // Early failure (file read, text extraction, etc.) - clean up and respond
    safeUnlink(uploadedPath);
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unexpected course file analysis error",
    });
  }
  // NOTE: No finally block - cleanup is managed by Phase C (.finally) or catch block
});

app.post("/api/ai/analyze-course-files-batch", upload.array("files", 20), async (req, res) => {
  const uploadedPaths = (Array.isArray(req.files) ? req.files : []).map((f) => f.path).filter(Boolean);
  try {
    const files = Array.isArray(req.files) ? req.files : [];
    if (!files.length) {
      return res.status(400).json({ ok: false, error: "At least one course file is required" });
    }

    // Read each file from disk into buffer sequentially to avoid RAM spikes
    const extractedFileTexts = [];
    for (const file of files) {
      const fileBuffer = fs.readFileSync(file.path);
      const text = await extractTextFromCourseFile({
        buffer: fileBuffer,
        mimetype: file.mimetype,
        originalname: file.originalname,
      });
      extractedFileTexts.push(text);
    }

    let parsedMarketRequirements = [];
    try {
      parsedMarketRequirements = req.body?.marketRequirements ? JSON.parse(req.body.marketRequirements) : [];
    } catch {
      parsedMarketRequirements = [];
    }

    const useLlmExtraction = toBoolean(req.body?.useLlmExtraction, true);
    let llmExtraction = null;
    let llmWarning = "";
    let usedFallback = false;

    if (useLlmExtraction) {
      try {
        llmExtraction = await extractCourseInsightsWithOllama({
          text: extractedFileTexts.join(" "),
          major: req.body?.major,
          category: req.body?.category,
          courseName: req.body?.courseName,
        });
      } catch (error) {
        llmWarning = error instanceof Error ? error.message : "Failed to run LLM extraction";
        // FALLBACK: extract skills from combined text via keyword matching
        const keywordSkills = extractSkillsFromText(extractedFileTexts.join(" "));
        llmExtraction = {
          inferredCourseTitle: req.body?.courseName || "",
          confidencePercent: 0,
          skills: keywordSkills.length > 0 ? keywordSkills : FALLBACK_SKILLS,
          topics: [],
          evidence: [],
        };
        usedFallback = true;
      }
    }

    const result = analyzeCourseFileContent({
      fileTexts: extractedFileTexts,
      fileText: extractedFileTexts.join(" "),
      sourceFiles: files.map((file) => ({
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
      })),
      courseCode: req.body?.courseCode,
      courseName: req.body?.courseName,
      major: req.body?.major,
      category: req.body?.category,
      marketRequirements: parsedMarketRequirements,
      llmExtraction,
    });

    res.json({
      ok: true,
      result: {
        ...result,
        llm: {
          enabled: useLlmExtraction,
          model: useLlmExtraction ? OLLAMA_MODEL : null,
          warning: llmWarning || null,
          usedFallback,
        },
      },
    });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unexpected batch course file analysis error",
    });
  } finally {
    // BULLETPROOF CLEANUP: delete ALL temp files no matter what happened
    for (const filePath of uploadedPaths) {
      safeUnlink(filePath);
    }
  }
});

app.get("/api/roadmaps/fields", (_req, res) => {
  try {
    const fields = getAllFields();
    res.json({
      ok: true,
      fields,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to fetch fields',
    });
  }
});

app.get("/api/roadmaps/majors", (_req, res) => {
  try {
    const majors = getAllMajors();
    res.json({
      ok: true,
      majors,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to fetch majors',
    });
  }
});

app.get("/api/roadmaps/major/:majorId/fields", (req, res) => {
  try {
    const { majorId } = req.params;
    const roadmaps = getRoadmapsForMajor(majorId);
    res.json({
      ok: true,
      roadmaps,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to fetch roadmaps',
    });
  }
});

app.post("/api/roadmaps/recommend-major", async (req, res) => {
  try {
    const { fieldId } = req.body;
    
    if (!fieldId) {
      return res.status(400).json({
        ok: false,
        error: 'fieldId is required',
      });
    }
    
    const recommendation = getMajorRecommendation(Number(fieldId));
    
    if (!recommendation) {
      return res.status(404).json({
        ok: false,
        error: 'No major recommendation available for this field',
      });
    }
    
    res.json({
      ok: true,
      recommendation,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to get major recommendation',
    });
  }
});

app.get("/api/roadmaps/field/:fieldId/major/:majorId", async (req, res) => {
  try {
    const { fieldId, majorId } = req.params;
    const { major, fieldName, language = 'en' } = req.query;
    
    // Set extended timeout for AI generation (120 seconds)
    res.setTimeout(120000);
    
    // AI-First: Try to generate with AI if major name is provided and curriculum file exists
    if (major && hasCurriculumFile(major)) {
      // Check cache first
      const cachedRoadmap = getCachedRoadmap(fieldId, major, language);
      if (cachedRoadmap) {
        console.log(`[API] ✓ Cache hit for field=${fieldId}, major=${major} (access #${cachedRoadmap.accessCount})`);
        return res.json({
          ok: true,
          source: 'ai-cache',
          data: {
            roadmap: {
              field: { id: Number(fieldId), name: fieldName || 'Unknown' },
              major: { id: Number(majorId), name: major },
              ratings: {
                gap: cachedRoadmap.gap_rating,
                alignment: cachedRoadmap.alignment_rating,
                gapPercent: Math.round(cachedRoadmap.gap_rating * 100),
                alignmentPercent: Math.round(cachedRoadmap.alignment_rating * 100),
              },
            },
            curriculum: {
              totalCourses: cachedRoadmap.courses?.length || 0,
              courses: (cachedRoadmap.courses || []).map((course, index) => ({
                id: index,
                code: course.code,
                name: course.name,
                description: course.description || '',
                explanation: course.explanation,
                skills: course.skills || [],
                semester: course.semester,
              })),
              skillCoverage: [],
            },
            externals: {
              total: cachedRoadmap.externals?.length || 0,
              resources: (cachedRoadmap.externals || []).map((ext, index) => ({
                id: index,
                name: ext.name,
                explanation: ext.explanation,
                type: ext.type,
              })),
            },
            recommendations: cachedRoadmap.recommendations || [],
          },
        });
      }
      
      try {
        console.log(`[API] AI-first: Generating roadmap for field=${fieldId}, major=${major}`);
        
        // Set AI generation timeout
        const AI_TIMEOUT = 120000; // 120 seconds
        
        const roadmap = await Promise.race([
          generateRoadmapForMajorWithAI({
            field: fieldName || 'Unknown Field',
            major,
            language,
          }),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('AI generation timeout after 120s')), AI_TIMEOUT)
          ),
        ]);
        
        console.log(`[API] ✓ AI generation successful for ${major}`);
        
        // Save to cache
        saveRoadmapToCache(fieldId, major, fieldName || 'Unknown', roadmap, language);
        
        // Return AI-generated roadmap with metadata
        return res.json({
          ok: true,
          source: 'ai-generated',
          data: {
            roadmap: {
              field: { id: Number(fieldId), name: fieldName || 'Unknown' },
              major: { id: Number(majorId), name: major },
              ratings: {
                gap: roadmap.gap_rating,
                alignment: roadmap.alignment_rating,
                gapPercent: Math.round(roadmap.gap_rating * 100),
                alignmentPercent: Math.round(roadmap.alignment_rating * 100),
              },
            },
            curriculum: {
              totalCourses: roadmap.courses.length,
              courses: roadmap.courses.map((course, index) => ({
                id: index,
                code: course.code,
                name: course.name,
                description: course.description || '',
                explanation: course.explanation,
                skills: course.skills || [],
                semester: course.semester,
              })),
              skillCoverage: [],
            },
            externals: {
              total: roadmap.externals.length,
              resources: roadmap.externals.map((ext, index) => ({
                id: index,
                name: ext.name,
                explanation: ext.explanation,
                type: ext.type,
              })),
            },
            recommendations: roadmap.recommendations,
          },
        });
      } catch (aiError) {
        // AI failed, fall back to database
        console.warn(`[API] ✗ AI generation failed for ${major}, falling back to database:`, aiError.message);
        console.warn(`[API] Error stack:`, aiError.stack);
      }
    }
    
    // Database fallback
    console.log(`[API] Using database fallback for field=${fieldId}, major=${majorId}`);
    const result = analyzeCurriculum(Number(fieldId), Number(majorId));
    res.json({
      ...result,
      source: 'database',
    });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to analyze curriculum',
    });
  }
});

app.post("/api/roadmaps/generate", upload.array("files", 10), async (req, res) => {
  const jobId = crypto.randomUUID();
  
  try {
    const { field, major, language } = req.body;
    
    if (!field || !major) {
      return res.status(400).json({ ok: false, error: 'Missing field or major' });
    }
    
    // Check if this is a CS/CE major with stored curriculum
    if (hasCurriculumFile(major)) {
      console.log(`[API] Using stored curriculum for ${major}`);
      try {
        const roadmap = await generateRoadmapForMajorWithAI({
          field,
          major,
          language: language || 'en',
        });
        
        return res.json({ 
          ok: true, 
          roadmap, 
          jobId,
          source: 'ai-with-stored-curriculum',
        });
      } catch (aiError) {
        console.warn(`[API] AI with stored curriculum failed, processing uploaded files:`, aiError.message);
      }
    }
    
    // Process uploaded files
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ ok: false, error: 'No files uploaded' });
    }
    
    // Validate each file
    for (const file of req.files) {
      const ext = path.extname(file.originalname).toLowerCase().slice(1);
      const content = await fs.promises.readFile(file.path);
      
      const isValid = await validateCurriculumFile(content, ext)
      if (!isValid) {
        // Cleanup invalid file
        safeUnlink(file.path)
        return res.status(400).json({ 
          ok: false, 
          error: `Invalid file content: ${file.originalname}. Please upload actual curriculum documents.` 
        });
      }
    }
    
    // Extract text from all files
    let curriculumText = '';
    for (const file of req.files) {
      const ext = path.extname(file.originalname).toLowerCase().slice(1);
      const content = await fs.promises.readFile(file.path);
      
      const text = await extractTextFromCourseFile({ 
        buffer: content, 
        mimetype: file.mimetype, 
        originalname: file.originalname 
      });
      
      curriculumText += text + '\n\n';
      
      // Delete file immediately after processing
      safeUnlink(file.path);
    }
    
    // Generate roadmap with AI
    const roadmap = await generateRoadmapFromCurriculum({
      field,
      major,
      curriculum: curriculumText,
      language: language || 'en'
    });
    
    res.json({ ok: true, roadmap, jobId });
    
  } catch (error) {
    console.error('AI roadmap generation failed:', error);
    
    // Cleanup uploaded files on error
    if (req.files) {
      req.files.forEach(f => safeUnlink(f.path));
    }
    
    res.status(500).json({ 
      ok: false, 
      error: error.message,
      supportEmail: 'support@masari.edu.sa'
    });
  }
});

// Clear AI cache for specific field/major
app.post("/api/roadmaps/clear-cache", (req, res) => {
  try {
    const { fieldId, majorName, language = 'en' } = req.body;
    
    if (!fieldId || !majorName) {
      return res.status(400).json({
        ok: false,
        error: 'fieldId and majorName are required',
      });
    }
    
    const cleared = clearRoadmapCache(fieldId, majorName, language);
    
    res.json({
      ok: true,
      cleared,
      message: cleared ? 'Cache cleared successfully' : 'No cache found to clear',
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

// Get cache statistics
app.get("/api/roadmaps/cache-stats", (req, res) => {
  try {
    const stats = getCacheStats();
    
    res.json({
      ok: true,
      stats,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

// Test route
app.get("/api/test-route", (req, res) => {
  res.json({ ok: true, message: 'Test route works!' });
});

app.listen(PORT, () => {
  console.log(`Masari AI backend running on http://localhost:${PORT}`);
});

// --- GRACEFUL SHUTDOWN: Prevent SQLite DB locks on process exit ---
function gracefulShutdown(signal) {
  console.log(`\n[${signal}] Shutting down Masari AI backend...`);
  process.exit(0);
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
