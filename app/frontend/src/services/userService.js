import { apiRequest, apiRequestSafe } from "./apiClient.js";

/**
 * Fetch all registered users (throws on HTTP error).
 */
export function listUsers() {
  return apiRequest("/users");
}

/**
 * Fetch all registered users returning { ok, status, data }.
 */
export function listUsersSafe() {
  return apiRequestSafe("/users");
}

/**
 * Create a new admin account (admin-only).
 */
export function createAdminAccount(payload) {
  return apiRequestSafe("/admin/users", {
    method: "POST",
    body: payload
  });
}

/**
 * Promote/update an officer position or demote an admin back to student (throws on error).
 */
export function updateUserRole(userId, role, position = "") {
  const body = position ? { role, position } : { role };
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}/role`, {
    method: "POST",
    body
  });
}

/**
 * Promote/demote a user returning { ok, status, data }.
 */
export function updateUserRoleSafe(userId, role, position = "") {
  const body = position ? { role, position } : { role };
  return apiRequestSafe(`/admin/users/${encodeURIComponent(userId)}/role`, {
    method: "POST",
    body
  });
}
