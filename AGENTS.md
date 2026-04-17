# Masari Platform - Agent Instructions

AI-powered career roadmap platform for PSAU (Prince Sattam bin Abdulaziz University) students.

**Last Updated:** April 17, 2026  
**Current Branch:** main  
**Node Version:** 24.14.1

---

## Recent Changes (April 17, 2026)

**✅ Fixed: Blank Screen on Cached Results**
- Backend now returns properly structured cached responses with `roadmap`, `curriculum`, `externals` wrappers
- Frontend sets `phase='aiLoading'` BEFORE fetching to show loading state
- Added `loadingMode` state to distinguish curriculum vs file upload flows

**✅ Fixed: Only 10 Fields When Skipping Quiz**
- Added `showAllFields` toggle button to display all 53 fields
- Default: Shows top 10 fields with info message
- Toggle: Shows all fields when clicked

**✅ New: Semester Tree View**
- Replaced flat course grid with semester-by-semester progression tree
- Features: Collapsible semesters, color progression, curved connectors, responsive layout
- Component: `src/components/SemesterTree.jsx`
- Courses automatically grouped by semester field (1-8)

**✅ Enhanced: Loading State**
- `AILoadingState` now supports two modes: `curriculum` (4 steps) and `files` (3 steps)
- Shows detailed progress with animated checklist
- Different time estimates for each mode

---

## Quick Start (Copy-Paste Commands)

```bash
# Navigate to project
cd masari-platform

# Install dependencies (first time only)
npm install

# Terminal 1: Start backend server (port 8787)
npm run server

# Terminal 2: Start frontend dev server (port 5173)
npm run dev

# Health check
curl http://localhost:8787/api/health
```

**Access:** http://localhost:5173

---

## Architecture Overview

### Technology Stack

**Frontend:**
- React 19 (Functional components with hooks)
- Vite 8 (Build tool + dev server with `/api/*` proxy to :8787)
- Tailwind CSS 3.4 (Styling with custom Masari theme)
- React Router 7 (Client-side routing)
- Axios (HTTP client)

**Backend:**
- Express.js 5.2 (Web framework)
- Node.js 24 (Runtime)
- better-sqlite3 11.10 (Database - read-only mode)
- AI SDK 3.4 + @ai-sdk/openai-compatible (OpenCode integration)
- pdf-parse 2.4.5 (PDF text extraction - class-based API)
- mammoth (DOC/DOCX parsing)
- JSZip (ODT parsing)

**Database:**
- SQLite (`static/roadmaps.db`) - Pre-populated with 106 roadmaps
- AI cache table for generated roadmaps

**AI Services:**
- **OpenCode MiniMax M2.5** (free tier, no API key) - Roadmap generation
- **Ollama Qwen3:8b** (local, optional) - Course analysis fallback

### Directory Structure

```
masari-platform/
├── backend/
│   ├── server.js                    # Express server, ALL API routes
│   ├── analysisEngine.js            # Gap analysis logic (rule-based)
│   ├── curriculumAnalyzer.js        # Curriculum analysis wrapper
│   ├── courseFileParser.js          # PDF/DOC/ODT parsing (pdf-parse v2!)
│   ├── odtParser.js                 # ODT extraction with JSZip
│   ├── opencodeService.js           # OpenCode MiniMax M2.5 integration
│   ├── sqliteRoadmapService.js      # SQLite database access (read-only)
│   ├── curriculumFileLoader.js      # Load CS/CE curriculum PDFs
│   └── aiRoadmapCache.js            # SQLite caching for AI roadmaps
├── src/
│   ├── components/
│   │   ├── AICoachChat.jsx          # AI coaching chat interface
│   │   ├── AILoadingState.jsx       # Loading indicator (animated steps, mode-aware)
│   │   ├── BrandLogo.jsx            # Masari brand logo
│   │   ├── FileUpload.jsx           # Drag & drop file upload
│   │   ├── MajorRecommendation.jsx  # AI major recommendations
│   │   └── SemesterTree.jsx         # Semester-by-semester roadmap tree view (NEW)
│   ├── data/
│   │   ├── careerData.js            # 53 career fields (static)
│   │   └── jobs300.js               # Job market data
│   ├── hooks/
│   │   └── useLanguage.jsx          # EN/AR translations
│   ├── pages/
│   │   ├── Assessment.jsx           # Skills assessment
│   │   ├── CourseAnalysis.jsx       # Individual course analysis
│   │   ├── Dashboard.jsx            # User dashboard
│   │   ├── Fields.jsx               # Field browsing
│   │   ├── InterestAssessment.jsx   # 20-question career quiz
│   │   ├── JobDetails.jsx           # Career details page
│   │   ├── Landing.jsx              # Landing page
│   │   ├── Login.jsx                # Authentication
│   │   └── RoadMap.jsx              # MAIN FLOW: quiz → field → major → roadmap
│   ├── services/
│   │   ├── aiGapService.js          # AI gap analysis
│   │   ├── aiRoadmapService.js      # AI roadmap generation + cache
│   │   ├── auth.js                  # Authentication
│   │   ├── guestDataService.js      # localStorage for guest users
│   │   ├── roadmapDataService.js    # API client for roadmap endpoints
│   │   └── roadmapProgress.js       # Progress tracking
│   ├── App.jsx                      # Router configuration
│   └── main.jsx                     # Entry point
├── static/
│   ├── roadmaps.db                  # SQLite database (106 roadmaps)
│   ├── computer-science-curriculum.pdf    # CS curriculum (Arabic)
│   └── computer-engineering-curriculum.pdf # CE curriculum (Arabic)
├── .env                             # Environment variables
├── package.json                     # Dependencies
├── tailwind.config.js               # Theme colors
└── vite.config.js                   # Proxy: /api/* → :8787
```

---

## CRITICAL GOTCHAS (Read Before Coding)

### 1. Route Registration Order in server.js

**Problem:** Express matches routes in order. Parameterized routes (`:fieldId`) will catch specific routes if placed first.

```javascript
// ✅ CORRECT - Specific routes BEFORE parameterized
app.get("/api/roadmaps/recommend-major", handler)           // Specific first
app.get("/api/roadmaps/field/:fieldId/major/:majorId", handler)  // Params after

// ❌ WRONG - Will 404 on /api/roadmaps/recommend-major
app.get("/api/roadmaps/field/:fieldId/major/:majorId", handler)
app.get("/api/roadmaps/recommend-major", handler)  // Never reached!
```

**Fix:** After adding routes, ALWAYS restart server:
```bash
pkill -9 node && npm run server
```

### 2. PDF Parse v2 API Change (Breaking!)

`pdf-parse` v2.4.5 changed from function to **class-based API**.

```javascript
// ✅ CORRECT (v2.x) - MUST use class + method
const { PDFParse } = await import("pdf-parse")
const parser = new PDFParse({ data: buffer })
const result = await parser.getText()
await parser.destroy()  // Important: free memory
return cleanText(result.text)

// ❌ WRONG (v1.x) - Will error: "pdfParse is not a function"
const pdfParse = await import("pdf-parse")
const result = await pdfParse(buffer)

// ❌ WRONG - Will error: "Class constructor cannot be invoked without 'new'"
const { PDFParse } = await import("pdf-parse")
const result = await PDFParse(buffer)  // Missing 'new' and .getText()
```

**Files using PDFParse:**
- `backend/courseFileParser.js` (line 96-105)
- `backend/courseFileParser.js` (line 176-185) - validation function

### 3. AI Generation: Use `generateText` NOT `generateObject`

MiniMax M2.5 free tier **doesn't support function calling/tools**.

