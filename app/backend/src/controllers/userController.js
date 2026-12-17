import {
  changeUserRole,
  createAdminAccount,
  listAllUsers
} from "../services/userService.js";
import { sendJson } from "../utils/httpResponse.js";
import {
  validateCreateAdminInput,
  validateEncodedId,
  validateUpdateUserRoleInput
} from "../validators/userValidator.js";

/**
 * List all registered users without passwords.
 */
export async function getUsers(_req, res) {
  const users = await listAllUsers();
  return sendJson(res, 200, { users });
}

/**
 * Create a new admin account (admin-only).
 */
export async function createAdmin(req, res) {
  const body = req.body ?? {};
  const input = validateCreateAdminInput(body);
  const user = await createAdminAccount(input);

  return sendJson(res, 201, {
    message: "Admin account created.",
    user
  });
}

/**
 * Promote a student to admin/officer or demote an admin back to student.
 */
export async function updateUserRole(req, res) {
  const targetUserId = validateEncodedId(req.params.id, "user ID");
  const actingAdmin = req.user;
  const body = req.body ?? {};
  const { role, position } = validateUpdateUserRoleInput(body);
  const result = await changeUserRole({ actingAdmin, targetUserId, role, position });

  return sendJson(res, 200, result);
}
