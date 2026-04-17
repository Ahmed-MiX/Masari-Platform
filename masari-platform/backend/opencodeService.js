import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { generateObject } from 'ai'
import { z } from 'zod'

// Initialize OpenCode client (no API key needed for free MiniMax M2.5)
const openCode = createOpenAICompatible({
  baseURL: process.env.OPENCODE_BASE_URL || 'https://opencode.ai/zen/v1',
  // No API key required
})

// Zod schema for roadmap validation
const roadmapSchema = z.object({
  gap_rating: z.number().min(0).max(1),
  alignment_rating: z.number().min(0).max(1),
  courses: z.array(z.object({
    code: z.string(),
    name: z.string(),
    description: z.string().optional(),
    explanation: z.string(),
    semester: z.number().min(1).max(8).optional(),
    skills: z.array(z.string())
  })),
  externals: z.array(z.object({
    name: z.string(),
    explanation: z.string(),
    type: z.enum(['certification', 'course', 'tutorial', 'tool'])
  })),
  recommendations: z.array(z.object({
    type: z.enum(['strength', 'gap', 'certification']),
    message: z.string()
  }))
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

OUTPUT FORMAT (STRICT JSON):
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
- If curriculum is insufficient, note the gaps clearly`

export async function generateRoadmapFromCurriculum({ field, major, curriculum, language = 'en' }) {
  try {
    const prompt = `Field: ${field}
Major: ${major}
Curriculum:
${curriculum}

Please generate a comprehensive career roadmap based on this curriculum.`

    const { object } = await generateObject({
      model: openCode(process.env.OPENCODE_MODEL || 'minimax-m2.5-free'),
      system: SYSTEM_PROMPT.replace('{language}', language === 'ar' ? 'Arabic' : 'English'),
      prompt,
      schema: roadmapSchema,
      temperature: 0.3,
      maxTokens: 4000,
    })

    return object
  } catch (error) {
    console.error('OpenCode roadmap generation failed:', error)
    
    // Provide helpful error messages
    if (error.message?.includes('timeout')) {
      throw new Error('AI service timed out. Please try again.')
    }
    if (error.message?.includes('rate limit')) {
      throw new Error('Too many requests. Please wait a moment and try again.')
    }
    
    throw new Error(`AI generation failed: ${error.message}`)
  }
}
