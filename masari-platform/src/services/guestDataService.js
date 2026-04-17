// Guest Data Service - manages localStorage for non-authenticated users
const GUEST_DATA_KEY = 'masari_guest_data';

export const guestDataService = {
  // Save complete guest data
  saveGuestData(data) {
    try {
      localStorage.setItem(GUEST_DATA_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save guest data:', error);
    }
  },

  // Get complete guest data
  getGuestData() {
    try {
      const data = localStorage.getItem(GUEST_DATA_KEY);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Failed to get guest data:', error);
      return null;
    }
  },

  // Initialize guest profile (basic info)
  initializeGuestProfile(profile) {
    const existingData = this.getGuestData() || {};
    const updatedData = {
      ...existingData,
      profile: {
        ...existingData.profile,
        ...profile,
        createdAt: existingData.profile?.createdAt || new Date().toISOString(),
      },
    };
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },

  // Save assessment answers
  saveAssessmentAnswers(answers) {
    const existingData = this.getGuestData() || {};
    const updatedData = {
      ...existingData,
      assessment: {
        ...existingData.assessment,
        answers,
        completedAt: new Date().toISOString(),
      },
    };
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },

  // Save specialization knowledge choice (yes/no)
  saveSpecializationChoice(knowsSpecialization) {
    const existingData = this.getGuestData() || {};
    const updatedData = {
      ...existingData,
      assessment: {
        ...existingData.assessment,
        knowsSpecialization,
      },
    };
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },

  // Save selected field/specialization
  saveSelectedField(field) {
    const existingData = this.getGuestData() || {};
    const updatedData = {
      ...existingData,
      selectedField: field,
      selectedAt: new Date().toISOString(),
    };
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },

  // Save selected job
  saveSelectedJob(job) {
    const existingData = this.getGuestData() || {};
    const updatedData = {
      ...existingData,
      selectedJob: job,
    };
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },

  // Save roadmap progress
  saveRoadmapProgress(progress) {
    const existingData = this.getGuestData() || {};
    const updatedData = {
      ...existingData,
      roadmapProgress: {
        ...existingData.roadmapProgress,
        ...progress,
      },
    };
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },

  // Get assessment answers
  getAssessmentAnswers() {
    const data = this.getGuestData();
    return data?.assessment?.answers || null;
  },

  // Get specialization choice
  getSpecializationChoice() {
    const data = this.getGuestData();
    return data?.assessment?.knowsSpecialization || null;
  },

  // Get selected field
  getSelectedField() {
    const data = this.getGuestData();
    return data?.selectedField || null;
  },

  // Get selected job
  getSelectedJob() {
    const data = this.getGuestData();
    return data?.selectedJob || null;
  },

  // Set default roadmap career
  setDefaultRoadmap(careerId) {
    const existingData = this.getGuestData() || {}
    const updatedData = {
      ...existingData,
      defaultRoadmap: careerId,
    }
    guestDataService.saveGuestData(updatedData)
    return updatedData
  },

  getDefaultRoadmap() {
    const data = this.getGuestData()
    return data?.defaultRoadmap || null
  },

  // Add career roadmap to favorites
  addFavoriteRoadmap(careerId) {
    const existingData = this.getGuestData() || {}
    const favorites = new Set(existingData.favorites || [])
    favorites.add(careerId)
    const updatedData = {
      ...existingData,
      favorites: Array.from(favorites),
    }
    guestDataService.saveGuestData(updatedData)
    return updatedData
  },

  removeFavoriteRoadmap(careerId) {
    const existingData = this.getGuestData() || {}
    const favorites = new Set(existingData.favorites || [])
    favorites.delete(careerId)
    const updatedData = {
      ...existingData,
      favorites: Array.from(favorites),
    }
    guestDataService.saveGuestData(updatedData)
    return updatedData
  },

  getFavoriteRoadmaps() {
    const data = this.getGuestData()
    return data?.favorites || []
  },

  saveStudentTranscript: (payload) => {
    const existingData = guestDataService.getGuestData() || {}
    const updatedData = {
      ...existingData,
      transcript: {
        ...existingData.transcript,
        ...payload,
        updatedAt: new Date().toISOString(),
      },
    }
    guestDataService.saveGuestData(updatedData)
    return updatedData
  },

  getStudentTranscript: () => {
    const data = guestDataService.getGuestData()
    return data?.transcript || null
  },

  // Clear all guest data
  clearGuestData() {
    try {
      localStorage.removeItem(GUEST_DATA_KEY);
    } catch (error) {
      console.error('Failed to clear guest data:', error);
    }
  },

  // Check if guest has started assessment
  hasStartedAssessment() {
    const data = this.getGuestData();
    return !!data?.assessment?.answers;
  },

  // Check if guest has selected a field
  hasSelectedField() {
    const data = this.getGuestData();
    return !!data?.selectedField;
  },

  // Save quiz result (dominant category)
  saveQuizResult(quizResult) {
    const existingData = this.getGuestData() || {};
    const updatedData = {
      ...existingData,
      quiz: {
        ...existingData.quiz,
        result: quizResult,
        completedAt: new Date().toISOString(),
      },
    };
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },

  getQuizResult() {
    const data = this.getGuestData();
    return data?.quiz?.result || null;
  },

  clearQuizResult() {
    const existingData = this.getGuestData() || {};
    const updatedData = {
      ...existingData,
      quiz: null,
    };
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },

  // Save AI-generated roadmap
  saveAiRoadmap(fieldId, major, roadmap) {
    const existingData = this.getGuestData() || {};
    const updatedData = {
      ...existingData,
      aiRoadmaps: {
        ...existingData.aiRoadmaps,
        [`${fieldId}_${major}`]: {
          ...roadmap,
          cachedAt: Date.now()
        }
      }
    };
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },

  // Get cached AI roadmap
  getAiRoadmap(fieldId, major) {
    const data = this.getGuestData();
    return data?.aiRoadmaps?.[`${fieldId}_${major}`] || null;
  },

  // Clear specific AI roadmap cache
  clearAiRoadmap(fieldId, major) {
    const existingData = this.getGuestData() || {};
    const updatedData = { ...existingData };
    if (updatedData.aiRoadmaps) {
      delete updatedData.aiRoadmaps[`${fieldId}_${major}`];
    }
    guestDataService.saveGuestData(updatedData);
    return updatedData;
  },
};
