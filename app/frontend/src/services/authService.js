import { normalizeFullName } from "../utils/registration.js";
import { apiRequestSafe } from "./apiClient.js";

/**
 * Authenticate an existing student or admin account.
 */
export function loginAccount({ identifier, password }) {
  return apiRequestSafe("/auth/login", {
    method: "POST",
    body: {
      identifier: String(identifier || "").trim(),
      password: String(password || "")
    }
  });
}

/**
 * Submit a new student registration to the backend API.
 */
export function registerStudentAccount({ fullName, studentId, section, email, password }) {
  return apiRequestSafe("/auth/register", {
    method: "POST",
    body: {
      fullName: normalizeFullName(fullName),
      studentId: String(studentId || "").trim(),
      section: String(section || "").trim(),
      email: String(email || "").trim(),
      password: String(password || "")
    }
  });
}
