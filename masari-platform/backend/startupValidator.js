/**
 * Masari Startup Validator
 * ────────────────────────
 * Runs on boot to verify all required environment variables,
 * database files, and dependencies are present. Outputs clear
 * diagnostics instead of silent runtime crashes.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PASS = '\x1b[32m✔ PASS\x1b[0m';
const WARN = '\x1b[33m⚠ WARN\x1b[0m';
const FAIL = '\x1b[31m✖ FAIL\x1b[0m';

export function validateEnvironment() {
  console.log('\n╔══════════════════════════════════════════════╗');
  console.log('║   MASARI PLATFORM — STARTUP VALIDATION       ║');
  console.log('╚══════════════════════════════════════════════╝\n');

  let hasErrors = false;

  // ─── 1. PORT ───
  const port = process.env.AI_BACKEND_PORT;
  if (port) {
    console.log(`  ${PASS}  AI_BACKEND_PORT = ${port}`);
  } else {
    console.log(`  ${WARN}  AI_BACKEND_PORT not set — defaulting to 8787`);
  }

  // ─── 2. DATABASE FILE ───
  const dbPath = process.env.DB_PATH || path.resolve(__dirname, '../../static/roadmaps.db');
  if (fs.existsSync(dbPath)) {
    const stats = fs.statSync(dbPath);
    console.log(`  ${PASS}  SQLite DB found: ${dbPath} (${(stats.size / 1024).toFixed(0)} KB)`);
  } else {
    console.log(`  ${FAIL}  SQLite DB NOT FOUND at: ${dbPath}`);
    console.log(`         → Set DB_PATH in .env or place roadmaps.db in the static/ directory.`);
    hasErrors = true;
  }

  // ─── 3. AI SERVICE (OpenCode / Minimax) ───
  const openCodeUrl = process.env.OPENCODE_BASE_URL;
  if (openCodeUrl) {
    console.log(`  ${PASS}  OPENCODE_BASE_URL = ${openCodeUrl}`);
  } else {
    console.log(`  ${WARN}  OPENCODE_BASE_URL not set — defaulting to https://opencode.ai/zen/v1`);
  }

  // ─── 4. OLLAMA (optional local AI) ───
  const ollamaUrl = process.env.OLLAMA_URL;
  if (ollamaUrl) {
    console.log(`  ${PASS}  OLLAMA_URL = ${ollamaUrl}`);
  } else {
    console.log(`  ${WARN}  OLLAMA_URL not set — defaulting to http://127.0.0.1:11434/api/generate`);
  }

  // ─── 5. CORS ORIGIN ───
  const corsOrigin = process.env.CORS_ORIGIN;
  if (corsOrigin) {
    console.log(`  ${PASS}  CORS_ORIGIN = ${corsOrigin}`);
  } else {
    console.log(`  ${WARN}  CORS_ORIGIN not set — accepting all origins (development mode)`);
  }

  // ─── 6. NODE_ENV ───
  const nodeEnv = process.env.NODE_ENV || 'development';
  console.log(`  ${PASS}  NODE_ENV = ${nodeEnv}`);

  console.log('');

  if (hasErrors) {
    console.log('  \x1b[31m╶── STARTUP BLOCKED: Fix the FAIL items above. ──╴\x1b[0m\n');
  } else {
    console.log('  \x1b[32m╶── All checks passed. System ready. ──╴\x1b[0m\n');
  }

  return !hasErrors;
}