```javascript
// ✅ CORRECT - Use generateText + manual JSON parsing
import { generateText } from 'ai'

const { text } = await generateText({
  model: openCode('minimax-m2.5-free'),
  system: SYSTEM_PROMPT,
  prompt: curriculum_text,
  temperature: 0.3,
  maxTokens: 4000,
})

const roadmap = extractJsonFromText(text)  // Custom parser
validateRoadmap(roadmap)  // Manual validation

// ❌ WRONG - Will fail: "No endpoints found that support the provided 'tool_choice' value"
import { generateObject } from 'ai'

const { object } = await generateObject({
  model: openCode('minimax-m2.5-free'),
  schema: roadmapSchema,  // Zod schema - NOT SUPPORTED
  prompt: curriculum_text,
})
```

**See:** `backend/opencodeService.js` for working implementation with:
- `extractJsonFromText()` - Extracts JSON from markdown/code blocks
- `validateRoadmap()` - Manual schema validation
- Retry logic (2 attempts with 1s delay)

### 4. AI-First Architecture (CS/CE Majors)

**Flow for Computer Science & Computer Engineering:**

```
1. User selects field + CS/CE major
2. Backend checks AI cache (SQLite ai_cache table)
   ├─ Cache HIT → Return instantly (source: 'ai-cache')
   └─ Cache MISS → Generate with AI
      ├─ Load curriculum PDF from /static/
      ├─ Extract text (~137K chars for CS)
      ├─ Send to OpenCode MiniMax M2.5
      ├─ Wait 30-60 seconds
      ├─ Save to cache
      └─ Return (source: 'ai-generated')
3. If AI fails/times out → Fallback to database (source: 'database')
```

**Key Files:**
- `backend/aiRoadmapCache.js` - SQLite cache layer
- `backend/curriculumFileLoader.js` - Load PDFs
- `backend/server.js` line 567-680 - AI-first route logic

**Cache Management:**
```bash
# Clear cache for specific field/major
curl -X POST http://localhost:8787/api/roadmaps/clear-cache \
  -H "Content-Type: application/json" \
  -d '{"fieldId": 22, "majorName": "Computer Science", "language": "en"}'

# Get cache stats
curl http://localhost:8787/api/roadmaps/cache-stats
```

**Timeout:** 120 seconds (set via `res.setTimeout(120000)` in route)

### 5. FormData File Upload

```javascript
// ✅ CORRECT - Include filename as 3rd parameter
const formData = new FormData()
formData.append('files', file, file.name)  // ✅

// ❌ WRONG - Backend won't receive files
formData.append('files', file)  // ❌ Missing filename

// ❌ WRONG - Can't append array directly
formData.append('files', files)  // ❌

// ✅ CORRECT - Append each file individually
files.forEach(file => {
  formData.append('files', file, file.name)
})
```

**Frontend:** `src/services/aiRoadmapService.js` line 9  
**Backend:** `backend/server.js` line 580+ (multer middleware)

### 6. Native Module Compilation (better-sqlite3)

**Symptom:** `gyp ERR!` during `npm install`

```bash
# Fedora/RHEL
sudo dnf install nodejs-devel

# Ubuntu/Debian
sudo apt install nodejs-dev

# Then rebuild
npm install better-sqlite3 --build-from-source
```

### 7. Cached Response Structure (Critical!)

**Problem:** Backend cache returns flat structure, but frontend expects nested structure.

```javascript
// ✅ CORRECT - Cache response must match AI-generated structure
return res.json({
  ok: true,
  source: 'ai-cache',
  data: {
    roadmap: { field, major, ratings },      // MUST have this wrapper
    curriculum: { totalCourses, courses },    // MUST have this wrapper
    externals: { total, resources },          // MUST have this wrapper
    recommendations: [...]
  }
})

// ❌ WRONG - Will cause blank screen (missing wrappers)
return res.json({
  ok: true,
  source: 'ai-cache',
  data: {
    gap_rating: 0.3,
    courses: [...],   // Flat structure - frontend can't render!
  }
})
```

**Fix:** Always wrap cached data in `roadmap`, `curriculum`, `externals` structure. See `backend/server.js` lines 583-621.

### 8. Loading State for AI-First Flow

**Problem:** When loading cached results or generating AI roadmaps, users saw blank screens.

**Solution:** Always set `phase='aiLoading'` BEFORE async operations:

```javascript
// ✅ CORRECT - Show loading state
const loadPrecomputedRoadmap = async (majorName) => {
  const majorOption = MAJOR_OPTIONS.find(m => m.value === majorName)
  if (!majorOption?.inDatabase) {
    setPhase('upload')  // Redirect if not in DB
    return
  }
  
  setLoadingMode('curriculum')  // Set mode: 'curriculum' or 'files'
  setPhase('aiLoading')         // Show loading BEFORE fetch
  
  const analysis = await fetchCurriculumAnalysis(...)
  setCurriculumData(analysis)
  setPhase('roadmapView')
}

// ❌ WRONG - Missing loading state
const loadPrecomputedRoadmap = async (majorName) => {
  const analysis = await fetchCurriculumAnalysis(...)  // User sees blank!
  setCurriculumData(analysis)
  setPhase('roadmapView')
}
```

**AILoadingState Component:** Supports two modes:
- `mode="curriculum"` - For CS/CE majors (4 steps: cache check → load → analyze → generate)
- `mode="files"` - For file uploads (3 steps: analyze → extract → generate)

---

## Database Schema

**Location:** `static/roadmaps.db`

### Tables

```sql
-- 1. fields (53 records)
CREATE TABLE fields (
  id INTEGER PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  introduction TEXT,
  why_important TEXT
);

-- 2. majors (2 records)
CREATE TABLE majors (
  id INTEGER PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);
-- id=1: Computer Science, id=2: Computer Engineering

-- 3. roadmaps (106 records: 53 fields × 2 majors)
CREATE TABLE roadmaps (
  id INTEGER PRIMARY KEY,
  field_id INTEGER REFERENCES fields(id),
  major_id INTEGER REFERENCES majors(id),
  gap_rating REAL DEFAULT 0,        -- 0-1, lower is better
  alignment_rating REAL DEFAULT 0,  -- 0-1, higher is better
  UNIQUE(field_id, major_id)
);

-- 4. courses (36 records: 18 CS + 18 CE)
CREATE TABLE courses (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  major_id INTEGER REFERENCES majors(id),
  UNIQUE(code, major_id)
);

-- 5. roadmap_courses (737 records)
CREATE TABLE roadmap_courses (
  id INTEGER PRIMARY KEY,
  roadmap_id INTEGER REFERENCES roadmaps(id),
  course_id INTEGER REFERENCES courses(id),
  explanation TEXT NOT NULL  -- Why this course matters
);

-- 6. externals (385 records)
CREATE TABLE externals (
  id INTEGER PRIMARY KEY,
  roadmap_id INTEGER REFERENCES roadmaps(id),
  name TEXT NOT NULL,
  explanation TEXT NOT NULL
);

-- 7. ai_cache (dynamic - AI-generated roadmaps)
CREATE TABLE ai_cache (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  field_id INTEGER NOT NULL,
  major_name TEXT NOT NULL,
  field_name TEXT NOT NULL,
  language TEXT DEFAULT 'en',
  roadmap_data TEXT NOT NULL,  -- JSON string
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  access_count INTEGER DEFAULT 1,
  UNIQUE(field_id, major_name, language)
);
```

### Record Counts

| Table | Count | Description |
|-------|-------|-------------|
| fields | 53 | Career fields (Hardware Engineer to QA Engineer) |
| majors | 2 | CS + CE |
| roadmaps | 106 | All field × major combinations |
| courses | 36 | 18 CS + 18 CE courses |
| roadmap_courses | 737 | Course-roadmap mappings |
| externals | 385 | Certifications, courses, tools |

### Rating Interpretation

