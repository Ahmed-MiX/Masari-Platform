import { apiFetch } from './apiClient';

const API_BASE = '/api/roadmaps';

export async function fetchFields() {
  const response = await apiFetch(`${API_BASE}/fields`);
  const json = await response.json();
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to fetch fields');
  }
  return json.fields;
}

export async function fetchMajors() {
  const response = await apiFetch(`${API_BASE}/majors`);
  const json = await response.json();
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to fetch majors');
  }
  return json.majors;
}

export async function fetchRoadmapsForMajor(majorId) {
  const response = await apiFetch(`${API_BASE}/major/${majorId}/fields`);
  const json = await response.json();
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to fetch roadmaps');
  }
  return json.roadmaps;
}

export async function fetchCurriculumAnalysis(fieldId, majorId, options = {}) {
  const { fieldName, majorName, language = 'en' } = options;
  
  // Build query parameters for AI-first approach
  const params = new URLSearchParams();
  if (majorName) params.append('major', majorName);
  if (fieldName) params.append('fieldName', fieldName);
  if (language) params.append('language', language);
  
  const queryString = params.toString() ? `?${params.toString()}` : '';
  const response = await apiFetch(`${API_BASE}/field/${fieldId}/major/${majorId}${queryString}`);
  const json = await response.json();
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to fetch curriculum analysis');
  }
  
  // Return data with source information
  return {
    ...json.data,
    source: json.source || 'database',
  };
}
