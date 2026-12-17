export const SESSION_KEY = "psits.session";

/**
 * Read the persisted authentication session from localStorage.
 */
export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

/**
 * Persist the signed-in session payload to localStorage.
 */
export function setSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

/**
 * Remove the stored authentication session from localStorage.
 */
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

/**
 * Return the signed-in admin/officer user if active, otherwise null.
 */
export function getActingAdmin() {
  const user = getSession()?.user;
  if (!user || String(user.role || "").toLowerCase() !== "admin") {
    return null;
  }
  return user;
}
