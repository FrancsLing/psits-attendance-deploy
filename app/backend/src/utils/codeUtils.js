import crypto from "node:crypto";
import { TIMEOUT_CODE_WINDOW_MS } from "../config/env.js";

/**
 * Derive a deterministic 4-digit time-out code that rotates every 5 minutes.
 */
export function getRotatingTimeoutCode(session, nowMs = Date.now()) {
  const bucket = Math.floor(nowMs / TIMEOUT_CODE_WINDOW_MS);
  const expiresAtMs = (bucket + 1) * TIMEOUT_CODE_WINDOW_MS;
  const secret = String(session.codeSecret || session.id || "psits");
  const digest = crypto.createHmac("sha256", secret).update(String(bucket)).digest();
  const codeNumber = digest.readUInt32BE(0) % 10000;

  return {
    code: String(codeNumber).padStart(4, "0"),
    expiresAt: new Date(expiresAtMs).toISOString(),
    remainingSeconds: Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000))
  };
}