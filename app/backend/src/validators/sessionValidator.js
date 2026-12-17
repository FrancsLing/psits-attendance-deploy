import { createHttpError } from "../utils/httpError.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}$/;
const DEFAULT_AUDIENCE = "All BSIT Students";
const ALLOWED_SESSION_STATUSES = new Set(["open", "closed", "cancelled"]);

function normalizeAudienceInput(value) {
  const cleaned = String(value || "").trim().replace(/\s+/g, " ");
  return cleaned || DEFAULT_AUDIENCE;
}

/**
 * Validate and normalize new session creation input.
 */
export function validateCreateSessionInput(body) {
  const title = String(body.title || "").trim().replace(/\s+/g, " ");
  const rawAudience = body.audience !== undefined ? body.audience : body.section;
  const audience = normalizeAudienceInput(rawAudience);
  const date = String(body.date || "").trim();
  const startTime = String(body.startTime || "").trim();
  const lateTime = String(body.lateTime || "").trim();
  const endTime = String(body.endTime || "").trim();
  const locationName = String(body.locationName || "").trim().replace(/\s+/g, " ");
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const radius = Number(body.radius);

  if (!title) {
    throw createHttpError(400, "Session title is required.");
  }
  if (!DATE_PATTERN.test(date)) {
    throw createHttpError(400, "Valid session date (YYYY-MM-DD) is required.");
  }
  if (!TIME_PATTERN.test(startTime) || !TIME_PATTERN.test(lateTime) || !TIME_PATTERN.test(endTime)) {
    throw createHttpError(400, "Start, late cutoff, and end times are required.");
  }
  if (lateTime <= startTime || endTime <= startTime) {
    throw createHttpError(400, "Late cutoff and end time must be after start time.");
  }
  if (!locationName) {
    throw createHttpError(400, "Location name is required.");
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw createHttpError(400, "Valid zone coordinates are required.");
  }
  if (!Number.isFinite(radius) || radius <= 0) {
    throw createHttpError(400, "Valid zone radius is required.");
  }

  return {
    title,
    audience,
    date,
    startTime,
    lateTime,
    endTime,
    locationName,
    latitude,
    longitude,
    radius
  };
}

/**
 * Validate and normalize partial or full session update input.
 */
export function validateUpdateSessionInput(body) {
  const updates = {};

  if (body.title !== undefined) {
    const title = String(body.title || "").trim().replace(/\s+/g, " ");
    if (!title) {
      throw createHttpError(400, "Session title cannot be empty.");
    }
    updates.title = title;
  }

  if (body.audience !== undefined || body.section !== undefined) {
    const rawAudience = body.audience !== undefined ? body.audience : body.section;
    updates.audience = normalizeAudienceInput(rawAudience);
  }

  if (body.date !== undefined) {
    const date = String(body.date || "").trim();
    if (!DATE_PATTERN.test(date)) {
      throw createHttpError(400, "Valid session date (YYYY-MM-DD) is required.");
    }
    updates.date = date;
  }

  if (body.startTime !== undefined) {
    const startTime = String(body.startTime || "").trim();
    if (!TIME_PATTERN.test(startTime)) {
      throw createHttpError(400, "Valid start time (HH:MM) is required.");
    }
    updates.startTime = startTime;
  }

  if (body.lateTime !== undefined) {
    const lateTime = String(body.lateTime || "").trim();
    if (!TIME_PATTERN.test(lateTime)) {
      throw createHttpError(400, "Valid late cutoff time (HH:MM) is required.");
    }
    updates.lateTime = lateTime;
  }

  if (body.endTime !== undefined) {
    const endTime = String(body.endTime || "").trim();
    if (!TIME_PATTERN.test(endTime)) {
      throw createHttpError(400, "Valid end time (HH:MM) is required.");
    }
    updates.endTime = endTime;
  }

  if (body.locationName !== undefined) {
    const locationName = String(body.locationName || "").trim().replace(/\s+/g, " ");
    if (!locationName) {
      throw createHttpError(400, "Location name cannot be empty.");
    }
    updates.locationName = locationName;
  }

  if (body.latitude !== undefined) {
    const latitude = Number(body.latitude);
    if (!Number.isFinite(latitude)) {
      throw createHttpError(400, "Valid zone latitude is required.");
    }
    updates.latitude = latitude;
  }

  if (body.longitude !== undefined) {
    const longitude = Number(body.longitude);
    if (!Number.isFinite(longitude)) {
      throw createHttpError(400, "Valid zone longitude is required.");
    }
    updates.longitude = longitude;
  }

  if (body.radius !== undefined) {
    const radius = Number(body.radius);
    if (!Number.isFinite(radius) || radius <= 0) {
      throw createHttpError(400, "Valid zone radius is required.");
    }
    updates.radius = radius;
  }

  if (body.status !== undefined) {
    const status = String(body.status || "").trim().toLowerCase();
    if (!ALLOWED_SESSION_STATUSES.has(status)) {
      throw createHttpError(400, "Session status must be open, closed, or cancelled.");
    }
    updates.status = status;
  }

  if (Object.keys(updates).length === 0) {
    throw createHttpError(400, "Provide at least one session field to update.");
  }

  return updates;
}
