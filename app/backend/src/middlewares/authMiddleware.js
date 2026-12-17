import { getUserById } from "../services/userService.js";
import { createHttpError } from "../utils/httpError.js";

/**
 * Resolve the signed-in user from the X-User-Id request header.
 */
export async function requireRequestUser(req) {
  const userId = req.headers["x-user-id"];
  const user = await getUserById(userId);
  if (!user) {
    throw createHttpError(401, "Sign in to continue.");
  }
  return user;
}

/**
 * Require a signed-in admin user from X-User-Id.
 */
export async function requireAdminUser(req) {
  const user = await requireRequestUser(req);
  if (String(user.role || "").toLowerCase() !== "admin") {
    throw createHttpError(403, "Admin access is required.");
  }
  return user;
}

/**
 * Express middleware requiring a valid signed-in user on req.user.
 */
export async function requireAuth(req, _res, next) {
  try {
    req.user = await requireRequestUser(req);
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Express middleware requiring a signed-in admin user on req.user.
 */
export async function requireAdmin(req, _res, next) {
  try {
    req.user = await requireAdminUser(req);
    return next();
  } catch (err) {
    return next(err);
  }
}
