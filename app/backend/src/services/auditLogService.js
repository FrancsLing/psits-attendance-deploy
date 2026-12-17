import crypto from "node:crypto";
import {
  createAuditLogRecord,
  listAuditLogs as listAuditLogRecords
} from "../repositories/auditLogRepository.js";

/**
 * Record an audit log entry for attendance or session actions.
 */
export async function recordAuditLog({
  action,
  sessionId = null,
  actorId = null,
  actorName = null,
  targetUserId = null,
  targetName = null,
  reason = "",
  details = ""
}) {
  const entry = {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    action: String(action || "").trim(),
    sessionId: sessionId ? String(sessionId).trim() : null,
    actorId: actorId ? String(actorId).trim() : null,
    actorName: actorName ? String(actorName).trim() : null,
    targetUserId: targetUserId ? String(targetUserId).trim() : null,
    targetName: targetName ? String(targetName).trim() : null,
    reason: String(reason || "").trim(),
    details: String(details || "").trim()
  };

  try {
    return await createAuditLogRecord(entry);
  } catch (error) {
    console.error("Failed to persist audit log entry:", error);
    return null;
  }
}

/**
 * Fetch audit logs filtered by optional sessionId and action, newest-first.
 */
export async function getAuditLogs(filters = {}) {
  return listAuditLogRecords(filters);
}
