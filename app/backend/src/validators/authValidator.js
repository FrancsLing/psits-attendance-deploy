import { createHttpError } from "../utils/httpError.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STUDENT_ID_PATTERN = /^[0-9]{7}$/;

/**
 * Validate and normalize student registration payload.
 */
export function validateRegisterInput(body) {
  const fullName = String(body.fullName || "").trim().replace(/\s+/g, " ");
  const studentId = String(body.studentId || "").trim();
  const section = String(body.section || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (!fullName) {
    throw createHttpError(400, "Full name is required.");
  }
  if (!STUDENT_ID_PATTERN.test(studentId)) {
    throw createHttpError(400, "Student ID must be 7 digits.");
  }
  if (!section) {
    throw createHttpError(400, "Year & Section is required.");
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw createHttpError(400, "Enter a valid email address.");
  }
  if (password.length < 8) {
    throw createHttpError(400, "Password must be at least 8 characters.");
  }

  return { fullName, studentId, section, email, password };
}

/**
 * Validate and normalize login payload.
 */
export function validateLoginInput(body) {
  const identifier = String(body.identifier || "").trim();
  const password = typeof body.password === "string" ? body.password : "";

  if (!identifier || !password) {
    throw createHttpError(400, "Email or Student ID and password are required.");
  }

  return { identifier, password };
}
