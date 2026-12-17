import { loginUser, registerStudent } from "../services/authService.js";
import { sendJson } from "../utils/httpResponse.js";
import { validateLoginInput, validateRegisterInput } from "../validators/authValidator.js";

/**
 * Handle student account registration requests.
 */
export async function register(req, res) {
  const body = req.body ?? {};
  const input = validateRegisterInput(body);
  const user = await registerStudent(input);

  return sendJson(res, 201, {
    message: "Account created.",
    user
  });
}

/**
 * Handle user login requests by email or 7-digit Student ID.
 */
export async function login(req, res) {
  const body = req.body ?? {};
  const input = validateLoginInput(body);
  const result = await loginUser(input);

  return sendJson(res, 200, {
    message: "Login successful.",
    token: result.token,
    user: result.user
  });
}
