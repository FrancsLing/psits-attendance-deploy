import crypto from "node:crypto";
import {
  createUser,
  findUserByEmailOrStudentId,
  findUserByIdentifier
} from "../repositories/userRepository.js";
import { createHttpError } from "../utils/httpError.js";
import { sanitizeUser } from "../utils/sanitize.js";

/**
 * Register a new student account and return the sanitized user profile.
 */
export async function registerStudent({ fullName, studentId, section, email, password }) {
  const existing = await findUserByEmailOrStudentId(email, studentId);
  if (existing) {
    throw createHttpError(409, "An account with this email or Student ID already exists.");
  }

  const created = await createUser({
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    fullName,
    studentId,
    section,
    email,
    password,
    role: "student",
    createdAt: new Date().toISOString()
  });

  return sanitizeUser(created);
}

/**
 * Authenticate a user by email or Student ID and issue a session token.
 */
export async function loginUser({ identifier, password }) {
  const user = await findUserByIdentifier(identifier);
  if (!user || user.password !== password) {
    throw createHttpError(401, "Invalid email/Student ID or password.");
  }

  return {
    token: `mock-${crypto.randomUUID()}`,
    user: sanitizeUser(user)
  };
}
