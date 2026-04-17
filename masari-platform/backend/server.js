import express from "express";
import cors from "cors";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { analyzeCourseFileContent, analyzeRoadmapSelection, analyzeSkillGap } from "./analysisEngine.js";
import { extractTextFromCourseFile, extractSkillsFromText, validateCurriculumFile } from "./courseFileParser.js";
import { getAllFields, getAllMajors, getFullRoadmapData, getRoadmapsForMajor } from "./sqliteRoadmapService.js";
import { analyzeCurriculum } from "./curriculumAnalyzer.js";
import { generateRoadmapFromCurriculum } from "./opencodeService.js";

const app = express();
const PORT = Number(process.env.AI_BACKEND_PORT || 8787);
const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434/api/generate";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen3:8b";

// --- PROBLEM 1 FIX: Disk-based upload to prevent V8 Heap exhaustion ---
const UPLOAD_DIR = path.resolve("tmp", "masari-uploads");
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

app.use(cors());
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
  });

  if (!response.ok) {
    throw new Error(`Ollama failed: ${response.status}`);
  }

  const json = await response.json();
  return json.response || "";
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

app.get("/api/roadmaps/field/:fieldId/major/:majorId", (req, res) => {
  try {
    const { fieldId, majorId } = req.params;
    const result = analyzeCurriculum(Number(fieldId), Number(majorId));
    res.json(result);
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

app.listen(PORT, () => {
  console.log(`Masari AI backend running on http://localhost:${PORT}`);
});
