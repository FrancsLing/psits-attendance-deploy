import jsonServer from "json-server";
import {
  AUTO_START_JSON_SERVER,
  DB_PATH,
  JSON_SERVER_HOST,
  JSON_SERVER_PORT,
  JSON_SERVER_URL
} from "../config/env.js";
import { createHttpError } from "../utils/httpError.js";

/**
 * Send an HTTP request to the JSON Server persistence API.
 */
export async function requestJsonServer(
  resourcePath,
  { method = "GET", body, allowNotFound = false } = {}
) {
  const url = `${JSON_SERVER_URL}${resourcePath}`;
  const headers = { Accept: "application/json" };
  let serializedBody;

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    serializedBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, { method, headers, body: serializedBody });
  } catch {
    throw createHttpError(503, "JSON Server database is unavailable.");
  }

  if (response.status === 404 && allowNotFound) {
    return null;
  }
  if (!response.ok) {
    throw createHttpError(502, `JSON Server request failed (${response.status}).`);
  }
  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  return text.trim() ? JSON.parse(text) : null;
}

/**
 * Ensure JSON Server is reachable, starting an embedded instance when needed.
 */
export async function startJsonServerIfNeeded() {
  try {
    const probe = await fetch(`${JSON_SERVER_URL}/users`, {
      signal: AbortSignal.timeout(800)
    });
    if (probe.ok) {
      return { managed: false, url: JSON_SERVER_URL, close: async () => {} };
    }
  } catch {
    // External JSON Server is not running yet; start embedded instance if enabled.
  }

  if (!AUTO_START_JSON_SERVER) {
    return { managed: false, url: JSON_SERVER_URL, close: async () => {} };
  }

  const server = jsonServer.create();
  server.use(jsonServer.defaults({ logger: false }));
  server.use(jsonServer.bodyParser);
  server.use(jsonServer.router(DB_PATH));

  const httpServer = await new Promise((resolve, reject) => {
    const listener = server.listen(JSON_SERVER_PORT, JSON_SERVER_HOST, () => {
      resolve(listener);
    });
    listener.on("error", reject);
  });

  return {
    managed: true,
    url: JSON_SERVER_URL,
    close: () => new Promise((resolve) => httpServer.close(() => resolve()))
  };
}
