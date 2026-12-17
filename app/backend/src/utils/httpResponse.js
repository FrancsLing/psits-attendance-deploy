/**
 * Send a JSON response with the given HTTP status code.
 */
export function sendJson(res, statusCode, payload) {
  return res.status(statusCode).json(payload);
}

/**
 * Send a plain text UTF-8 response.
 */
export function sendText(res, statusCode, message) {
  return res.status(statusCode).type("text/plain; charset=utf-8").send(message);
}

/**
 * Send a 204 No Content response.
 */
export function sendNoContent(res) {
  return res.status(204).end();
}