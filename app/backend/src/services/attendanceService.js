import crypto from "node:crypto";
import {
  createAttendanceRecord,
  findAttendanceBySessionAndUser,
  listAttendanceBySessionId,
  listAttendanceByUserId,
  listAttendanceRecords,
  updateAttendanceRecord
} from "../repositories/attendanceRepository.js";
import { findSessionById, listSessions } from "../repositories/sessionRepository.js";
import { findUserById, listUsers } from "../repositories/userRepository.js";
import { getRotatingTimeoutCode } from "../utils/codeUtils.js";
import { calculateDistanceMeters } from "../utils/geoUtils.js";
import { createHttpError } from "../utils/httpError.js";
import { stripSessionSecret } from "../utils/sanitize.js";
import { formatTimeLabel, getCurrentHHMM } from "../utils/timeUtils.js";
import { recordAuditLog } from "./auditLogService.js";
import {
  isUserInSessionAudience,
  normalizeAudience,
  summarizeAttendance
} from "./sessionService.js";

const MAX_TIMEOUT_CODE_ATTEMPTS = 5;
const TIMEOUT_LOCKOUT_MS = 15 * 60 * 1000;
const timeoutAttemptState = new Map();

function getTimeoutAttemptKey(sessionId, userId) {
  return `${sessionId}:${userId}`;
}

function getActiveLockoutRemainingMinutes(attemptKey, nowMs = Date.now()) {
  const state = timeoutAttemptState.get(attemptKey);
  if (!state || !state.lockedUntil) return 0;

  if (state.lockedUntil <= nowMs) {
    timeoutAttemptState.delete(attemptKey);
    return 0;
  }

  return Math.max(1, Math.ceil((state.lockedUntil - nowMs) / 60000));
}

function assertInsideGeofence(session, latitude, longitude) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  const targetLat = Number(session.latitude);
  const targetLng = Number(session.longitude);
  const radius = Number(session.radius);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw createHttpError(400, "Valid GPS coordinates are required.");
  }
  if (!Number.isFinite(targetLat) || !Number.isFinite(targetLng) || !Number.isFinite(radius)) {
    throw createHttpError(400, "Session geofence coordinates are not configured.");
  }

  const distance = calculateDistanceMeters(lat, lng, targetLat, targetLng);
  if (distance > radius) {
    throw createHttpError(
      400,
      `You are outside the ${radius}m event zone (${Math.round(distance)}m away).`
    );
  }
}

function formatStudentRecord(record, sessionTitle) {
  return {
    id: record.id,
    eventId: record.sessionId,
    eventTitle: sessionTitle || "PSITS Event",
    timeIn: record.timeIn ? formatTimeLabel(record.timeIn) : null,
    timeOut: record.timeOut ? formatTimeLabel(record.timeOut) : null,
    status: record.status,
    overrideReason: record.overrideReason || null
  };
}

function isEligibleAttendee(user) {
  if (!user) return false;
  const role = String(user.role || "").toLowerCase();
  if (role === "student") return true;
  if (user.id === "admin-1") return false;
  return Boolean(user.canAttend) || String(user.section || "").toUpperCase() !== "ADMIN";
}

function buildAbsentStudents(session, records, users) {
  const recordedUserIds = new Set();
  const recordedStudentIds = new Set();

  for (const record of records) {
    if (record.userId) recordedUserIds.add(String(record.userId));
    if (record.studentId) recordedStudentIds.add(String(record.studentId).trim());
  }

  return users
    .filter((user) => {
      if (!isEligibleAttendee(user)) return false;
      if (!isUserInSessionAudience(session, user)) return false;
      const uid = String(user.id || "");
      const sid = String(user.studentId || "").trim();
      if (uid && recordedUserIds.has(uid)) return false;
      if (sid && recordedStudentIds.has(sid)) return false;
      return true;
    })
    .map((user) => ({
      id: `absent-${session.id}-${user.id}`,
      sessionId: session.id,
      userId: user.id,
      fullName: user.fullName || "Student",
      studentId: user.studentId || "",
      section: user.section || "",
      email: user.email || "",
      timeIn: null,
      timeOut: null,
      status: "Absent"
    }))
    .sort(
      (a, b) =>
        String(a.section || "").localeCompare(String(b.section || "")) ||
        String(a.fullName || "").localeCompare(String(b.fullName || ""))
    );
}

/**
 * Fetch attendance records, absent students, and summary, optionally scoped to one sessionId.
 */
export async function getSessionAttendance(sessionId) {
  const normalizedId = String(sessionId || "").trim();

  if (normalizedId) {
    const session = await findSessionById(normalizedId);
    if (!session) {
      return {
        session: null,
        records: [],
        absentStudents: [],
        summary: { ...summarizeAttendance([]), absent: 0 }
      };
    }
    const [records, users] = await Promise.all([
      listAttendanceBySessionId(normalizedId),
      listUsers()
    ]);
    const absentStudents = buildAbsentStudents(session, records, users);
    const baseSummary = summarizeAttendance(records);
    return {
      session: stripSessionSecret(session),
      records,
      absentStudents,
      summary: {
        ...baseSummary,
        absent: baseSummary.absent + absentStudents.length
      }
    };
  }

  const records = await listAttendanceRecords();
  return {
    session: null,
    records,
    absentStudents: [],
    summary: summarizeAttendance(records)
  };
}