```javascript
// Gap Rating: 0-1 (lower is better)
0.0 - 0.33:  Low gap (excellent coverage)
0.33 - 0.66: Medium gap
0.66 - 1.0:  High gap (needs improvement)

// Alignment Rating: 0-1 (higher is better)
0.0 - 0.33:  Low alignment
0.33 - 0.66: Medium alignment
0.66 - 1.0:  High alignment (excellent fit)

// Major Recommendation Score
score = alignment_rating * 0.7 + (1 - gap_rating) * 0.3
```

### Useful Queries

```bash
# List all tables
sqlite3 static/roadmaps.db ".tables"

# Check schema
sqlite3 static/roadmaps.db ".schema"

# Count records
sqlite3 static/roadmaps.db "SELECT 'fields:', COUNT(*) FROM fields UNION ALL SELECT 'majors:', COUNT(*) FROM majors UNION ALL SELECT 'roadmaps:', COUNT(*) FROM roadmaps;"

# Query roadmaps for a field
sqlite3 static/roadmaps.db "SELECT f.name, m.name, r.gap_rating, r.alignment_rating FROM roadmaps r JOIN fields f ON r.field_id = f.id JOIN majors m ON r.major_id = m.id WHERE f.id = 22;"

# Check cache
sqlite3 static/roadmaps.db "SELECT field_id, major_name, access_count, created_at FROM ai_cache ORDER BY access_count DESC LIMIT 10;"
```

---

## API Endpoints

### Core Roadmap Endpoints

```bash
# Get all 53 career fields
GET /api/roadmaps/fields
Response: { ok: true, fields: [{id, name, introduction, why_important}] }

# Get available majors (CS & CE)
GET /api/roadmaps/majors
Response: { ok: true, majors: [{id, name}] }

# Get major recommendation for a field
POST /api/roadmaps/recommend-major
Body: { fieldId: number }
Response: {
  ok: true,
  recommendation: {
    recommended: { major, alignment, gap, score },
    alternative: { major, alignment, gap, score },
    reason: string
  }
}

# Get full curriculum analysis (AI-FIRST with DB fallback)
GET /api/roadmaps/field/:fieldId/major/:majorId?major=Computer%20Science&fieldName=Software%20Engineer&language=en
Query params:
  - major: string (REQUIRED for AI-first, e.g., "Computer Science")
  - fieldName: string (REQUIRED for AI-first, e.g., "Software Engineer")
  - language: 'en' | 'ar' (default: 'en')

Response: {
  ok: true,
  source: 'ai-generated' | 'ai-cache' | 'database',
  data: {
    roadmap: {
      field: { id, name, introduction, whyImportant },
      major: { id, name },
      ratings: { gap, alignment, gapPercent, alignmentPercent }
    },
    curriculum: {
      totalCourses: number,
      courses: [{ id, code, name, description, explanation, skills[], semester? }]
    },
    externals: {
      total: number,
      resources: [{ id, name, explanation, type }]
    },
    recommendations: [{ type, message }]
  }
}
```

### AI Generation Endpoints

```bash
# Generate custom roadmap from uploaded files
POST /api/roadmaps/generate
Content-Type: multipart/form-data
Fields:
  - files[]: PDF/DOC/DOCX/ODT (max 10, 20MB each)
  - field: string (field name)
  - major: string (major name)
  - language: 'en' | 'ar'

Response: {
  ok: true,
  roadmap: {
    gap_rating: number,
    alignment_rating: number,
    courses: [{ code, name, explanation, skills[], semester? }],
    externals: [{ name, explanation, type }],
    recommendations: [{ type, message }]
  },
  jobId: string,
  source: 'ai-generated' | 'ai-with-stored-curriculum'
}

# Clear AI cache
POST /api/roadmaps/clear-cache
Body: { fieldId: number, majorName: string, language?: 'en' | 'ar' }
Response: { ok: true, cleared: boolean, message: string }

# Get cache statistics
GET /api/roadmaps/cache-stats
Response: {
  ok: true,
  stats: {
    totalCached: number,
    totalSizeBytes: number,
    averageAccessCount: number
  }
}
```

### Legacy AI Endpoints (Still Supported)

```bash
# Gap analysis for student vs market
POST /api/ai/analyze-gap
Body: { studentCourses: [], marketRequirements: [] }

# Course file analysis (single file)
POST /api/ai/analyze-course-file
Content-Type: multipart/form-data
Field: file (PDF/DOCX)

# Batch course file analysis
POST /api/ai/analyze-course-files-batch
Content-Type: multipart/form-data
Field: files[] (max 20)
```

---

## AI Integration Details

### OpenCode MiniMax M2.5 Setup

**Configuration:**
```javascript
// backend/opencodeService.js
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { generateText } from 'ai'

const openCode = createOpenAICompatible({
  baseURL: process.env.OPENCODE_BASE_URL || 'https://opencode.ai/zen/v1',
  // No API key required for free tier
})

const { text } = await generateText({
  model: openCode(process.env.OPENCODE_MODEL || 'minimax-m2.5-free'),
  system: SYSTEM_PROMPT,
  prompt: curriculum_text,
  temperature: 0.3,
  maxTokens: 4000,
})
```

**Environment Variables (.env):**
```bash
OPENCODE_BASE_URL=https://opencode.ai/zen/v1
OPENCODE_MODEL=minimax-m2.5-free
AI_BACKEND_PORT=8787
```

### System Prompt Structure

```javascript
const SYSTEM_PROMPT = `You are a career roadmap generator for university students.

INPUT:
- Field: The career field the student wants to pursue
- Major: The student's university major
- Language: The language to respond in (English or Arabic)
- Curriculum: Text extracted from curriculum documents

OUTPUT FORMAT (STRICT JSON - NO MARKDOWN, NO CODE BLOCKS):
{
  "gap_rating": 0.0-1.0,
  "alignment_rating": 0.0-1.0,
  "courses": [
    {
      "code": "course code",
      "name": "course name",
      "explanation": "why this course matters",
      "skills": ["skill1", "skill2"],
      "semester": 1-8
    }
  ],
  "externals": [
    {
      "name": "resource name",
      "explanation": "why recommended",
      "type": "certification|course|tutorial|tool"
    }
  ],
  "recommendations": [
    {
      "type": "strength|gap|certification",
      "message": "actionable text"
    }
  ]
}

GUIDELINES:
- Include 5-15 relevant courses
- Include 3-8 external resources
- Provide 2-4 actionable recommendations
- Consider Saudi job market context
- Output ONLY valid JSON, no markdown`
```

### JSON Extraction & Validation

