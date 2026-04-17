import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { generateText } from 'ai'

// Initialize OpenCode client (no API key needed for free MiniMax M2.5)
const openCode = createOpenAICompatible({
  baseURL: process.env.OPENCODE_BASE_URL || 'https://opencode.ai/zen/v1',
  // No API key required
})

const SYSTEM_PROMPT = `You are a career roadmap generator for university students.
Your task is to analyze curriculum documents and create a structured career roadmap.

INPUT:
- Field: The career field the student wants to pursue
- Major: The student's university major
- Language: The language to respond in (English or Arabic)
- Curriculum: Text extracted from curriculum documents

OUTPUT REQUIREMENTS:
1. Analyze how well the curriculum prepares students for the target field
2. Identify which courses are most relevant
3. Suggest external resources to fill skill gaps
4. Provide actionable recommendations

RESPOND IN {language} LANGUAGE ONLY.

OUTPUT FORMAT (STRICT JSON - NO MARKDOWN, NO CODE BLOCKS):
{
  "gap_rating": 0.0-1.0 (lower is better, 0 = no gaps, 1 = major gaps),
  "alignment_rating": 0.0-1.0 (higher is better, 1 = perfect alignment),
  "courses": [
    {
      "code": "course code (e.g., CS101)",
      "name": "course name",
      "description": "brief description (optional)",
      "explanation": "why this course matters for the target field",
      "semester": 1-8 (optional, when course is typically taken),
      "skills": ["skill1", "skill2"] (skills taught in this course)
    }
  ],
  "externals": [
    {
      "name": "resource name",
      "explanation": "why this resource is recommended",
      "type": "certification|course|tutorial|tool"
    }
  ],
  "recommendations": [
    {
      "type": "strength|gap|certification",
      "message": "actionable recommendation text"
    }
  ]
}

GUIDELINES:
- Include 5-15 relevant courses from the curriculum
- Include 3-8 external resources (mix of certifications, courses, tutorials)
- Provide 2-4 actionable recommendations
- Be specific to the field and major
- Consider the Saudi job market context
- If curriculum is insufficient, note the gaps clearly
- Output ONLY valid JSON, no markdown code blocks, no explanations`

function validateRoadmap(roadmap) {
  const errors = []
  
  if (typeof roadmap.gap_rating !== 'number' || roadmap.gap_rating < 0 || roadmap.gap_rating > 1) {
    errors.push('gap_rating must be a number between 0 and 1')
  }
  if (typeof roadmap.alignment_rating !== 'number' || roadmap.alignment_rating < 0 || roadmap.alignment_rating > 1) {
    errors.push('alignment_rating must be a number between 0 and 1')
  }
  if (!Array.isArray(roadmap.courses) || roadmap.courses.length === 0) {
    errors.push('courses must be a non-empty array')
  } else {
    roadmap.courses.forEach((course, i) => {
      if (!course.code || typeof course.code !== 'string') {
        errors.push(`courses[${i}]: missing or invalid code`)
      }
      if (!course.name || typeof course.name !== 'string') {
        errors.push(`courses[${i}]: missing or invalid name`)
      }
      if (!course.explanation || typeof course.explanation !== 'string') {
        errors.push(`courses[${i}]: missing or invalid explanation`)
      }
      if (!Array.isArray(course.skills)) {
        errors.push(`courses[${i}]: skills must be an array`)
      }
    })
  }
  if (!Array.isArray(roadmap.externals)) {
    errors.push('externals must be an array')
  } else {
    roadmap.externals.forEach((ext, i) => {
      if (!ext.name || typeof ext.name !== 'string') {
        errors.push(`externals[${i}]: missing or invalid name`)
      }
      if (!ext.explanation || typeof ext.explanation !== 'string') {
        errors.push(`externals[${i}]: missing or invalid explanation`)
      }
      if (!['certification', 'course', 'tutorial', 'tool'].includes(ext.type)) {
        errors.push(`externals[${i}]: type must be certification, course, tutorial, or tool`)
      }
    })
  }
  if (!Array.isArray(roadmap.recommendations)) {
    errors.push('recommendations must be an array')
  } else {
    roadmap.recommendations.forEach((rec, i) => {
      if (!['strength', 'gap', 'certification'].includes(rec.type)) {
        errors.push(`recommendations[${i}]: type must be strength, gap, or certification`)
      }
      if (!rec.message || typeof rec.message !== 'string') {
        errors.push(`recommendations[${i}]: missing or invalid message`)
      }
    })
  }
  
  return errors
}

