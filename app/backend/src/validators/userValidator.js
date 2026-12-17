import { createHttpError } from "../utils/httpError.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STUDENT_ID_PATTERN = /^[0-9]{7}$/;

/**
 * Validate and normalize admin account creation payload.
 */
export function validateCreateAdminInput(body) {
  const fullName = String(body.fullName || "").trim().replace(/\s+/g, " ");
  const studentId = String(body.studentId || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (!fullName) {
    throw createHttpError(400, "Full name is required.");
  }
  if (!STUDENT_ID_PATTERN.test(studentId)) {
    throw createHttpError(400, "Admin ID must be 7 digits.");
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw createHttpError(400, "Enter a valid email address.");
  }
  if (password.length < 8) {
    throw createHttpError(400, "Password must be at least 8 characters.");
  }

  return { fullName, studentId, email, password };
}

/**
 * Validate role update payload for admin promotion or demotion.
 */
export function validateUpdateUserRoleInput(body) {
  const role = String(body.role || "").trim().toLowerCase();
  if (role !== "admin" && role !== "student") {
    throw createHttpError(400, "Role must be 'admin' or 'student'.");
  }

  return {
    role,
    position: String(body.position || "").trim()
  };
}

/**
 * Safely decode a URL path ID parameter.
 */
export function validateEncodedId(rawId, label = "ID") {
  try {
    return decodeURIComponent(rawId);
  } catch {
    throw createHttpError(400, `Invalid ${label}.`);
  }
}
