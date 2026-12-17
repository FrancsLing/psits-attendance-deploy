import crypto from "node:crypto";
import {
  createUser,
  findUserByEmailOrStudentId,
  findUserById,
  listUsers,
  updateUserRole
} from "../repositories/userRepository.js";
import { createHttpError } from "../utils/httpError.js";
import { sanitizeUser } from "../utils/sanitize.js";

/**
 * Resolve a raw user record by ID for authentication middleware.
 */
export async function getUserById(userId) {
  return findUserById(userId);
}

/**
 * List all registered users without password fields.
 */
export async function listAllUsers() {
  const users = await listUsers();
  return users.map(sanitizeUser);
}

/**
 * Create a new admin account (admin-only flow).
 */
export async function createAdminAccount({ fullName, studentId, email, password }) {
  const existing = await findUserByEmailOrStudentId(email, studentId);
  if (existing) {
    throw createHttpError(409, "An account with this email or ID already exists.");
  }

  const created = await createUser({
    id: `admin-${crypto.randomUUID().slice(0, 8)}`,
    fullName,
    studentId,
    section: "ADMIN",
    email,
    password,
    role: "admin",
    createdAt: new Date().toISOString()
  });

  return sanitizeUser(created);
}

/**
 * Promote a student to admin/officer or demote a non-primary admin to student.
 */
export async function changeUserRole({ actingAdmin, targetUserId, role, position }) {
  if (role !== "admin" && (targetUserId === "admin-1" || targetUserId === actingAdmin.id)) {
    throw createHttpError(400, "You cannot demote this admin account.");
  }

  const updated = await updateUserRole(targetUserId, role, position);
  if (!updated) {
    throw createHttpError(404, "User not found.");
  }

  return {
    message: role === "admin"
      ? "User promoted to admin. They can still Time In & Time Out."
      : "User changed to student.",
    user: sanitizeUser(updated)
  };
}
