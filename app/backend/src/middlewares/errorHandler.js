import { sendJson } from "../utils/httpResponse.js";

/**
 * Express error-handling middleware translating application and body-parser errors to JSON.
 */
export function errorHandler(error, _req, res, _next) {
  if (error?.type === "entity.too.large") {
    return sendJson(res, 413, { message: "Request body is too large." });
  }
  if (
    error?.type === "entity.parse.failed" ||
    (error instanceof SyntaxError && error.status === 400)
  ) {
    return sendJson(res, 400, { message: "Invalid JSON request body." });
  }

  const statusCode = error?.statusCode || error?.status || 500;
  const message = statusCode === 500 ? "Internal server error." : error.message;
  return sendJson(res, statusCode, { message });
}
