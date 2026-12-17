import { sendJson } from "../utils/httpResponse.js";

/**
 * Return server health check payload.
 */
export function getHealth(_req, res) {
  return sendJson(res, 200, { ok: true });
}
