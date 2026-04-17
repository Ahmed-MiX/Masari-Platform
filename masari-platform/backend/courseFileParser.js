import JSZip from "jszip";
import mammoth from "mammoth";

function decodeBuffer(buffer) {
  return Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []);
}

function cleanText(text) {
  return String(text || "")
    .replace(/\r/g, " ")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function unique(items) {
  return Array.from(new Set(items.filter(Boolean)));
}

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countKeywordOccurrences(text, keyword) {
  const source = String(text || "").toLowerCase();
  const term = String(keyword || "").toLowerCase().trim();
  if (!term) return 0;

  // Match the keyword as a standalone token/phrase, not as a substring inside other words.
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(term)}([^a-z0-9]|$)`, "g");
  const matches = source.match(pattern);
  return matches ? matches.length : 0;
}

const KEYWORD_MAP = [
  { skill: "API Design", keywords: ["api", "rest", "graphql", "endpoint", "microservice"] },
  { skill: "Node.js", keywords: ["node", "express", "backend", "server-side"] },
  { skill: "Python", keywords: ["python", "jupyter", "notebook"] },
  { skill: "SQL", keywords: ["sql", "database", "relational", "query"] },
  { skill: "Data Analysis", keywords: ["data analysis", "dashboard", "visualization", "analytics"], minHits: 2 },
  { skill: "Statistics", keywords: ["statistics", "probability", "distribution", "hypothesis", "regression"], minHits: 2 },
  { skill: "Testing", keywords: ["testing", "test case", "unit test", "integration test", "qa"] },
  { skill: "CI/CD", keywords: ["ci/cd", "pipeline", "deployment", "github actions", "automation"], minHits: 2 },
  { skill: "Git", keywords: ["git", "version control", "branch", "commit", "repository"], minHits: 2 },
  { skill: "C/C++", keywords: ["c++", "c language", "c programming", "pointer", "memory"] },
  { skill: "Embedded Programming", keywords: ["embedded", "firmware", "microcontroller", "arduino", "stm32"] },
  { skill: "Microcontrollers", keywords: ["microcontroller", "mcu", "embedded", "sensor"] },
  { skill: "Networking", keywords: ["network", "routing", "switching", "tcp", "udp", "dns"] },
  { skill: "Linux", keywords: ["linux", "shell", "bash", "unix", "terminal"] },
  { skill: "Cloud", keywords: ["cloud", "aws", "azure", "gcp", "devops"], minHits: 2 },
  { skill: "Monitoring", keywords: ["monitoring", "observability", "logs", "metrics", "alerting"], minHits: 2 },
  { skill: "Security Basics", keywords: ["security", "authentication", "authorization", "threat", "vulnerability"] },
  { skill: "Requirements Analysis", keywords: ["requirements", "elicitation", "stakeholder", "business need"], minHits: 2 },
  { skill: "Process Mapping", keywords: ["process", "flowchart", "workflow", "bpmn"], minHits: 2 },
  { skill: "Documentation", keywords: ["documentation", "specification", "report", "write-up"], minHits: 2 },
  { skill: "Communication", keywords: ["presentation", "communication", "teamwork", "collaboration"], minHits: 2 },
  { skill: "Project Planning", keywords: ["project plan", "milestone", "schedule", "timeline"], minHits: 2 },
  { skill: "Model Evaluation", keywords: ["model evaluation", "accuracy", "precision", "recall", "f1"] },
  { skill: "Machine Learning", keywords: ["machine learning", "classification", "prediction", "training model"] },
  { skill: "UI/UX", keywords: ["ui", "ux", "ui design", "ux design", "prototype", "figma", "user experience"], minHits: 2 },
];

export function extractSkillSignalsFromText(text) {
  const normalized = cleanText(text).toLowerCase();
  const scored = KEYWORD_MAP.map((entry) => {
    const matchedKeywords = [];
    const hits = entry.keywords.reduce((count, keyword) => {
      const keywordHits = countKeywordOccurrences(normalized, keyword);
      if (keywordHits > 0) {
        matchedKeywords.push(keyword);
      }
      return count + keywordHits;
    }, 0);

    return {
      skill: entry.skill,
      hits,
      matchedKeywords,
      minHits: entry.minHits || 1,
    };
  })
    .filter((item) => item.hits >= item.minHits)
    .sort((a, b) => b.hits - a.hits);

  return scored;
}

export function extractSkillsFromText(text) {
  const skills = extractSkillSignalsFromText(text).map((item) => item.skill);

  return unique(skills);
}

import { extractTextFromODT, validateODTFile } from './odtParser.js'

async function parsePdf(buffer) {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: decodeBuffer(buffer) });
  try {
    const result = await parser.getText();
    return cleanText(result.text);
  } finally {
    await parser.destroy();
  }
}

async function parseOdt(buffer) {
  return extractTextFromODT(buffer)
}

async function parseDocx(buffer) {
  const result = await mammoth.extractRawText({ buffer: decodeBuffer(buffer) });
  return cleanText(result.value);
}

async function parsePptx(buffer) {
  const zip = await JSZip.loadAsync(decodeBuffer(buffer));
  const slideFiles = Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name));
  const texts = [];

  for (const fileName of slideFiles) {
    const xml = await zip.files[fileName].async("string");
    const fragments = xml.match(/<a:t[^>]*>(.*?)<\/a:t>/g) || [];
    const cleaned = fragments.map((fragment) => fragment.replace(/<[^>]+>/g, ""));
    texts.push(...cleaned);
  }

  return cleanText(texts.join(" "));
}

export async function extractTextFromCourseFile({ buffer, mimetype = "", originalname = "" }) {
  const ext = originalname.split(".").pop()?.toLowerCase() || "";
  const mime = String(mimetype || "").toLowerCase();

  if (mime.includes("pdf") || ext === "pdf") {
    return parsePdf(buffer);
  }

  if (mime.includes("word") || ext === "docx") {
    return parseDocx(buffer);
  }

  if (mime.includes("presentation") || ext === "pptx") {
    return parsePptx(buffer);
  }

  if (ext === "ppt") {
    throw new Error("Legacy .ppt files are not supported yet. Please save/export the file as .pptx and upload again.");
  }

  if (ext === "odt" || mime.includes("opendocument")) {
    return parseOdt(buffer)
  }

  if (mime.startsWith("text/") || ext === "txt" || ext === "md" || ext === "csv") {
    return cleanText(Buffer.from(buffer).toString("utf8"));
  }

  throw new Error("Unsupported file type. Use PDF, DOCX, DOC, ODT, PPTX, TXT, MD, or CSV.");
}

// Curriculum keyword validation (English and Arabic)
const CURRICULUM_KEYWORDS_EN = [
  'course', 'curriculum', 'semester', 'credit', 'university', 'major',
  'program', 'degree', 'study', 'plan', 'description', 'prerequisite',
  'hour', 'week', 'lecture', 'lab', 'tutorial'
]

const CURRICULUM_KEYWORDS_AR = [
  'مقرر', 'منهج', 'فصل', 'ساعة', 'جامعة', 'تخصص',
  'برنامج', 'درجة', 'دراسة', 'خطة', 'وصف', 'متطلب',
  'محاضرة', 'معمل', 'أسبوع'
]

export async function validateCurriculumFile(buffer, ext) {
  try {
    let sampleText = ''
    
    // Extract small sample for validation
    if (ext === 'pdf') {
      const { PDFParse } = await import("pdf-parse")
      const parser = new PDFParse({ data: decodeBuffer(buffer) })
      try {
        const result = await parser.getText()
        sampleText = result.text.slice(0, 500).toLowerCase()
      } finally {
        await parser.destroy()
      }
    } else if (ext === 'docx' || ext === 'doc') {
      const result = await mammoth.extractRawText({ buffer: decodeBuffer(buffer) })
      sampleText = result.value.slice(0, 500).toLowerCase()
    } else if (ext === 'odt') {
      sampleText = (await extractTextFromODT(buffer)).slice(0, 500).toLowerCase()
    } else {
      sampleText = Buffer.from(buffer).toString('utf8').slice(0, 500).toLowerCase()
    }
    
    // Check for curriculum keywords
    const hasEnglishKeywords = CURRICULUM_KEYWORDS_EN.some(k => sampleText.includes(k))
    const hasArabicKeywords = CURRICULUM_KEYWORDS_AR.some(k => sampleText.includes(k))
    
    return hasEnglishKeywords || hasArabicKeywords
  } catch (error) {
    console.error('File validation error:', error.message)
    return false
  }
}
