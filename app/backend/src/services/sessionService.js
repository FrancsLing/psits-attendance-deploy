import crypto from "node:crypto";
import {
  listAttendanceBySessionId,
  listAttendanceRecords
} from "../repositories/attendanceRepository.js";
import {
  createSessionRecord,
  deleteSessionRecord,
  findSessionById,
  listSessions,
  updateSessionRecord
} from "../repositories/sessionRepository.js";
import { getRotatingTimeoutCode } from "../utils/codeUtils.js";
import { createHttpError } from "../utils/httpError.js";
import { stripSessionSecret } from "../utils/sanitize.js";
import { formatDateLabel, formatTimeLabel } from "../utils/timeUtils.js";
import { recordAuditLog } from "./auditLogService.js";

export const DEFAULT_AUDIENCE = "All BSIT Students";
const ALL_AUDIENCE_VALUES = new Set(["all bsit students", "all sections"]);

/**
 * Normalize a session audience/section label, defaulting to All BSIT Students.
 */
export function normalizeAudience(value) {
  const cleaned = String(value || "").trim().replace(/\s+/g, " ");
  return cleaned || DEFAULT_AUDIENCE;
}

/**
 * Return true when a session audience applies to all BSIT sections.
 */
export function isAllStudentsAudience(audience) {
  const normalized = normalizeAudience(audience).toLowerCase();
  return ALL_AUDIENCE_VALUES.has(normalized);
}

/**
 * Return true when a given section string matches the session's target audience.
 */
export function isSectionEligibleForSession(session, section) {
  if (isAllStudentsAudience(session?.audience)) return true;
  const normalizedSection = String(section || "").trim().replace(/\s+/g, " ").toLowerCase();
  if (!normalizedSection) return false;
  return normalizedSection === normalizeAudience(session?.audience).toLowerCase();
}

/**
 * Return true when a user belongs to the session's target audience.
 */
export function isUserInSessionAudience(session, user) {
  if (isAllStudentsAudience(session?.audience)) return true;
  return isSectionEligibleForSession(session, user?.section);
}

/**
 * Summarize counts for a list of attendance records.
 */
export function summarizeAttendance(records) {
  let present = 0;
  let late = 0;
  let checkedIn = 0;
  let excused = 0;
  let absent = 0;
  let timedOut = 0;

  for (const record of records) {
    if (record.status === "Present") present += 1;
    else if (record.status === "Late") late += 1;
    else if (record.status === "Checked In") checkedIn += 1;
    else if (record.status === "Excused") excused += 1;
    else if (record.status === "Absent") absent += 1;

    if (record.timeOut) timedOut += 1;
  }

  return {
    total: records.length,
    present,
    late,
    checkedIn,
    excused,
    absent,
    timedOut
  };
}

/**
 * Strip internal secrets and attach attendance counts and active time-out code.
 */
export function formatPublicSession(session, records, nowMs = Date.now()) {
  return {
    ...stripSessionSecret(session),
    counts: summarizeAttendance(records),
    timeoutCode: getRotatingTimeoutCode(session, nowMs)
  };
}

/**
 * List all sessions with attendance counts and active time-out codes attached.
 */
export async function listSessionsWithCounts() {
  const [sessions, allRecords] = await Promise.all([
    listSessions(),
    listAttendanceRecords()
  ]);
  const nowMs = Date.now();

  return sessions.map((session) => {
    const sessionRecords = allRecords.filter((record) => record.sessionId === session.id);
    return formatPublicSession(session, sessionRecords, nowMs);
  });
}

/**
 * Fetch a single sanitized session by ID, or null if not found.
 */
export async function getSessionById(sessionId) {
  const session = await findSessionById(sessionId);
  if (!session) return null;

  const records = await listAttendanceBySessionId(session.id);
  return formatPublicSession(session, records);
}

/**
 * Create and persist a new open session (all students or section-scoped).
 */