```javascript
// Extract JSON from AI response (handles markdown code blocks)
function extractJsonFromText(text) {
  const source = String(text || '').trim()
  
  // Try parsing as-is
  try { return JSON.parse(source) } catch {}
  
  // Remove markdown code blocks
  const withoutMarkdown = source.replace(/```json\s*/g, '').replace(/```\s*/g, '')
  try { return JSON.parse(withoutMarkdown) } catch {}
  
  // Extract JSON object from text
  const braceStart = withoutMarkdown.indexOf('{')
  const braceEnd = withoutMarkdown.lastIndexOf('}')
  if (braceStart >= 0 && braceEnd > braceStart) {
    const candidate = withoutMarkdown.slice(braceStart, braceEnd + 1)
    try { return JSON.parse(candidate) } catch {}
  }
  
  return null
}

// Validate roadmap structure
function validateRoadmap(roadmap) {
  const errors = []
  if (typeof roadmap.gap_rating !== 'number' || roadmap.gap_rating < 0 || roadmap.gap_rating > 1) {
    errors.push('gap_rating must be 0-1')
  }
  if (!Array.isArray(roadmap.courses) || roadmap.courses.length === 0) {
    errors.push('courses must be non-empty array')
  }
  // ... more validations
  return errors
}
```

### Retry Logic

```javascript
export async function generateRoadmapFromCurriculum({ field, major, curriculum, language = 'en' }) {
  const maxRetries = 2
  let lastError = null
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const { text } = await generateText({
        model: openCode(model),
        system: SYSTEM_PROMPT.replace('{language}', language === 'ar' ? 'Arabic' : 'English'),
        prompt,
        temperature: 0.3,
        maxTokens: 4000,
      })
      
      const roadmap = extractJsonFromText(text)
      const validationErrors = validateRoadmap(roadmap)
      if (validationErrors.length > 0) {
        throw new Error(`Invalid structure: ${validationErrors.join(', ')}`)
      }
      
      return roadmap
    } catch (error) {
      lastError = error
      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, attempt * 1000))
      }
    }
  }
  
  throw new Error(`AI generation failed after ${maxRetries} attempts: ${lastError?.message}`)
}
```

---

## File Upload Implementation

### Supported Formats

| Format | Extension | Parser | Max Size | Validation |
|--------|-----------|--------|----------|------------|
| PDF | .pdf | pdf-parse v2 | 20MB | Curriculum keywords |
| Word 97-2003 | .doc | mammoth | 20MB | Curriculum keywords |
| Word 2007+ | .docx | mammoth | 20MB | Curriculum keywords |
| OpenDocument | .odt | JSZip + XML | 20MB | Curriculum keywords |

### Content Validation

```javascript
// backend/courseFileParser.js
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
    
    if (ext === 'pdf') {
      const { PDFParse } = await import("pdf-parse")
      const parser = new PDFParse({ data: buffer })
      try {
        const result = await parser.getText()
        sampleText = result.text.slice(0, 500).toLowerCase()
      } finally {
        await parser.destroy()
      }
    } else if (ext === 'docx' || ext === 'doc') {
      const result = await mammoth.extractRawText({ buffer })
      sampleText = result.value.slice(0, 500).toLowerCase()
    } else if (ext === 'odt') {
      sampleText = (await extractTextFromODT(buffer)).slice(0, 500).toLowerCase()
    }
    
    const hasEnglishKeywords = CURRICULUM_KEYWORDS_EN.some(k => sampleText.includes(k))
    const hasArabicKeywords = CURRICULUM_KEYWORDS_AR.some(k => sampleText.includes(k))
    
    return hasEnglishKeywords || hasArabicKeywords
  } catch (error) {
    return false
  }
}
```

### PDF Parsing (v2 API)

```javascript
// backend/courseFileParser.js
async function parsePdf(buffer) {
  const { PDFParse } = await import("pdf-parse")
  const parser = new PDFParse({ data: buffer })
  try {
    const result = await parser.getText()
    return cleanText(result.text)
  } finally {
    await parser.destroy()  // Critical: free memory
  }
}
```

### ODT Parsing

```javascript
// backend/odtParser.js
import JSZip from 'jszip'

export async function extractTextFromODT(buffer) {
  const zip = await JSZip.loadAsync(buffer)
  const contentXml = await zip.file('content.xml').async('string')
  
  const paragraphRegex = /<text:p[^>]*>(.*?)<\/text:p>/gs
  const headingRegex = /<text:h[^>]*>(.*?)<\/text:h>/gs
  
  const paragraphs = []
  let match
  
  while ((match = paragraphRegex.exec(contentXml)) !== null) {
    const text = match[1].replace(/<[^>]+>/g, '').trim()
    if (text) paragraphs.push(text)
  }
  
  while ((match = headingRegex.exec(contentXml)) !== null) {
    const text = match[1].replace(/<[^>]+>/g, '').trim()
    if (text) paragraphs.push(text)
  }
  
  return paragraphs.join(' ')
}
```

---

## Frontend Architecture

### RoadMap.jsx State Machine

**Phases:**
```javascript
// src/pages/RoadMap.jsx
const [phase, setPhase] = useState('quizOffer')
// 'quizOffer' → 'quiz' → 'fieldSelect' → 'majorSelect' → 'upload' → 'aiLoading' → 'roadmapView'
```

**Key State Variables:**
```javascript
const [selectedField, setSelectedField] = useState(null)
const [selectedMajor, setSelectedMajor] = useState('')
const [userMajor, setUserMajor] = useState('')
const [hasMajor, setHasMajor] = useState(false)
const [showRecommendation, setShowRecommendation] = useState(false)
const [aiGenerating, setAiGenerating] = useState(false)
const [aiRoadmap, setAiRoadmap] = useState(null)
const [curriculumData, setCurriculumData] = useState(null)
const [uploadedFiles, setUploadedFiles] = useState([])
const [aiError, setAiError] = useState('')
const [collapsedSemesters, setCollapsedSemesters] = useState([])  // For semester tree
const [loadingMode, setLoadingMode] = useState('files')  // 'curriculum' or 'files'
const [showAllFields, setShowAllFields] = useState(false)  // Show all 53 fields
```

**Key State Variables:**
```javascript
const [selectedField, setSelectedField] = useState(null)
const [selectedMajor, setSelectedMajor] = useState('')
const [userMajor, setUserMajor] = useState('')
const [hasMajor, setHasMajor] = useState(false)
const [showRecommendation, setShowRecommendation] = useState(false)
const [aiGenerating, setAiGenerating] = useState(false)
const [aiRoadmap, setAiRoadmap] = useState(null)
const [curriculumData, setCurriculumData] = useState(null)
const [uploadedFiles, setUploadedFiles] = useState([])
const [aiError, setAiError] = useState('')
```

**Critical Handlers:**
```javascript
// Handle field selection
const handleSelectField = (field) => {
  setSelectedField(field)
  if (userProfile.major) {
    setHasMajor(true)
    setUserMajor(userProfile.major)
    const majorOption = MAJOR_OPTIONS.find(m => m.value === userProfile.major)
    if (majorOption?.inDatabase) {
      loadPrecomputedRoadmap(userProfile.major)
    } else {
      setPhase('upload')
    }
  } else {
    setShowRecommendation(true)
    setPhase('majorSelect')
  }
}

// Handle major selection
const handleMajorSelection = (majorValue) => {
  setUserMajor(majorValue)
  const majorOption = MAJOR_OPTIONS.find(m => m.value === majorValue)
  if (majorOption?.inDatabase) {
    setSelectedMajor(String(majorOption.dbId))
    loadPrecomputedRoadmap(majorValue)  // AI-first for CS/CE
  } else {
    setPhase('upload')
  }
}

// Handle AI roadmap generation
const handleAIRoadmapGeneration = async (files) => {
  setAiGenerating(true)
  setPhase('aiLoading')  // Show loading state
  setAiError('')
  setUploadedFiles(files)
  
  try {
    const roadmap = await generateAIRoadmap({
      field: selectedField.name,
      major: userMajor,
      files,
      language: isArabic ? 'ar' : 'en'
    })
    
    saveAiRoadmapToCache(fieldId, userMajor, roadmap)
    setAiRoadmap(roadmap)
    setPhase('roadmapView')
  } catch (error) {
    setAiError(error.message)
    setPhase('upload')  // Return to upload on error
  } finally {
    setAiGenerating(false)
  }
}

// Regenerate with AI (for cached roadmaps)
const handleRegenerateWithAI = async () => {
  setAiGenerating(true)
  setPhase('aiLoading')
  
  try {
    // Clear cache
    await fetch(`/api/roadmaps/clear-cache`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fieldId: selectedField.id,
        majorName: userMajor,
        language: isArabic ? 'ar' : 'en',
      }),
    })
    
    // Regenerate
    const analysis = await fetchCurriculumAnalysis(
      selectedField.id,
      MAJOR_OPTIONS.find(m => m.value === userMajor)?.dbId || 1,
      {
        fieldName: selectedField.name,
        majorName: userMajor,
        language: isArabic ? 'ar' : 'en',
      }
    )
    
    setCurriculumData(analysis)
    setPhase('roadmapView')
  } catch (err) {
    setAiError(err.message)
    setPhase('roadmapView')
  } finally {
    setAiGenerating(false)
  }
}
```

### Major Options

```javascript
// src/pages/RoadMap.jsx
const MAJOR_OPTIONS = [
  { value: 'Computer Science', label_en: 'Computer Science', label_ar: 'علوم الحاسب', inDatabase: true, dbId: 1 },
  { value: 'Computer Engineering', label_en: 'Computer Engineering', label_ar: 'هندسة الحاسب', inDatabase: true, dbId: 2 },
  { value: 'Software Engineering', label_en: 'Software Engineering', label_ar: 'هندسة البرمجيات', inDatabase: false },
  { value: 'Information Systems', label_en: 'Information Systems', label_ar: 'نظم المعلومات', inDatabase: false },
  { value: 'Other', label_en: 'Other (upload curriculum)', label_ar: 'أخرى (رفع المنهج)', inDatabase: false },
]
```

### Field Display Logic

**Problem:** Users who skipped the quiz only saw 10 fields instead of all 53.

**Solution:** Added `showAllFields` state and toggle button:

```javascript
// State
const [showAllFields, setShowAllFields] = useState(false)

// Computed
const topFields = sortedFields.slice(0, 10)
const displayedFields = quizResult || showAllFields ? sortedFields : topFields

// UI: Toggle button in field selection header
{!quizResult && sortedFields.length > 10 && (
  <button onClick={() => setShowAllFields(!showAllFields)}>
    {showAllFields ? 'Show Top 10' : 'Show All Fields'}
  </button>
)}

// Render
{displayedFields.map((field) => (...))}
```

**Behavior:**
- **With quiz:** Shows all fields sorted by match percentage
- **Without quiz (default):** Shows top 10 fields with info message
- **Without quiz (toggle):** Shows all 53 fields when user clicks "Show All Fields"

### Semester Tree Component

**File:** `src/components/SemesterTree.jsx`

**Purpose:** Display roadmap courses in a semester-by-semester progression tree with visual connectors.

**Features:**
- Courses grouped by semester (1-8)
- Color progression by level (Foundation → Core → Intermediate → Advanced/Capstone)
- Collapsible semesters (150ms fast animation)
- Responsive layout:
  - Desktop: 3-column course grid
  - Tablet: 2-column grid
  - Mobile: 1-column grid
- Curved bezier connectors with dashed stroke between semesters
- RTL support for Arabic

**Usage:**
```javascript
<SemesterTree
  courses={curriculumData?.curriculum.courses || aiRoadmap?.courses || []}
  collapsedSemesters={collapsedSemesters}
  onToggleSemester={handleToggleSemester}
  onCourseClick={(course) => console.log('Course clicked:', course)}
  isArabic={isArabic}
  t={t}
/>
```

**Color Levels:**
```javascript
// Semester 1-2: Foundation
bg: 'bg-masari-primary/10', border: 'border-masari-primary/30'

// Semester 3-4: Core Skills
bg: 'bg-masari-primary/20', border: 'border-masari-primary/50'

// Semester 5-6: Intermediate
bg: 'bg-masari-primary/30', border: 'border-masari-primary/70'

// Semester 7-8: Advanced/Capstone
bg: 'bg-masari-primary/40', border: 'border-masari-primary/90'
```

### Quiz Category Mapping

```javascript
// Quiz answers map to categories
const answerToCategory = {
  'A': 'UX/Design',
  'B': 'Hardware',
  'C': 'Software',
  'D': 'AI/Data',
  'E': 'Cybersecurity',
}

// Fields map to categories
const fieldToCategory = {
  // Hardware/Computer Engineering (B)
  'Hardware Design Engineer': 'B',
  'Computer Architect': 'B',
  'Embedded Systems Engineer': 'B',
  // ... more hardware fields
  
  // Software Engineering (C)
  'Software Engineer / Developer': 'C',
  'Web Developer': 'C',
  'Mobile App Developer': 'C',
  // ... more software fields
  
  // AI/Data Science (D)
  'Artificial Intelligence Engineer': 'D',
  'Data Scientist': 'D',
  // ... more AI fields
  
  // Cybersecurity (E)
  'Cyber Security Analyst': 'E',
  'Penetration Tester': 'E',
  // ... more security fields
}

// Calculate field score based on quiz result
const calculateFieldScore = (field) => {
  const quizCategory = quizResult || guestData?.quiz?.result
  if (!quizCategory) return 0.5  // No quiz = neutral
  
  const fieldCategory = fieldToCategory[field.name] || 'C'
  const quizScore = quizCategoryWeights[quizCategory]?.[fieldCategory] ?? 0.3
  
  return quizScore
}
```

---

## Caching Strategy

### LocalStorage (Frontend)

```javascript
// src/services/aiRoadmapService.js
export function saveAiRoadmapToCache(fieldId, major, roadmap) {
  const key = `masari_ai_roadmap_${fieldId}_${major}`
  localStorage.setItem(key, JSON.stringify({
    ...roadmap,
    cachedAt: Date.now()
  }))
}

export function getAiRoadmapFromCache(fieldId, major) {
  const key = `masari_ai_roadmap_${fieldId}_${major}`
  const cached = localStorage.getItem(key)
  return cached ? JSON.parse(cached) : null
}

// src/services/guestDataService.js
const GUEST_DATA_KEY = 'masari_guest_data'
// Structure:
{
  profile: { major?: string },
  quiz: {
    result: string,  // Dominant category (B/C/D/E)
    completedAt: ISO date string
  },
  aiRoadmaps: {
    'fieldId_majorName': {
      ...roadmap,
      cachedAt: timestamp
    }
  }
}
```

### SQLite Cache (Backend)

```javascript
// backend/aiRoadmapCache.js
export function getCachedRoadmap(fieldId, majorName, language = 'en') {
  const database = getDb()
  const stmt = database.prepare(`
    SELECT id, roadmap_data, created_at, access_count
    FROM ai_cache
    WHERE field_id = ? AND major_name = ? AND language = ?
  `)
  
  const cached = stmt.get(fieldId, majorName, language)
  if (!cached) return null
  
  // Update access count
  database.prepare(`
    UPDATE ai_cache 
    SET access_count = access_count + 1, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(cached.id)
  
  return {
    ...JSON.parse(cached.roadmap_data),
    cached: true,
    createdAt: cached.created_at,
    accessCount: cached.access_count + 1,
  }
}

