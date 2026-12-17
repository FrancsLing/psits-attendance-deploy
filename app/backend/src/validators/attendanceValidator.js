import { createHttpError } from "../utils/httpError.js";

const OVERRIDE_STATUS_MAP = new Map([
  ["present", "Present"],
  ["late", "Late"],
  ["absent", "Absent"],
  ["excused", "Excused"]
]);

/**
 * Validate and normalize student Time In payload.
 */
export function validateTimeInInput(body) {
  const eventId = String(body.eventId || "").trim();
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);

  if (!eventId) {
    throw createHttpError(400, "Event ID is required.");
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw createHttpError(400, "Valid GPS coordinates are required.");
  }

  return {
    eventId,
    latitude,
    longitude
  };
}

/**
 * Validate and normalize student Time Out payload.
 */
export function validateTimeOutInput(body) {
  const eventId = String(body.eventId || "").trim();
  const code = String(body.code || "").trim();
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);

  if (!eventId) {
    throw createHttpError(400, "Event ID is required.");
  }
  if (!/^\d{4}$/.test(code)) {
    throw createHttpError(400, "Invalid or expired 4-digit time-out code.");
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw createHttpError(400, "Valid GPS coordinates are required.");
  }

  return {
    eventId,
    code,
    latitude,
    longitude
  };
}

/**
 * Validate admin manual attendance override input.
 */
export function validateOverrideInput(body) {
  const sessionId = String(body.sessionId || "").trim();
  const userId = String(body.userId || "").trim();
  const rawStatus = String(body.status || "").trim().toLowerCase();
  const status = OVERRIDE_STATUS_MAP.get(rawStatus);
  const reason = String(body.reason || "").trim().replace(/\s+/g, " ");

  if (!sessionId) {
    throw createHttpError(400, "Session ID is required.");
  }
  if (!userId) {
    throw createHttpError(400, "User ID is required.");
  }
  if (!status) {
    throw createHttpError(400, "Status must be Present, Late, Absent, or Excused.");
  }
  if (reason.length < 3) {
    throw createHttpError(400, "A reason of at least 3 characters is required.");
  }

  return {
    sessionId,
    userId,
    status,
    reason
  };
}
