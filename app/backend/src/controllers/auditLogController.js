import { getAuditLogs as getAuditLogsService } from "../services/auditLogService.js";
import { sendJson } from "../utils/httpResponse.js";

/**
 * Fetch audit log entries (admin-only), optionally filtered by sessionId and action.
 */
export async function getAuditLogs(req, res) {
  const sessionId = String(req.query.sessionId || "").trim();
  const action = String(req.query.action || "").trim();
  const logs = await getAuditLogsService({ sessionId, action });
  return sendJson(res, 200, { logs });
}
