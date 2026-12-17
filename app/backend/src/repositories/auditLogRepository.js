import { requestJsonServer } from "./databaseRepository.js";

function getTimestampMs(entry) {
  if (!entry?.timestamp) return Number.NaN;
  return Date.parse(entry.timestamp);
}

/**
 * List audit log entries with optional sessionId and action filters, sorted newest-first.
 */
export async function listAuditLogs({ sessionId, action } = {}) {
  const params = new URLSearchParams();
  const normalizedSessionId = String(sessionId || "").trim();
  const normalizedAction = String(action || "").trim();

  if (normalizedSessionId) params.set("sessionId", normalizedSessionId);
  if (normalizedAction) params.set("action", normalizedAction);

  const query = params.toString();
  const resourcePath = query ? `/auditLogs?${query}` : "/auditLogs";
  const logs = (await requestJsonServer(resourcePath)) || [];

  return [...logs].sort((a, b) => {
    const aMs = getTimestampMs(a);
    const bMs = getTimestampMs(b);
    const aValid = Number.isFinite(aMs);
    const bValid = Number.isFinite(bMs);

    if (aValid && bValid) return bMs - aMs;
    if (aValid) return -1;
    if (bValid) return 1;
    return 0;
  });
}

/**
 * Persist a new audit log entry via JSON Server.
 */
export async function createAuditLogRecord(entry) {
  return requestJsonServer("/auditLogs", { method: "POST", body: entry });
}
