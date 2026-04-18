import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, '../../static/roadmaps.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    
    // Create cache table if it doesn't exist
    db.exec(`
      CREATE TABLE IF NOT EXISTS ai_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        field_id INTEGER NOT NULL,
        major_name TEXT NOT NULL,
        field_name TEXT NOT NULL,
        language TEXT DEFAULT 'en',
        roadmap_data TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        access_count INTEGER DEFAULT 1,
        UNIQUE(field_id, major_name, language)
      )
    `);
    
    // Create index for faster lookups
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_ai_cache_field_major 
      ON ai_cache(field_id, major_name)
    `);
  }
  return db;
}

// [PATCH-002] Graceful shutdown — close read-write cache DB connection
export function closeCacheDb() {
  if (db) {
    try {
      db.close();
      db = null;
      console.log('[SQLite/Cache] Cache database connection closed gracefully.');
    } catch (err) {
      console.error('[SQLite/Cache] Error closing cache database:', err.message);
    }
  }
}

export function getCachedRoadmap(fieldId, majorName, language = 'en') {
  try {
    const database = getDb();
    const stmt = database.prepare(`
      SELECT id, roadmap_data, created_at, access_count
      FROM ai_cache
      WHERE field_id = ? AND major_name = ? AND language = ?
    `);
    
    const cached = stmt.get(fieldId, majorName, language);
    
    if (!cached) {
      return null;
    }
    
    // Update access count
    database.prepare(`
      UPDATE ai_cache 
      SET access_count = access_count + 1, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(cached.id);
    
    return {
      ...JSON.parse(cached.roadmap_data),
      cached: true,
      createdAt: cached.created_at,
      accessCount: cached.access_count + 1,
    };
  } catch (error) {
    console.error('[Cache] Error reading cache:', error.message);
    return null;
  }
}

export function saveRoadmapToCache(fieldId, majorName, fieldName, roadmap, language = 'en') {
  try {
    const database = getDb();
    
    const stmt = database.prepare(`
      INSERT INTO ai_cache (field_id, major_name, field_name, language, roadmap_data)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(field_id, major_name, language) 
      DO UPDATE SET 
        roadmap_data = excluded.roadmap_data,
        updated_at = CURRENT_TIMESTAMP,
        field_name = excluded.field_name
    `);
    
    stmt.run(fieldId, majorName, fieldName, language, JSON.stringify(roadmap));
    
    console.log(`[Cache] Saved roadmap for field=${fieldId}, major=${majorName}`);
    return true;
  } catch (error) {
    console.error('[Cache] Error saving to cache:', error.message);
    return false;
  }
}

export function clearRoadmapCache(fieldId, majorName, language = 'en') {
  try {
    const database = getDb();
    const stmt = database.prepare(`
      DELETE FROM ai_cache
      WHERE field_id = ? AND major_name = ? AND language = ?
    `);
    
    const result = stmt.run(fieldId, majorName, language);
    
    if (result.changes > 0) {
      console.log(`[Cache] Cleared cache for field=${fieldId}, major=${majorName}`);
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('[Cache] Error clearing cache:', error.message);
    return false;
  }
}

export function getCacheStats() {
  try {
    const database = getDb();
    
    const countStmt = database.prepare('SELECT COUNT(*) as count FROM ai_cache');
    const count = countStmt.get();
    
    const sizeStmt = database.prepare(`
      SELECT 
        SUM(length(roadmap_data)) as total_size,
        COUNT(*) as count,
        AVG(access_count) as avg_access
      FROM ai_cache
    `);
    const size = sizeStmt.get();
    
    return {
      totalCached: count.count,
      totalSizeBytes: size.total_size || 0,
      averageAccessCount: size.avg_access || 0,
    };
  } catch (error) {
    console.error('[Cache] Error getting stats:', error.message);
    return null;
  }
}

export function cleanupOldCache(daysOld = 30) {
  try {
    const database = getDb();
    const stmt = database.prepare(`
      DELETE FROM ai_cache
      WHERE updated_at < datetime('now', '-' || ? || ' days')
    `);
    
    const result = stmt.run(daysOld);
    
    if (result.changes > 0) {
      console.log(`[Cache] Cleaned up ${result.changes} old cache entries`);
    }
    
    return result.changes;
  } catch (error) {
    console.error('[Cache] Error cleaning up cache:', error.message);
    return 0;
  }
}
