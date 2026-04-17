const API_BASE = '/api/roadmaps';

export async function fetchFields() {
  const response = await fetch(`${API_BASE}/fields`);
  const json = await response.json();
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to fetch fields');
  }
  return json.fields;
}

export async function fetchMajors() {
  const response = await fetch(`${API_BASE}/majors`);
  const json = await response.json();
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to fetch majors');
  }
  return json.majors;
}

export async function fetchRoadmapsForMajor(majorId) {
  const response = await fetch(`${API_BASE}/major/${majorId}/fields`);
  const json = await response.json();
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to fetch roadmaps');
  }
  return json.roadmaps;
}

export async function fetchCurriculumAnalysis(fieldId, majorId) {
  const response = await fetch(`${API_BASE}/field/${fieldId}/major/${majorId}`);
  const json = await response.json();
  if (!response.ok || !json.ok) {
    throw new Error(json.error || 'Failed to fetch curriculum analysis');
  }
  return json.data;
}
