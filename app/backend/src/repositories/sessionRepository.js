import { requestJsonServer } from "./databaseRepository.js";

function getCreatedAtMs(session) {
  if (!session?.createdAt) return Number.NaN;
  return Date.parse(session.createdAt);
}

/**
 * List all stored session records sorted newest-first by createdAt.
 */
export async function listSessions() {
  const sessions = (await requestJsonServer("/sessions")) || [];
  return [...sessions].sort((a, b) => {
    const aMs = getCreatedAtMs(a);
    const bMs = getCreatedAtMs(b);
    const aValid = Number.isFinite(aMs);
    const bValid = Number.isFinite(bMs);

    if (aValid && bValid) return bMs - aMs;
    if (aValid) return -1;
    if (bValid) return 1;
    return 0;
  });
}

/**
 * Find a session record by ID, or null if not found.
 */
export async function findSessionById(sessionId) {
  const normalizedId = String(sessionId || "").trim();
  if (!normalizedId) return null;

  return requestJsonServer(`/sessions/${encodeURIComponent(normalizedId)}`, {
    allowNotFound: true
  });
}

/**
 * Create a new session record via JSON Server.
 */
export async function createSessionRecord(sessionRecord) {
  return requestJsonServer("/sessions", { method: "POST", body: sessionRecord });
}

/**
 * Merge field updates onto an existing session record via JSON Server.
 */
export async function updateSessionRecord(sessionId, updates) {
  const normalizedId = String(sessionId || "").trim();
  if (!normalizedId) return null;

  return requestJsonServer(`/sessions/${encodeURIComponent(normalizedId)}`, {
    method: "PATCH",
    body: updates,
    allowNotFound: true
  });
}

/**
 * Remove a session and sequentially cascade-delete its attendance records via JSON Server.
 */
export async function deleteSessionRecord(sessionId) {
  const normalizedId = String(sessionId || "").trim();
  if (!normalizedId) return null;

  const existing = await findSessionById(normalizedId);
  if (!existing) return null;

  const related =
    (await requestJsonServer(
      `/attendanceRecords?sessionId=${encodeURIComponent(normalizedId)}`
    )) || [];

  for (const record of related) {
    await requestJsonServer(
      `/attendanceRecords/${encodeURIComponent(record.id)}`,
      { method: "DELETE", allowNotFound: true }
    );
  }

  await requestJsonServer(`/sessions/${encodeURIComponent(normalizedId)}`, {
    method: "DELETE",
    allowNotFound: true
  });
  return existing;
}