export function saveRoadmapToCache(fieldId, majorName, fieldName, roadmap, language = 'en') {
  const database = getDb()
  const stmt = database.prepare(`
    INSERT INTO ai_cache (field_id, major_name, field_name, language, roadmap_data)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(field_id, major_name, language) 
    DO UPDATE SET 
      roadmap_data = excluded.roadmap_data,
      updated_at = CURRENT_TIMESTAMP,
      field_name = excluded.field_name
  `)
  
  stmt.run(fieldId, majorName, fieldName, language, JSON.stringify(roadmap))
  return true
}

export function clearRoadmapCache(fieldId, majorName, language = 'en') {
  const database = getDb()
  const stmt = database.prepare(`
    DELETE FROM ai_cache
    WHERE field_id = ? AND major_name = ? AND language = ?
  `)
  
  const result = stmt.run(fieldId, majorName, language)
  return result.changes > 0
}
```

---

## Translation System

### Structure

```javascript
// src/hooks/useLanguage.jsx
const translations = {
  en: {
    roadmap: {
      curriculumTitle: 'Curriculum-Level Analysis',
      curriculumSubtitle: 'Comprehensive analysis of your university curriculum',
      gapRating: 'Gap Rating',
      alignmentRating: 'Alignment Rating',
      quizOfferText: 'Would you like to take a career quiz to find the best fields for you?',
      yesStartQuiz: 'Yes, start quiz',
      noSkipQuiz: 'No, skip quiz',
      // ... 50+ keys
    },
    quiz: {
      q1: 'I enjoy working with...',
      q1a: 'People and teams',
      q1b: 'Machines and tools',
      q1c: 'Computers and software',
      q1d: 'Data and analysis',
      q1e: 'Security and protection',
      // ... 20 questions × 5 options = 100 keys
    },
    common: {
      loading: 'Loading...',
      error: 'Error',
      retry: 'Retry',
      back: 'Back',
      next: 'Next',
      submit: 'Submit',
    }
  },
  ar: {
    roadmap: {
      curriculumTitle: 'تحليل على مستوى المنهج',
      curriculumSubtitle: 'تحليل شامل لمنهجك الجامعي',
      gapRating: 'تقييم الفجوة',
      alignmentRating: 'تقييم التوافق',
      // ... Arabic translations
    },
    quiz: {
      q1: 'أستمتع بالعمل مع...',
      q1a: 'الناس والفرق',
      q1b: 'الآلات والأدوات',
      // ... Arabic quiz questions
    }
  }
}

