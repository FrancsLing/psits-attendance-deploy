import { apiRequest } from "./apiClient.js";

/**
 * Fetch admin audit logs with optional sessionId and action filters.
 */
export function listAuditLogs(filters = {}) {
  const params = new URLSearchParams();
  if (filters.sessionId) {
    params.set("sessionId", String(filters.sessionId).trim());
  }
  if (filters.action) {
    params.set("action", String(filters.action).trim());
  }

  const query = params.toString();
  return apiRequest(query ? `/audit-logs?${query}` : "/audit-logs");
}
