import { apiRequest, apiRequestSafe } from "./apiClient.js";

/**
 * List all sessions with attendance counts and rotating codes.
 */
export function listSessions() {
  return apiRequest("/sessions");
}

/**
 * Fetch a single session by ID.
 */
export function getSessionById(sessionId) {
  return apiRequest(`/sessions/${encodeURIComponent(sessionId)}`);
}

/**
 * Publish a new attendance session (throws on error).
 */
export function createSession(payload) {
  return apiRequest("/sessions", {
    method: "POST",
    body: payload
  });
}

/**
 * Publish a new attendance session returning { ok, status, data }.
 */
export function createSessionSafe(payload) {
  return apiRequestSafe("/sessions", {
    method: "POST",
    body: payload
  });
}

/**
 * Update an existing attendance session's metadata, schedule, geofence, or status (admin-only).
 */
export function updateSession(sessionId, payload) {
  return apiRequest(`/sessions/${encodeURIComponent(sessionId)}`, {
    method: "PATCH",
    body: payload
  });
}

/**
 * Delete an attendance session and its records (admin-only).
 */
export function deleteSession(sessionId) {
  return apiRequest(`/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE"
  });
}

/**
 * List currently open student events.
 */
export function listActiveEvents() {
  return apiRequest("/events/active");
}
