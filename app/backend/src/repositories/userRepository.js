import { requestJsonServer } from "./databaseRepository.js";

/**
 * List all stored user records.
 */
export async function listUsers() {
  return (await requestJsonServer("/users")) || [];
}

/**
 * Find a user by ID.
 */
export async function findUserById(userId) {
  const normalized = String(userId || "").trim();
  if (!normalized) return null;

  return requestJsonServer(`/users/${encodeURIComponent(normalized)}`, {
    allowNotFound: true
  });
}

/**
 * Find a user by email (case-insensitive) or 7-digit Student ID.
 */
export async function findUserByIdentifier(identifier) {
  const normalized = String(identifier || "").trim();
  if (!normalized) return null;

  const lower = normalized.toLowerCase();
  const users = await listUsers();
  return (
    users.find(
      (user) =>
        String(user.email || "").toLowerCase() === lower ||
        String(user.studentId || "") === normalized
    ) || null
  );
}

/**
 * Check whether an account already exists with the given email or Student ID.
 */
export async function findUserByEmailOrStudentId(email, studentId) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedId = String(studentId || "").trim();
  const users = await listUsers();
  return (
    users.find(
      (user) =>
        String(user.email || "").toLowerCase() === normalizedEmail ||
        String(user.studentId || "") === normalizedId
    ) || null
  );
}

/**
 * Create a new user record via JSON Server.
 */
export async function createUser(userRecord) {
  return requestJsonServer("/users", { method: "POST", body: userRecord });
}

/**
 * Persist updated role and optional officer position using PUT so demotion clears position.
 */
export async function updateUserRole(userId, role, position = "") {
  const normalizedId = String(userId || "").trim();
  if (!normalizedId) return null;

  const existing = await findUserById(normalizedId);
  if (!existing) return null;

  const updated = { ...existing, role, canAttend: true };
  if (role === "admin") {
    updated.position = String(position || "").trim() || existing.position || "PSITS Officer";
  } else {
    delete updated.position;
  }

  return requestJsonServer(`/users/${encodeURIComponent(normalizedId)}`, {
    method: "PUT",
    body: updated
  });
}
