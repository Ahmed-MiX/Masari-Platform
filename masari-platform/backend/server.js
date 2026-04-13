import express from "express";
import cors from "cors";
import multer from "multer";
import { analyzeCourseFileContent, analyzeRoadmapSelection, analyzeSkillGap } from "./analysisEngine.js";
import { extractTextFromCourseFile } from "./courseFileParser.js";

const app = express();
const PORT = Number(process.env.AI_BACKEND_PORT || 8787);
const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434/api/generate";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen3:8b";
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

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
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: "Course file is required" });
    }

    const fileText = await extractTextFromCourseFile({
      buffer: req.file.buffer,
      mimetype: req.file.mimetype,
      originalname: req.file.originalname,
    });

    let parsedMarketRequirements = [];
    try {
      parsedMarketRequirements = req.body?.marketRequirements ? JSON.parse(req.body.marketRequirements) : [];
    } catch {
      parsedMarketRequirements = [];
    }

    const useLlmExtraction = toBoolean(req.body?.useLlmExtraction, true);
    let llmExtraction = null;
    let llmWarning = "";

    if (useLlmExtraction) {
      try {
        llmExtraction = await extractCourseInsightsWithOllama({
          text: fileText,
          major: req.body?.major,
          category: req.body?.category,
          courseName: req.body?.courseName,
        });
      } catch (error) {
        llmWarning = error instanceof Error ? error.message : "Failed to run LLM extraction";
      }
    }

    const result = analyzeCourseFileContent({
      fileText,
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
        },
        file: {
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
          size: req.file.size,
        },
      },
    });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unexpected course file analysis error",
    });
  }
});

app.post("/api/ai/analyze-course-files-batch", upload.array("files", 20), async (req, res) => {
  try {
    const files = Array.isArray(req.files) ? req.files : [];
    if (!files.length) {
      return res.status(400).json({ ok: false, error: "At least one course file is required" });
    }

    const extractedFileTexts = await Promise.all(files.map((file) => {
      return extractTextFromCourseFile({
        buffer: file.buffer,
        mimetype: file.mimetype,
        originalname: file.originalname,
      });
    }));

    let parsedMarketRequirements = [];
    try {
      parsedMarketRequirements = req.body?.marketRequirements ? JSON.parse(req.body.marketRequirements) : [];
    } catch {
      parsedMarketRequirements = [];
    }

    const useLlmExtraction = toBoolean(req.body?.useLlmExtraction, true);
    let llmExtraction = null;
    let llmWarning = "";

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
        },
      },
    });
  } catch (error) {
    res.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unexpected batch course file analysis error",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Masari AI backend running on http://localhost:${PORT}`);
});
