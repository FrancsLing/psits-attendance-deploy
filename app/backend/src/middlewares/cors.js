import { CORS_HEADERS } from "../config/env.js";
import { sendNoContent } from "../utils/httpResponse.js";

/**
 * Attach CORS headers and respond immediately to OPTIONS preflight requests.
 */
export function corsMiddleware(req, res, next) {
  res.set(CORS_HEADERS);
  if (req.method === "OPTIONS") {
    return sendNoContent(res);
  }
  return next();
}