/**
 * List attendance records belonging to the signed-in student.
 */
export async function listStudentHistory(userId) {
  const [sessions, userRecords] = await Promise.all([
    listSessions(),
    listAttendanceByUserId(userId)
  ]);
  const sessionTitles = new Map(sessions.map((s) => [s.id, s.title]));
  return userRecords.map((record) => formatStudentRecord(record, sessionTitles.get(record.sessionId)));
}

/**
 * Record Time In for a student inside an open session's geofence and eligible section.
 */
export async function recordStudentTimeIn({ user, eventId, latitude, longitude }) {
  const session = await findSessionById(eventId);
  if (!session || String(session.status || "").toLowerCase() !== "open") {
    await recordAuditLog({
      action: "time_in_failed",
      sessionId: eventId || null,
      actorId: user.id,
      actorName: user.fullName,
      targetUserId: user.id,
      targetName: user.fullName,
      details: "Open session not found."
    });
    throw createHttpError(404, "Open session not found.");
  }

  if (!isUserInSessionAudience(session, user)) {
    const audienceLabel = normalizeAudience(session.audience);
    await recordAuditLog({
      action: "time_in_failed",
      sessionId: session.id,
      actorId: user.id,
      actorName: user.fullName,
      targetUserId: user.id,
      targetName: user.fullName,
      details: `Section mismatch: user section "${user.section || "Unknown"}" is not eligible for "${audienceLabel}".`
    });
    throw createHttpError(403, `This session is restricted to ${audienceLabel}.`);
  }

  try {
    assertInsideGeofence(session, latitude, longitude);
  } catch (error) {
    await recordAuditLog({
      action: "time_in_failed",
      sessionId: session.id,
      actorId: user.id,
      actorName: user.fullName,
      targetUserId: user.id,
      targetName: user.fullName,
      details: error.message
    });
    throw error;
  }

  const existing = await findAttendanceBySessionAndUser(session.id, user.id);
  if (existing) {
    await recordAuditLog({
      action: "time_in_failed",
      sessionId: session.id,
      actorId: user.id,
      actorName: user.fullName,
      targetUserId: user.id,
      targetName: user.fullName,
      details: "Duplicate Time In attempt."
    });
    throw createHttpError(409, "You have already recorded Time In for this session.");
  }

  const nowHHMM = getCurrentHHMM();
  const status = session.lateTime && nowHHMM > session.lateTime ? "Late" : "Checked In";

  const newRecord = {
    id: `att-${crypto.randomUUID().slice(0, 8)}`,
    sessionId: session.id,
    userId: user.id,
    fullName: user.fullName,
    studentId: user.studentId,
    section: user.section,
    timeIn: nowHHMM,
    timeOut: null,
    status
  };

  const saved = await createAttendanceRecord(newRecord);
  await recordAuditLog({
    action: "time_in_success",
    sessionId: session.id,
    actorId: user.id,
    actorName: user.fullName,
    targetUserId: user.id,
    targetName: user.fullName,
    details: `Recorded Time In (${status}) at ${nowHHMM}.`
  });

  return formatStudentRecord(saved, session.title);
}

/**
 * Verify the active 4-digit rotating code + geofence (with lockout protection) and record Time Out.
 */
