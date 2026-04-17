import {
  getFullRoadmapData,
  getExternalsForRoadmap,
} from './sqliteRoadmapService.js';

function extractSkillsFromExplanation(explanation) {
  if (!explanation) return [];
  
  const commonSkillPatterns = [
    /programming/gi,
    /software/gi,
    /hardware/gi,
    /database/gi,
    /network/gi,
    /security/gi,
    /algorithm/gi,
    /system/gi,
    /design/gi,
    /analysis/gi,
    /development/gi,
    /testing/gi,
    /management/gi,
    /cloud/gi,
    /data/gi,
    /machine learning/gi,
    /artificial intelligence/gi,
    /web/gi,
    /mobile/gi,
    /embedded/gi,
  ];

  const skills = [];
  const sentences = explanation.split(/[.!?]/);
  
  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (trimmed.length > 0 && trimmed.length < 100) {
      skills.push(trimmed);
    }
  }
  
  return skills.slice(0, 8);
}

function calculateSkillCoverage(curriculum) {
  const skillMap = new Map();
  
  for (const course of curriculum) {
    const skills = extractSkillsFromExplanation(course.explanation);
    for (const skill of skills) {
      const normalized = skill.toLowerCase();
      if (!skillMap.has(normalized)) {
        skillMap.set(normalized, {
          skill,
          courses: [],
        });
      }
      skillMap.get(normalized).courses.push({
        code: course.code,
        name: course.course_name,
      });
    }
  }
  
  return Array.from(skillMap.values());
}

function generateRecommendations(roadmap, curriculum, externals) {
  const recommendations = [];
  
  if (roadmap.gap_rating < 0.3) {
    recommendations.push({
      type: 'strength',
      message: 'Your major has strong alignment with this field. Focus on practical projects to reinforce your skills.',
    });
  } else if (roadmap.gap_rating < 0.6) {
    recommendations.push({
      type: 'moderate',
      message: 'Your major provides a good foundation. Consider the recommended external resources to fill specific gaps.',
    });
  } else {
    recommendations.push({
      type: 'gap',
      message: 'This field requires significant additional learning beyond your major. Review the external resources carefully.',
    });
  }
  
  if (roadmap.alignment_rating > 0.7) {
    recommendations.push({
      type: 'alignment',
      message: 'Excellent alignment! Your curriculum covers most required topics for this career path.',
    });
  }
  
  if (externals.length > 0) {
    recommendations.push({
      type: 'certification',
      message: `Consider pursuing ${externals[0].name} to enhance your qualifications.`,
    });
  }
  
  return recommendations;
}

export function analyzeCurriculum(fieldId, majorId) {
  const data = getFullRoadmapData(fieldId, majorId);
  
  if (!data) {
    throw new Error(`No roadmap found for field ${fieldId} and major ${majorId}`);
  }
  
  const { roadmap, curriculum, externals } = data;
  
  const skillCoverage = calculateSkillCoverage(curriculum);
  const recommendations = generateRecommendations(roadmap, curriculum, externals);
  
  const courseList = curriculum.map((course) => ({
    id: course.id,
    code: course.code,
    name: course.course_name,
    description: course.description,
    explanation: course.explanation,
    skills: extractSkillsFromExplanation(course.explanation),
  }));
  
  const externalResources = externals.map((ext) => ({
    id: ext.id,
    name: ext.name,
    explanation: ext.explanation,
    type: ext.name.includes('Certification') || ext.name.includes('Certificate') ? 'certification' :
          ext.name.includes('Course') ? 'course' :
          ext.name.includes('Tutorial') ? 'tutorial' : 'resource',
  }));
  
  return {
    ok: true,
    data: {
      roadmap: {
        id: roadmap.id,
        field: {
          id: roadmap.field_id,
          name: roadmap.field_name,
          introduction: roadmap.introduction,
          whyImportant: roadmap.why_important,
        },
        major: {
          id: roadmap.major_id,
          name: roadmap.major_name,
        },
        ratings: {
          gap: roadmap.gap_rating,
          alignment: roadmap.alignment_rating,
          gapPercent: Math.round(roadmap.gap_rating * 100),
          alignmentPercent: Math.round(roadmap.alignment_rating * 100),
        },
      },
      curriculum: {
        totalCourses: courseList.length,
        courses: courseList,
        skillCoverage: skillCoverage,
      },
      externals: {
        total: externalResources.length,
        resources: externalResources,
      },
      recommendations,
    },
  };
}

export function getCurriculumSummary(roadmapId) {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT COUNT(*) as count
    FROM roadmap_courses
    WHERE roadmap_id = ?
  `);
  const result = stmt.get(roadmapId);
  
  const externalsStmt = database.prepare(`
    SELECT COUNT(*) as count
    FROM externals
    WHERE roadmap_id = ?
  `);
  const externalsResult = externalsStmt.get(roadmapId);
  
  return {
    totalCourses: result.count,
    totalExternals: externalsResult.count,
  };
}