// Hook usage
export function useLanguage() {
  const [language, setLanguage] = useState('en')
  
  const t = (key) => {
    const keys = key.split('.')
    let value = translations[language]
    for (const k of keys) {
      value = value?.[k]
    }
    return value || key
  }
  
  return { t, isArabic: language === 'ar', language, setLanguage }
}
```

### Adding New Translations

```javascript
// 1. Add to English object in useLanguage.jsx
roadmap: {
  regenerateWithAI: 'Regenerate with AI',
  aiCached: 'AI Cached',
  aiGenerated: 'AI Generated',
}

// 2. Add to Arabic object
roadmap: {
  regenerateWithAI: 'إعادة التوليد بالذكاء الاصطناعي',
  aiCached: 'مخزن بالذكاء الاصطناعي',
  aiGenerated: 'تم التوليد بالذكاء الاصطناعي',
}

// 3. Use in component
const { t, isArabic } = useLanguage()
<button>{t('roadmap.regenerateWithAI')}</button>
```

---

## Testing Procedures

### Backend Testing

```bash
# 1. Health check
curl http://localhost:8787/api/health
# Expected: {"ok":true,"service":"masari-ai-backend","port":8787}

# 2. Get all fields
curl http://localhost:8787/api/roadmaps/fields | python3 -m json.tool | head -20
# Expected: 53 fields with id, name, introduction, why_important

# 3. Get majors
curl http://localhost:8787/api/roadmaps/majors
# Expected: 2 majors (CS & CE)

# 4. Get major recommendation
curl -X POST http://localhost:8787/api/roadmaps/recommend-major \
  -H "Content-Type: application/json" \
  -d '{"fieldId": 22}'
# Expected: Recommendation with scores

# 5. Test AI-first (CS major, first request - will generate)
curl "http://localhost:8787/api/roadmaps/field/22/major/1?major=Computer%20Science&fieldName=Software%20Engineer&language=en"
# Expected: source='ai-generated', takes 30-60 seconds

# 6. Test cache hit (CS major, second request - instant)
curl "http://localhost:8787/api/roadmaps/field/22/major/1?major=Computer%20Science&fieldName=Software%20Engineer&language=en"
# Expected: source='ai-cache', instant response

# 7. Clear cache
curl -X POST http://localhost:8787/api/roadmaps/clear-cache \
  -H "Content-Type: application/json" \
  -d '{"fieldId": 22, "majorName": "Computer Science", "language": "en"}'

# 8. Get cache stats
curl http://localhost:8787/api/roadmaps/cache-stats
# Expected: { ok: true, stats: { totalCached, totalSizeBytes, averageAccessCount } }

# 9. Test database fallback (no major param)
curl "http://localhost:8787/api/roadmaps/field/22/major/1"
# Expected: source='database', instant response

# 10. Test AI generation with file upload
curl -X POST http://localhost:8787/api/roadmaps/generate \
  -F "files=@test-curriculum.pdf" \
  -F "field=Software Engineer" \
  -F "major=Software Engineering" \
  -F "language=en"
# Expected: AI-generated roadmap
```

### Frontend Testing

```bash
# 1. Start both servers
npm run server  # Terminal 1
npm run dev     # Terminal 2

# 2. Open browser to http://localhost:5173/roadmap

# 3. Test quiz flow:
#    - Click "Yes, start quiz"
#    - Answer all 20 questions (select A-E options)
#    - Verify top 10 fields show with match percentages
#    - Select a field (e.g., "Software Engineer")

# 4. Test major recommendation:
#    - Verify recommendation component appears (if no major in profile)
#    - Check alignment/gap visualizations
#    - Click "Use This Major" or choose manually

# 5. Test CS/CE AI-first:
#    - Select "Computer Science" major
#    - First time: Should show loading state (30-60 seconds)
#    - Verify roadmap displays with courses and externals
#    - Check "⚡ AI Cached" badge
#    - Navigate away and back
#    - Second time: Should load instantly from cache

# 6. Test "Other" major flow:
#    - Select "Other (upload curriculum)" major
#    - Upload PDF/DOCX files
#    - Verify loading state appears
#    - Check AI-generated roadmap displays
#    - Verify disclaimer shows

# 7. Test regenerate button:
#    - When viewing cached roadmap, click "🔄 Regenerate with AI"
#    - Verify loading state
#    - Check new roadmap generates

# 8. Test language toggle:
#    - Switch to Arabic (should be in header/navbar)
#    - Verify all text translates
#    - Check RTL layout works correctly
#    - Switch back to English

# 9. Test error handling:
#    - Upload invalid file (non-curriculum PDF)
#    - Verify error message appears
#    - Check can retry with valid file

# 10. Test back navigation:
#     - Click back buttons at each step
#     - Verify state resets correctly
#     - Check can navigate forward again
```

### File Upload Testing

```bash
# Test each format
curl -X POST http://localhost:8787/api/roadmaps/generate \
  -F "files=@test.pdf" \
  -F "field=Test" \
  -F "major=Test" \
  -F "language=en"

curl -X POST http://localhost:8787/api/roadmaps/generate \
  -F "files=@test.doc" \
  -F "field=Test" \
  -F "major=Test" \
  -F "language=en"

curl -X POST http://localhost:8787/api/roadmaps/generate \
  -F "files=@test.docx" \
  -F "field=Test" \
  -F "major=Test" \
  -F "language=en"

curl -X POST http://localhost:8787/api/roadmaps/generate \
  -F "files=@test.odt" \
  -F "field=Test" \
  -F "major=Test" \
  -F "language=en"

# Test validation
# - Upload non-curriculum PDF (should fail with validation error)
# - Upload file >20MB (should fail with size error)
# - Upload 11 files (should fail with count error)
# - Upload unsupported format like .txt (should fail with extension error)
```

---

## Debugging Guide

### Server Debugging

```bash
# Kill all Node processes
pkill -9 node

# Start server with logging
cd masari-platform
npm run server 2>&1 | tee /tmp/server.log

# View logs in real-time
tail -f /tmp/server.log

# Check if server is running
lsof -i :8787

# Test endpoint directly
curl http://localhost:8787/api/health
```

### Frontend Debugging

```bash
# Check network tab in browser DevTools
# Look for:
# - Failed requests (red)
# - Status codes (404, 500, etc.)
# - Request/response bodies
# - Timing (AI generation takes 30-60s)

# Check console for errors
# Common issues:
# - "Cannot GET /api/..." → Backend route not registered
# - "Network Error" → Backend server not running
# - "FormData.append" errors → Missing filename parameter

