import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, '../../static/roadmaps.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH, { readonly: true });
    db.pragma('journal_mode = WAL');
  }
  return db;
}

// [PATCH-002] Graceful shutdown — close readonly DB connection
export function closeDb() {
  if (db) {
    try {
      db.close();
      db = null;
      console.log('[SQLite/Roadmap] Database connection closed gracefully.');
    } catch (err) {
      console.error('[SQLite/Roadmap] Error closing database:', err.message);
    }
  }
}


export function getAllFields() {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT id, name, introduction, why_important
    FROM fields
    ORDER BY name
  `);
  return stmt.all();
}

export function getAllMajors() {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT id, name
    FROM majors
    ORDER BY name
  `);
  return stmt.all();
}

export function getRoadmapsForMajor(majorId) {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT 
      r.id,
      r.field_id,
      r.major_id,
      r.gap_rating,
      r.alignment_rating,
      f.name as field_name,
      f.introduction,
      f.why_important,
      m.name as major_name
    FROM roadmaps r
    JOIN fields f ON r.field_id = f.id
    JOIN majors m ON r.major_id = m.id
    WHERE r.major_id = ?
    ORDER BY r.alignment_rating DESC, r.gap_rating ASC
  `);
  return stmt.all(majorId);
}

export function getRoadmapByFieldAndMajor(fieldId, majorId) {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT 
      r.id,
      r.field_id,
      r.major_id,
      r.gap_rating,
      r.alignment_rating,
      f.name as field_name,
      f.introduction,
      f.why_important,
      m.name as major_name
    FROM roadmaps r
    JOIN fields f ON r.field_id = f.id
    JOIN majors m ON r.major_id = m.id
    WHERE r.field_id = ? AND r.major_id = ?
  `);
  return stmt.get(fieldId, majorId);
}

export function getRoadmapById(roadmapId) {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT 
      r.id,
      r.field_id,
      r.major_id,
      r.gap_rating,
      r.alignment_rating,
      f.name as field_name,
      f.introduction,
      f.why_important,
      m.name as major_name
    FROM roadmaps r
    JOIN fields f ON r.field_id = f.id
    JOIN majors m ON r.major_id = m.id
    WHERE r.id = ?
  `);
  return stmt.get(roadmapId);
}

export function getCurriculumForRoadmap(roadmapId) {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT 
      rc.id,
      rc.roadmap_id,
      rc.course_id,
      rc.explanation,
      c.code,
      c.name as course_name,
      c.description,
      c.major_id
    FROM roadmap_courses rc
    JOIN courses c ON rc.course_id = c.id
    WHERE rc.roadmap_id = ?
    ORDER BY c.code
  `);
  return stmt.all(roadmapId);
}

export function getExternalsForRoadmap(roadmapId) {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT 
      id,
      roadmap_id,
      name,
      explanation
    FROM externals
    WHERE roadmap_id = ?
    ORDER BY id
  `);
  return stmt.all(roadmapId);
}

export function getFullRoadmapData(fieldId, majorId) {
  const roadmap = getRoadmapByFieldAndMajor(fieldId, majorId);
  if (!roadmap) {
    return null;
  }

  const curriculum = getCurriculumForRoadmap(roadmap.id);
  const externals = getExternalsForRoadmap(roadmap.id);

  return {
    roadmap,
    curriculum,
    externals,
  };
}

export function getCourseByCode(code, majorId) {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT 
      id,
      code,
      name,
      description,
      major_id
    FROM courses
    WHERE code = ? AND major_id = ?
  `);
  return stmt.get(code, majorId);
}

export function getCoursesForMajor(majorId) {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT 
      id,
      code,
      name,
      description,
      major_id
    FROM courses
    WHERE major_id = ?
    ORDER BY code
  `);
  return stmt.all(majorId);
}

export function getMajorRecommendation(fieldId) {
  const database = getDb();
  const stmt = database.prepare(`
    SELECT 
      r.id,
      r.field_id,
      r.major_id,
      r.gap_rating,
      r.alignment_rating,
      m.name as major_name
    FROM roadmaps r
    JOIN majors m ON r.major_id = m.id
    WHERE r.field_id = ?
    ORDER BY r.alignment_rating DESC, r.gap_rating ASC
  `);
  
  const roadmaps = stmt.all(fieldId);
  
  if (roadmaps.length === 0) {
    return null;
  }
  
  // Calculate score for each major: alignment * 0.7 + (1 - gap) * 0.3
  const scored = roadmaps.map(r => ({
    ...r,
    score: r.alignment_rating * 0.7 + (1 - r.gap_rating) * 0.3
  }));
  
  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);
  
  const recommended = scored[0];
  const alternative = scored[1];
  
  return {
    recommended: {
      major: recommended.major_name,
      alignment: recommended.alignment_rating,
      gap: recommended.gap_rating,
      score: recommended.score
    },
    alternative: alternative ? {
      major: alternative.major_name,
      alignment: alternative.alignment_rating,
      gap: alternative.gap_rating,
      score: alternative.score
    } : null,
    reason: `Based on alignment rating (${Math.round(recommended.alignment_rating * 100)}%) and gap analysis (${Math.round(recommended.gap_rating * 100)}% gaps)`
  };
}
