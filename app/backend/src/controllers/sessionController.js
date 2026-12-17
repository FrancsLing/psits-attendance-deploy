import {
  createSession as createSessionService,
  deleteSession as deleteSessionService,
  getSessionById as getSessionByIdService,
  listActiveStudentEvents,
  listSessionsWithCounts,
  updateSession as updateSessionService
} from "../services/sessionService.js";
import { getUserById } from "../services/userService.js";
import { sendJson } from "../utils/httpResponse.js";
import {
  validateCreateSessionInput,
  validateUpdateSessionInput
} from "../validators/sessionValidator.js";
import { validateEncodedId } from "../validators/userValidator.js";

/**
 * List all sessions with attendance counts and active rotating time-out codes.
 */
export async function getSessions(_req, res) {
  const sessions = await listSessionsWithCounts();
  return sendJson(res, 200, { sessions });
}

/**
 * Validate and create a new campus attendance session.
 */
export async function createSession(req, res) {
  const body = req.body ?? {};
  const input = validateCreateSessionInput(body);
  const session = await createSessionService(input);

  return sendJson(res, 201, {
    message: "Session published and opened.",
    session
  });
}

/**
 * Fetch a single session by ID.
 */
export async function getSessionById(req, res) {
  const sessionId = validateEncodedId(req.params.id, "session ID");
  const session = await getSessionByIdService(sessionId);

  if (!session) {
    return sendJson(res, 404, { message: "Session not found." });
  }
  return sendJson(res, 200, { session });
}

/**
 * Update an existing session's metadata, schedule, geofence, or status (admin-only).
 */
export async function updateSession(req, res) {
  const sessionId = validateEncodedId(req.params.id, "session ID");
  const updates = validateUpdateSessionInput(req.body ?? {});
  const session = await updateSessionService(sessionId, updates, req.user);

  return sendJson(res, 200, {
    message: "Session updated.",
    session
  });
}

/**
 * List open attendance events for student check-in, filtered by ?section= or X-User-Id section.
 */
export async function getActiveEvents(req, res) {
  let section = String(req.query.section || "").trim();

  if (!section && req.headers["x-user-id"]) {
    const user = await getUserById(req.headers["x-user-id"]);
    if (user?.section) {
      section = String(user.section).trim();
    }
  }

  const events = await listActiveStudentEvents({ section });
  return sendJson(res, 200, { events });
}

/**
 * Delete a session and its attendance records (admin-only).
 */
export async function deleteSession(req, res) {
  const sessionId = validateEncodedId(req.params.id, "session ID");
  const result = await deleteSessionService(sessionId);
  return sendJson(res, 200, result);
}
