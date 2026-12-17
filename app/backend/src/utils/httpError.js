/**
 * Create an Error instance tagged with an HTTP status code.
 */
export function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}