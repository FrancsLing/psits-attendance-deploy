import { getSession } from "../utils/session.js";

/**
 * Resolve the backend API base URL for Live Server, file://, and port 3000.
 */
export function getApiBase() {
  const metaApiBase =
    typeof document !== "undefined"
      ? document.querySelector?.('meta[name="api-base"]')?.content
      : "";
  if (metaApiBase) return metaApiBase;

  const isLiveServer =
    typeof window !== "undefined" &&
    (window.location?.port === "5500" || window.location?.protocol === "file:");
  if (!isLiveServer) return "/api";

  const host = window.location?.hostname === "127.0.0.1" ? "127.0.0.1" : "localhost";
  return `http://${host}:3000/api`;
}

/**
 * Execute an API request and return { ok, status, data } without throwing on HTTP errors.
 */
export async function apiRequestSafe(path, options = {}) {
  const session = getSession();
  const headers = new Headers(options.headers);

  let body = options.body;
  if (body !== undefined && body !== null) {
    if (typeof body !== "string") {
      body = JSON.stringify(body);
    }
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
  }

  if (session?.token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${session.token}`);
  }
  if (session?.user?.id && !headers.has("X-User-Id")) {
    headers.set("X-User-Id", String(session.user.id));
  }

  const response = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers,
    body
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  return { ok: response.ok, status: response.status, data };
}

/**
 * Execute an API request and throw an Error on non-2xx responses.
 */
export async function apiRequest(path, options = {}) {
  const { ok, status, data } = await apiRequestSafe(path, options);
  if (!ok) {
    throw new Error(data?.message || `Request failed (${status})`);
  }
  return data;
}