export async function recordStudentTimeOut({ user, eventId, code, latitude, longitude }) {
  const session = await findSessionById(eventId);
  if (!session || String(session.status || "").toLowerCase() !== "open") {
    await recordAuditLog({
      action: "time_out_failed",
      sessionId: eventId || null,
      actorId: user.id,
      actorName: user.fullName,
      targetUserId: user.id,
      targetName: user.fullName,
      details: "Open session not found."
    });
    throw createHttpError(404, "Open session not found.");
  }

  const existing = await findAttendanceBySessionAndUser(session.id, user.id);
  if (!existing || existing.timeOut) {
    await recordAuditLog({
      action: "time_out_failed",
      sessionId: session.id,
      actorId: user.id,
      actorName: user.fullName,
      targetUserId: user.id,
      targetName: user.fullName,
      details: "Time Out attempted without an active Time In record."
    });
    throw createHttpError(400, "Record Time In before recording Time Out.");
  }

  const attemptKey = getTimeoutAttemptKey(session.id, user.id);
  const lockedMinutes = getActiveLockoutRemainingMinutes(attemptKey);
  if (lockedMinutes > 0) {
    await recordAuditLog({
      action: "time_out_locked",
      sessionId: session.id,
      actorId: user.id,
      actorName: user.fullName,
      targetUserId: user.id,
      targetName: user.fullName,
      details: `Time Out blocked by lockout (${lockedMinutes} minute(s) remaining).`
    });
    throw createHttpError(
      429,
      `Too many wrong time-out code attempts. Try again in ${lockedMinutes} minute(s).`
    );
  }

  try {
    assertInsideGeofence(session, latitude, longitude);
  } catch (error) {
    await recordAuditLog({
      action: "time_out_failed",
      sessionId: session.id,
      actorId: user.id,
      actorName: user.fullName,
      targetUserId: user.id,
      targetName: user.fullName,
      details: error.message
    });
    throw error;
  }

  const expectedCode = getRotatingTimeoutCode(session).code;
  if (String(code || "").trim() !== expectedCode) {
    const currentState = timeoutAttemptState.get(attemptKey) || {
      failedAttempts: 0,
      lockedUntil: null
    };
    const nextFailedAttempts = currentState.failedAttempts + 1;

    if (nextFailedAttempts >= MAX_TIMEOUT_CODE_ATTEMPTS) {
      const lockedUntil = Date.now() + TIMEOUT_LOCKOUT_MS;
      timeoutAttemptState.set(attemptKey, {
        failedAttempts: nextFailedAttempts,
        lockedUntil
      });
      await recordAuditLog({
        action: "time_out_locked",
        sessionId: session.id,
        actorId: user.id,
        actorName: user.fullName,
        targetUserId: user.id,
        targetName: user.fullName,
        details: `Reached ${MAX_TIMEOUT_CODE_ATTEMPTS} failed code attempts; locked for 15 minutes.`
      });
      throw createHttpError(
        400,
        "Invalid or expired 4-digit time-out code. Maximum attempts reached; locked for 15 minutes."
      );
    }

    timeoutAttemptState.set(attemptKey, {
      failedAttempts: nextFailedAttempts,
      lockedUntil: null
    });
    const remaining = MAX_TIMEOUT_CODE_ATTEMPTS - nextFailedAttempts;
    await recordAuditLog({
      action: "time_out_failed",
      sessionId: session.id,
      actorId: user.id,
      actorName: user.fullName,
      targetUserId: user.id,
      targetName: user.fullName,
      details: `Wrong time-out code (${nextFailedAttempts}/${MAX_TIMEOUT_CODE_ATTEMPTS} failed attempts).`
    });
    throw createHttpError(
      400,
      `Invalid or expired 4-digit time-out code. ${remaining} attempt(s) remaining.`
    );
  }

  timeoutAttemptState.delete(attemptKey);

  const timeOutHHMM = getCurrentHHMM();
  const nextStatus = existing.status === "Late" ? "Late" : "Present";
  const updated = await updateAttendanceRecord(existing.id, {
    timeOut: timeOutHHMM,
    status: nextStatus
  });

  await recordAuditLog({
    action: "time_out_success",
    sessionId: session.id,
    actorId: user.id,
    actorName: user.fullName,
    targetUserId: user.id,
    targetName: user.fullName,
    details: `Recorded Time Out (${nextStatus}) at ${timeOutHHMM}.`
  });

  return formatStudentRecord(updated, session.title);
}

/**
 * Admin manual override for a student's attendance status with a required reason.
 */
export async function overrideStudentAttendance({
  actingAdmin,
  sessionId,
  userId,
  status,
  reason
}) {
  const session = await findSessionById(sessionId);
  if (!session) {
    throw createHttpError(404, "Session not found.");
  }

  const [targetUser, existing] = await Promise.all([
    findUserById(userId),
    findAttendanceBySessionAndUser(session.id, userId)
  ]);

  if (!targetUser && !existing) {
    throw createHttpError(404, "Student not found.");
  }

  const previousStatus = existing ? existing.status : "Absent";
  const overriddenAt = new Date().toISOString();
  const overriddenBy = actingAdmin?.fullName || actingAdmin?.id || "Admin";
  const overriddenById = actingAdmin?.id || null;

  let savedRecord;
  if (existing) {
    savedRecord = await updateAttendanceRecord(existing.id, {
      status,
      overrideReason: reason,
      overriddenBy,
      overriddenById,
      overriddenAt
    });
  } else {
    savedRecord = await createAttendanceRecord({
      id: `att-${crypto.randomUUID().slice(0, 8)}`,
      sessionId: session.id,
      userId: targetUser.id,
      fullName: targetUser.fullName || "Student",
      studentId: targetUser.studentId || "",
      section: targetUser.section || "",
      timeIn: null,
      timeOut: null,
      status,
      overrideReason: reason,
      overriddenBy,
      overriddenById,
      overriddenAt
    });
  }

  const targetName = targetUser?.fullName || existing?.fullName || userId;
  await recordAuditLog({
    action: "manual_override",
    sessionId: session.id,
    actorId: overriddenById,
    actorName: overriddenBy,
    targetUserId: userId,
    targetName,
    reason,
    details: `${previousStatus} -> ${status}: ${reason}`
  });

  const updatedSessionAttendance = await getSessionAttendance(session.id);

  return {
    message: `Attendance marked as ${status}.`,
    record: savedRecord,
    summary: updatedSessionAttendance.summary
  };
}
