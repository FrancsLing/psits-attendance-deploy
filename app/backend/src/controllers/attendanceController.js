import {
  getSessionAttendance,
  listStudentHistory,
  overrideStudentAttendance,
  recordStudentTimeIn,
  recordStudentTimeOut
} from "../services/attendanceService.js";
import { sendJson } from "../utils/httpResponse.js";
import {
  validateOverrideInput,
  validateTimeInInput,
  validateTimeOutInput
} from "../validators/attendanceValidator.js";

/**
 * Fetch attendance logs and summary, optionally filtered by ?sessionId=.
 */
export async function getAttendance(req, res) {
  const sessionId = String(req.query.sessionId || "");
  const result = await getSessionAttendance(sessionId);

  if (sessionId && !result.session) {
    return sendJson(res, 404, { message: "Session not found." });
  }
  return sendJson(res, 200, result);
}

/**
 * List attendance history for the signed-in student.
 */
export async function getMyHistory(req, res) {
  const user = req.user;
  const records = await listStudentHistory(user.id);
  return sendJson(res, 200, { records });
}

/**
 * Record Time In for the signed-in student inside an open event's geofence.
 */
export async function timeIn(req, res) {
  const user = req.user;
  const body = req.body ?? {};
  const input = validateTimeInInput(body);
  const record = await recordStudentTimeIn({ user, ...input });

  return sendJson(res, 201, { record });
}

/**
 * Record Time Out using the rotating 4-digit code and geofence check.
 */
export async function timeOut(req, res) {
  const user = req.user;
  const body = req.body ?? {};
  const input = validateTimeOutInput(body);
  const record = await recordStudentTimeOut({ user, ...input });

  return sendJson(res, 200, { record });
}

/**
 * Manually override a student's attendance status with a required reason (admin-only).
 */
export async function overrideAttendance(req, res) {
  const input = validateOverrideInput(req.body ?? {});
  const result = await overrideStudentAttendance({
    actingAdmin: req.user,
    ...input
  });

  return sendJson(res, 200, result);
}