function extractJsonFromText(text) {
  const source = String(text || '').trim()
  
  // Try parsing as-is first
  try {
    return JSON.parse(source)
  } catch {
    // Continue to extraction
  }
  
  // Remove markdown code blocks
  const withoutMarkdown = source.replace(/```json\s*/g, '').replace(/```\s*/g, '')
  
  try {
    return JSON.parse(withoutMarkdown)
  } catch {
    // Continue to extraction
  }
  
  // Extract JSON object from text
  const braceStart = withoutMarkdown.indexOf('{')
  const braceEnd = withoutMarkdown.lastIndexOf('}')
  
  if (braceStart >= 0 && braceEnd > braceStart) {
    const jsonCandidate = withoutMarkdown.slice(braceStart, braceEnd + 1)
    try {
      return JSON.parse(jsonCandidate)
    } catch {
      // Continue to next strategy
    }
  }
  
  return null
}

export async function generateRoadmapFromCurriculum({ field, major, curriculum, language = 'en' }) {
  const maxRetries = 2
  let lastError = null
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const baseURL = process.env.OPENCODE_BASE_URL || 'https://opencode.ai/zen/v1'
      const model = process.env.OPENCODE_MODEL || 'minimax-m2.5-free'
      
      console.log(`[OpenCode] Generating roadmap (attempt ${attempt}/${maxRetries})...`, {
        field,
        major,
        language,
        baseURL,
        model,
        curriculumLength: curriculum.length
      })
      
      const prompt = `Field: ${field}
Major: ${major}
Curriculum:
${curriculum}

Please generate a comprehensive career roadmap based on this curriculum. Remember: output ONLY valid JSON, no markdown, no explanations.`

      const { text } = await generateText({
        model: openCode(model),
        system: SYSTEM_PROMPT.replace('{language}', language === 'ar' ? 'Arabic' : 'English'),
        prompt,
        temperature: 0.3,
        maxTokens: 4000,
      })

      console.log('[OpenCode] Raw response received, parsing JSON...')
      
      // Extract and parse JSON
      const roadmap = extractJsonFromText(text)
      
      if (!roadmap) {
        throw new Error('Failed to extract valid JSON from AI response')
      }
      
      // Validate roadmap structure
      const validationErrors = validateRoadmap(roadmap)
      if (validationErrors.length > 0) {
        throw new Error(`Invalid roadmap structure: ${validationErrors.join(', ')}`)
      }
      
      console.log('[OpenCode] Roadmap generated and validated successfully')
      return roadmap
      
    } catch (error) {
      lastError = error
      
      console.error(`[OpenCode] Attempt ${attempt} failed:`, {
        message: error.message,
        isLastAttempt: attempt === maxRetries
      })
      
      // Don't retry for certain errors
      if (error.message?.includes('401') || error.message?.includes('unauthorized')) {
        throw new Error('AI service authentication failed. Please check your configuration.')
      }
      if (error.message?.includes('404') || error.message?.includes('not found')) {
        throw new Error('AI model not found. Please check the model name.')
      }
      if (error.message?.includes('rate limit')) {
        throw new Error('Too many requests. Please wait a moment and try again.')
      }
      
      // Wait before retry (exponential backoff)
      if (attempt < maxRetries) {
        const delay = attempt * 1000
        console.log(`[OpenCode] Retrying in ${delay}ms...`)
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }
  }
  
  // All retries failed
  console.error('[OpenCode] All attempts failed')
  
  if (lastError?.message?.includes('timeout')) {
    throw new Error('AI service timed out. Please try again.')
  }
  
  throw new Error(`AI generation failed after ${maxRetries} attempts: ${lastError?.message}`)
}

export async function generateRoadmapForMajorWithAI({ field, major, language = 'en' }) {
  const { loadCurriculumForMajor } = await import('./curriculumFileLoader.js')
  
  console.log(`[OpenCode] Loading curriculum for major: ${major}`)
  const curriculumData = await loadCurriculumForMajor(major)
  
  console.log(`[OpenCode] Curriculum loaded: ${curriculumData.fileName} (${curriculumData.sizeBytes} bytes, ${curriculumData.text.length} chars)`)
  
  const roadmap = await generateRoadmapFromCurriculum({
    field,
    major,
    curriculum: curriculumData.text,
    language,
  })
  
  console.log(`[OpenCode] Roadmap generated successfully for ${major}: ${roadmap.courses.length} courses, ${roadmap.externals.length} externals`)
  
  return roadmap
}
