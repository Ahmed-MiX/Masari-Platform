export async function generateAIRoadmap(payload) {
  const formData = new FormData()
  formData.append('field', payload.field)
  formData.append('major', payload.major)
  formData.append('language', payload.language || 'en')
  
  if (payload.files && payload.files.length > 0) {
    payload.files.forEach(file => {
      formData.append('files', file, file.name)
    })
  }
  
  const response = await fetch('/api/roadmaps/generate', {
    method: 'POST',
    body: formData,
  })
  
  const json = await response.json()
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to generate roadmap')
  }
  
  return json.roadmap
}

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

export function clearAiRoadmapFromCache(fieldId, major) {
  const key = `masari_ai_roadmap_${fieldId}_${major}`
  localStorage.removeItem(key)
}

export async function fetchMajorRecommendation(fieldId) {
  const response = await fetch('/api/roadmaps/recommend-major', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fieldId }),
  })
  const json = await response.json()
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to get major recommendation')
  }
  return json.recommendation
}