export async function createSession(input) {
  const record = {
    id: `sess-${crypto.randomUUID().slice(0, 8)}`,
    title: input.title,
    audience: normalizeAudience(input.audience),
    date: input.date,
    startTime: input.startTime,
    lateTime: input.lateTime,
    endTime: input.endTime,
    locationName: input.locationName,
    latitude: Number(input.latitude),
    longitude: Number(input.longitude),
    radius: Number(input.radius),
    status: "open",
    codeSecret: crypto.randomBytes(16).toString("hex"),
    createdAt: new Date().toISOString()
  };

  const saved = await createSessionRecord(record);
  return formatPublicSession(saved, []);
}

/**
 * Update an existing session's details or status and record an audit log entry.
 */
export async function updateSession(sessionId, updates, actingAdmin = null) {
  const existing = await findSessionById(sessionId);
  if (!existing) {
    throw createHttpError(404, "Session not found.");
  }

  const nextStartTime = updates.startTime ?? existing.startTime;
  const nextLateTime = updates.lateTime ?? existing.lateTime;
  const nextEndTime = updates.endTime ?? existing.endTime;

  if (nextStartTime && nextLateTime && nextEndTime) {
    if (nextLateTime <= nextStartTime || nextEndTime <= nextStartTime) {
      throw createHttpError(400, "Late cutoff and end time must be after start time.");
    }
  }

  const previousStatus = String(existing.status || "").toLowerCase();
  const statusChanged =
    updates.status !== undefined && String(updates.status).toLowerCase() !== previousStatus;

  const nonStatusChangedFields = Object.keys(updates).filter(
    (key) => key !== "status" && updates[key] !== existing[key]
  );

  const persisted = await updateSessionRecord(existing.id, {
    ...updates,
    updatedAt: new Date().toISOString()
  });
  if (!persisted) {
    throw createHttpError(404, "Session not found.");
  }

  if (statusChanged) {
    await recordAuditLog({
      action: "session_status_changed",
      sessionId: existing.id,
      actorId: actingAdmin?.id || null,
      actorName: actingAdmin?.fullName || null,
      details: `Session status changed from "${previousStatus || "unknown"}" to "${persisted.status}".`
    });
  }

  if (nonStatusChangedFields.length > 0 || !statusChanged) {
    const fieldSummary =
      nonStatusChangedFields.length > 0
        ? nonStatusChangedFields.join(", ")
        : Object.keys(updates).join(", ");
    await recordAuditLog({
      action: "session_updated",
      sessionId: existing.id,
      actorId: actingAdmin?.id || null,
      actorName: actingAdmin?.fullName || null,
      details: `Updated session "${persisted.title}" (${fieldSummary}).`
    });
  }

  const records = await listAttendanceBySessionId(persisted.id);
  return formatPublicSession(persisted, records);
}

/**
 * Delete a session and its attendance records (404 if missing).
 */
export async function deleteSession(sessionId) {
  const deleted = await deleteSessionRecord(sessionId);
  if (!deleted) {
    throw createHttpError(404, "Session not found.");
  }
  return {
    message: "Session deleted.",
    session: stripSessionSecret(deleted)
  };
}

/**
 * List open sessions formatted for the student dashboard, optionally filtered by section.
 */
export async function listActiveStudentEvents({ section = "" } = {}) {
  const normalizedSection = String(section || "").trim();
  const shouldFilterBySection =
    Boolean(normalizedSection) && normalizedSection.toUpperCase() !== "ADMIN";

  const sessions = await listSessions();
  return sessions
    .filter((session) => {
      if (String(session.status || "").toLowerCase() !== "open") return false;
      if (!shouldFilterBySection) return true;
      return isSectionEligibleForSession(session, normalizedSection);
    })
    .map((session) => ({
      id: session.id,
      title: session.title,
      eventDate: formatDateLabel(session.date),
      sectionName: normalizeAudience(session.audience),
      startTime: formatTimeLabel(session.startTime),
      endTime: formatTimeLabel(session.endTime),
      venueName: session.locationName,
      latitude: session.latitude,
      longitude: session.longitude,
      radiusMeters: session.radius
    }));
}