# Check localStorage
# Open DevTools → Application → Local Storage
# Look for:
# - masari_guest_data (quiz results, profile)
# - masari_ai_roadmap_* (cached roadmaps)
```

### Common Errors & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| `Cannot GET /api/...` | Route not registered or wrong order | Check server.js route order, restart server |
| `pdfParse is not a function` | Using v1 API with v2 library | Use `new PDFParse({ data: buffer })` + `.getText()` |
| `Class constructor cannot be invoked without 'new'` | Missing `new` keyword | Add `new` before `PDFParse()` |
| `tool_choice value` error | Using `generateObject` | Switch to `generateText` + manual parsing |
| `Files not received` | Missing filename in FormData | Use `formData.append('files', file, file.name)` |
| `gyp ERR!` during install | Missing Node.js dev headers | `sudo dnf install nodejs-devel` or `sudo apt install nodejs-dev` |
| `Database is locked` | Write attempt on read-only DB | Open with `{ readonly: true }` flag |
| `AI generation timeout` | AI taking >120s | Check logs, increase timeout, or use cache |
| `Invalid file content` | Upload non-curriculum PDF | Ensure file contains curriculum keywords |
| `Maximum 10 files allowed` | Too many files | Limit to 10 files max |

### Adding Debug Logging

```javascript
// Backend: Add to route handlers
app.get("/api/test", (req, res) => {
  console.log('[DEBUG] Request received:', req.params)
  console.log('[DEBUG] Query params:', req.query)
  console.log('[DEBUG] Database query result:', result)
  res.json({ ok: true })
})

// Frontend: Add to service functions
async function fetchData() {
  console.log('[DEBUG] Fetching data from /api/test...')
  const response = await fetch('/api/test')
  console.log('[DEBUG] Response status:', response.status)
  const json = await response.json()
  console.log('[DEBUG] Response data:', json)
  return json
}

// AI generation logging (already in opencodeService.js)
console.log('[OpenCode] Generating roadmap...', { field, major, language, curriculumLength })
console.log('[OpenCode] Raw response received, parsing JSON...')
console.log('[OpenCode] Roadmap generated and validated successfully')
console.error('[OpenCode] Roadmap generation failed:', error.message)
```

---

## Environment Setup

### Prerequisites

```bash
# Node.js 24+
node --version  # Should be v24.14.1 or higher

# npm
npm --version

# SQLite (for database inspection)
sqlite3 --version

# Ollama (optional, for local LLM fallback)
ollama --version
ollama pull qwen3:8b  # If using local LLM
```

### Installation

```bash
# Clone repository
git clone <repo-url>
cd masari-platform

# Install dependencies
npm install

# Create .env file
cp .env.example .env  # If exists, or create manually

# Edit .env
nano .env
# Add:
# OPENCODE_BASE_URL=https://opencode.ai/zen/v1
# OPENCODE_MODEL=minimax-m2.5-free
# AI_BACKEND_PORT=8787
# OLLAMA_URL=http://127.0.0.1:11434/api/generate  (optional)
# OLLAMA_MODEL=qwen3:8b  (optional)

# Verify database exists
ls -la static/roadmaps.db
# Should be ~139KB

# Verify curriculum PDFs exist
ls -la static/*.pdf
# Should see computer-science-curriculum.pdf and computer-engineering-curriculum.pdf

# Start backend (Terminal 1)
npm run server

# Verify backend
curl http://localhost:8787/api/health

# Start frontend (Terminal 2)
npm run dev

# Open browser
# http://localhost:5173
```

### Troubleshooting Installation

```bash
# If better-sqlite3 fails to compile
sudo dnf install nodejs-devel  # Fedora/RHEL
sudo apt install nodejs-dev    # Ubuntu/Debian
npm rebuild better-sqlite3

# If pdf-parse fails
npm rebuild pdf-parse

# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install

# Check port is not in use
lsof -i :8787
lsof -i :5173

# Kill processes on ports
pkill -9 node
```

---

## Development Workflow

### Adding New Features

```javascript
// 1. Backend: Add service function (if complex logic)
// backend/myNewService.js
export function myNewFunction(params) {
  // Implementation
}

// 2. Backend: Add route in server.js (BEFORE parameterized routes!)
app.get("/api/my-new-endpoint", (req, res) => {
  try {
    const result = myNewFunction(req.body)
    res.json({ ok: true, result })
  } catch (error) {
    console.error('[API] Error:', error.message)
    res.status(500).json({ ok: false, error: error.message })
  }
})

// 3. Test with curl
curl http://localhost:8787/api/my-new-endpoint

// 4. Frontend: Add service function
// src/services/myNewService.js
export async function fetchMyData() {
  const response = await fetch('/api/my-new-endpoint')
  const json = await response.json()
  if (!json.ok) throw new Error(json.error)
  return json.result
}

// 5. Frontend: Add translations
// src/hooks/useLanguage.jsx
en: { myNewKey: 'English text' }
ar: { myNewKey: 'النص العربي' }

// 6. Frontend: Use in component
const { t, isArabic } = useLanguage()
const data = await fetchMyData()
<p>{t('myNewKey')}</p>

// 7. Test in browser
```

### Code Style Conventions

```javascript
// Use functional components with hooks
function MyComponent({ prop1, prop2 }) {
  const { t, isArabic } = useLanguage()
  const [state, setState] = useState('')
  
  const handleClick = () => {
    // Handler logic
  }
  
  return (
    <div dir={isArabic ? 'rtl' : 'ltr'}>
      {/* JSX */}
    </div>
  )
}

// Use async/await for async operations
async function fetchData() {
  try {
    const response = await fetch('/api/endpoint')
    const json = await response.json()
    return json
  } catch (error) {
    console.error('Fetch failed:', error.message)
    throw error
  }
}

// Use try-catch for all async backend operations
app.get("/api/test", async (req, res) => {
  try {
    const result = await someAsyncOperation()
    res.json({ ok: true, result })
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message })
  }
})

// Use consistent error messages
throw new Error('Descriptive error message')
// NOT: throw new Error('error') or throw new Error(e.message)

// Use JSDoc for complex functions
/**
 * Generate career roadmap from curriculum
 * @param {Object} options
 * @param {string} options.field - Career field name
 * @param {string} options.major - Major name
 * @param {string} options.curriculum - Curriculum text
 * @param {string} [options.language='en'] - Language code
 * @returns {Promise<Object>} Roadmap object
 */
export async function generateRoadmapFromCurriculum({ field, major, curriculum, language = 'en' }) {
  // Implementation
}
```

---

## Performance Considerations

### Database Queries

```javascript
// ✅ GOOD: Use prepared statements (prevents SQL injection)
const stmt = database.prepare('SELECT * FROM fields WHERE id = ?')
const result = stmt.get(fieldId)

// ✅ GOOD: Open database in read-only mode
const db = new Database(DB_PATH, { readonly: true })
db.pragma('journal_mode = WAL')  // Better concurrency

// ✅ GOOD: Use indexes (already created)
// idx_ai_cache_field_major on ai_cache(field_id, major_name)

// ❌ BAD: String concatenation (SQL injection risk)
const query = `SELECT * FROM fields WHERE id = ${fieldId}`
```

### AI Generation Optimization

```javascript
// ✅ ALWAYS check cache first
const cached = getCachedRoadmap(fieldId, majorName, language)
if (cached) {
  console.log(`[Cache] Hit for field=${fieldId}, major=${majorName}`)
  return cached
}

// Generate new
const roadmap = await generateRoadmapForMajorWithAI({ field, major, language })

// Save to cache
saveRoadmapToCache(fieldId, majorName, fieldName, roadmap, language)

// ❌ BAD: Always generate without checking cache
const roadmap = await generateRoadmapForMajorWithAI({ field, major, language })
```

### Memory Management

```javascript
// ✅ GOOD: Destroy PDF parser after use
const parser = new PDFParse({ data: buffer })
try {
  const result = await parser.getText()
  return cleanText(result.text)
} finally {
  await parser.destroy()  // Critical: free memory
}

// ✅ GOOD: Delete uploaded files immediately after processing
for (const file of req.files) {
  const text = await extractText(file.path)
  safeUnlink(file.path)  // Delete immediately
}

