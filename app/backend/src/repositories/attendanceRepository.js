import { requestJsonServer } from "./databaseRepository.js";

/**
 * List all stored attendance records.
 */
export async function listAttendanceRecords() {
  return (await requestJsonServer("/attendanceRecords")) || [];
}

/**
 * List attendance records belonging to a specific session.
 */
export async function listAttendanceBySessionId(sessionId) {
  const normalizedId = String(sessionId || "").trim();
  if (!normalizedId) return [];

  return (
    (await requestJsonServer(
      `/attendanceRecords?sessionId=${encodeURIComponent(normalizedId)}`
    )) || []
  );
}

/**
 * List attendance records belonging to a specific user.
 */
export async function listAttendanceByUserId(userId) {
  const normalizedId = String(userId || "").trim();
  if (!normalizedId) return [];

  return (
    (await requestJsonServer(
      `/attendanceRecords?userId=${encodeURIComponent(normalizedId)}`
    )) || []
  );
}

/**
 * Find an existing attendance record for a given session and user.
 */
export async function findAttendanceBySessionAndUser(sessionId, userId) {
  const records =
    (await requestJsonServer(
      `/attendanceRecords?sessionId=${encodeURIComponent(sessionId)}&userId=${encodeURIComponent(userId)}`
    )) || [];
  return records[0] || null;
}

/**
 * Append a new attendance record via JSON Server.
 */
export async function createAttendanceRecord(record) {
  return requestJsonServer("/attendanceRecords", { method: "POST", body: record });
}

/**
 * Merge field updates onto an attendance record by ID via JSON Server.
 */
export async function updateAttendanceRecord(recordId, updates) {
  return requestJsonServer(`/attendanceRecords/${encodeURIComponent(recordId)}`, {
    method: "PATCH",
    body: updates,
    allowNotFound: true
  });
}
