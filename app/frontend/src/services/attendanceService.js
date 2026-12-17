import { apiRequest } from "./apiClient.js";

/**
 * Fetch attendance records and summary for a session.
 */
export function getSessionAttendance(sessionId) {
  return apiRequest(`/attendance?sessionId=${encodeURIComponent(sessionId)}`);
}

/**
 * Fetch attendance history for the signed-in student.
 */
export function listMyAttendanceHistory() {
  return apiRequest("/attendance/my-history");
}

/**
 * Record a GPS-verified Time In for an active event.
 */
export function recordTimeIn(payload) {
  return apiRequest("/attendance/time-in", {
    method: "POST",
    body: payload
  });
}

/**
 * Record a GPS + 4-digit code Time Out for an active event.
 */
export function recordTimeOut(payload) {
  return apiRequest("/attendance/time-out", {
    method: "POST",
    body: payload
  });
}

/**
 * Manually override a student's attendance status with a reason (admin-only).
 */
export function overrideAttendance(payload) {
  return apiRequest("/attendance/override", {
    method: "POST",
    body: payload
  });
}