// ❌ BAD: Not destroying parser (memory leak)
const parser = new PDFParse({ data: buffer })
const result = await parser.getText()
return cleanText(result.text)  // parser never destroyed!
```

---

## Security Considerations

### File Upload Security

```javascript
// ✅ 1. Validate file extension
const ext = path.extname(file.originalname).toLowerCase()
const validExts = ['pdf', 'doc', 'docx', 'odt']
if (!validExts.includes(ext)) {
  throw new Error('Invalid file type')
}

// ✅ 2. Validate file content (not just extension)
const isValid = await validateCurriculumFile(content, ext)
if (!isValid) {
  throw new Error('File does not appear to be a curriculum document')
}

// ✅ 3. Limit file size (multer middleware)
const upload = multer({ 
  storage, 
  limits: { fileSize: 20 * 1024 * 1024 }  // 20MB
})

// ✅ 4. Limit file count
app.use(upload.array('files', 10))  // Max 10 files

// ✅ 5. Delete files immediately after processing
for (const file of req.files) {
  safeUnlink(file.path)
}

// ❌ BAD: Storing files permanently without cleanup
// ❌ BAD: Not validating content (only extension)
```

### API Security

```javascript
// ✅ 1. Validate input
if (!fieldId || !majorId) {
  return res.status(400).json({ ok: false, error: 'Missing required fields' })
}

// ✅ 2. Use try-catch for all async operations
try {
  const result = await someAsyncOperation()
  res.json({ ok: true, result })
} catch (error) {
  console.error('[API] Error:', error.message)
  res.status(500).json({ ok: false, error: 'Failed to process request' })
}

// ✅ 3. Don't expose internal errors
res.status(500).json({ 
  ok: false, 
  error: 'Failed to process request'  // Generic message
  // NOT: error.stack or internal details
})

// ✅ 4. Set timeout for long operations
res.setTimeout(120000)  // 120 seconds for AI generation

// ❌ BAD: Exposing stack traces
res.status(500).json({ error: error.stack })
```

---

## Git Workflow

### Branch Strategy

```bash
# Current working branch
git checkout main

# Create new feature branch
git checkout -b feature/my-new-feature

# After completing work
git add -A
git commit -m "feat: add my new feature

- Added X component
- Added Y service
- Updated Z translations"

# Push to remote
git push origin feature/my-new-feature

# Create PR on GitHub
# After review, merge to main
```

### Commit Message Format

```
feat: add new feature (new functionality)
fix: fix bug (bug fix)
docs: update documentation (documentation only)
style: format code (formatting, no logic change)
refactor: refactor code (code change, no feature/fix)
test: add tests (testing only)
chore: update config (maintenance)
```

### Before Merging to Main

```bash
# Ensure all tests pass
# Backend endpoints respond correctly
curl http://localhost:8787/api/health
curl http://localhost:8787/api/roadmaps/fields

# Frontend UI works in both languages
# File uploads work for all formats (PDF, DOC, DOCX, ODT)
# No console errors in browser
# AI generation works for CS/CE (with caching)
# Database fallback works

# Then merge
git checkout main
git merge feature/my-new-feature
git push origin main
```

---

## Quick Reference Card

```bash
# Start development
cd masari-platform
npm install
npm run server    # Terminal 1 (backend :8787)
npm run dev       # Terminal 2 (frontend :5173)

# Test backend
curl http://localhost:8787/api/health
curl http://localhost:8787/api/roadmaps/fields

# Test frontend
# Open http://localhost:5173/roadmap

# Database queries
sqlite3 static/roadmaps.db "SELECT COUNT(*) FROM fields;"
sqlite3 static/roadmaps.db ".schema roadmaps"

# Kill server
pkill -9 node

# Install new package
npm install package-name

# Add translation
# Edit src/hooks/useLanguage.jsx, add to en and ar objects

# Add API endpoint
# 1. Add route in backend/server.js (BEFORE parameterized routes!)
# 2. Add service function if needed
# 3. Add frontend service in src/services/
# 4. Test with curl
# 5. Integrate in UI

# Clear AI cache
curl -X POST http://localhost:8787/api/roadmaps/clear-cache \
  -H "Content-Type: application/json" \
  -d '{"fieldId": 22, "majorName": "Computer Science"}'

# Common errors
# "Cannot GET /api/..." → Route not registered, check server.js order + restart
# "gyp ERR!" → Install nodejs-devel or nodejs-dev
# "Files not received" → Check FormData.append('files', file, file.name)
# "pdfParse is not a function" → Use v2 API: new PDFParse({ data }) + .getText()
# "tool_choice value" → Use generateText instead of generateObject
```

---

## Key Files Reference

| File | Purpose | Lines | Critical Sections |
|------|---------|-------|-------------------|
| `backend/server.js` | All API routes | ~855 | Line 580-621 (cached response structure), Line 567-680 (AI-first route) |
| `backend/opencodeService.js` | AI generation | ~250 | Line 88-160 (generateRoadmapFromCurriculum) |
| `backend/courseFileParser.js` | PDF/DOC parsing | ~200 | Line 96-105 (parsePdf v2 API) |
| `backend/aiRoadmapCache.js` | SQLite caching | ~166 | All functions (getCachedRoadmap, saveRoadmapToCache) |
| `backend/curriculumFileLoader.js` | Load CS/CE PDFs | ~50 | loadCurriculumForMajor |
| `src/pages/RoadMap.jsx` | Main user flow | ~960 | Line 316-340 (loadPrecomputedRoadmap + loading), Line 860+ (SemesterTree) |
| `src/components/SemesterTree.jsx` | Semester tree view | ~197 | NEW - Course grouping, collapsible semesters |
| `src/components/AILoadingState.jsx` | Loading indicator | ~99 | Mode-aware loading (curriculum/files) |
| `src/services/roadmapDataService.js` | API client | ~51 | fetchCurriculumAnalysis (line 30+) |
| `src/services/aiRoadmapService.js` | AI service | ~60 | generateAIRoadmap, cache functions |
| `src/hooks/useLanguage.jsx` | Translations | ~200 | translations object (en/ar) |
| `backend/opencodeService.js` | AI generation | ~250 | Line 88-160 (generateRoadmapFromCurriculum), Line 162-175 (generateRoadmapForMajorWithAI) |
| `backend/courseFileParser.js` | PDF/DOC parsing | ~200 | Line 96-105 (parsePdf), Line 176-185 (validation) |
| `backend/aiRoadmapCache.js` | SQLite caching | ~150 | All functions (getCachedRoadmap, saveRoadmapToCache, clearRoadmapCache) |
| `backend/curriculumFileLoader.js` | Load CS/CE PDFs | ~50 | loadCurriculumForMajor function |
| `src/pages/RoadMap.jsx` | Main user flow | ~850 | Line 290-325 (handleAIRoadmapGeneration), Line 635-700 (render phases) |
| `src/services/roadmapDataService.js` | API client | ~50 | fetchCurriculumAnalysis (line 30+) |
| `src/services/aiRoadmapService.js` | AI service | ~60 | generateAIRoadmap, cache functions |
| `src/hooks/useLanguage.jsx` | Translations | ~200 | translations object (en/ar) |

---

## Contact & Support

**Repository:** GitHub (private)  
**Last Updated:** April 17, 2026  
**Node Version:** 24.14.1  

**For Questions:**
1. Check this AGENTS.md file first
2. Inspect code comments in relevant files
3. Test with curl before integrating in UI
4. Check /tmp/server.log for backend errors
5. Check browser DevTools Network/Console tabs for frontend errors

**Critical Files to Read First:**
1. `backend/server.js` - All API endpoints
2. `src/pages/RoadMap.jsx` - Main user flow
3. `backend/opencodeService.js` - AI integration
4. `src/hooks/useLanguage.jsx` - All translations
