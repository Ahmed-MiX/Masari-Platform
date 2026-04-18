/**
 * Masari Unified API Client
 * ─────────────────────────
 * Environment-agnostic HTTP layer.
 *
 * LOCAL DEV:  Vite proxy routes /api → backend (no base URL needed)
 * PRODUCTION: Set VITE_API_BASE_URL in .env to the deployed backend URL
 *             e.g. https://masari-api.onrender.com
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

/**
 * Wrapper around fetch that prepends the dynamic API base URL.
 * In local dev, API_BASE is '' so requests go to /api/* (handled by Vite proxy).
 * In production, API_BASE is the backend origin.
 */
export async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const response = await fetch(url, options);
  return response;
}

/**
 * JSON POST helper
 */
export async function apiPost(path, body) {
  return apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/**
 * FormData POST helper (for file uploads)
 */
export async function apiPostForm(path, formData) {
  return apiFetch(path, {
    method: 'POST',
    body: formData,
  });
}

export default { apiFetch, apiPost, apiPostForm };
