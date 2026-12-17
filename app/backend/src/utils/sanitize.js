/**
 * Strip the password field before returning a user to the client.
 */
export function sanitizeUser(user) {
  if (!user) return null;
  const { password, ...safeUser } = user;
  return safeUser;
}

/**
 * Strip internal codeSecret before returning a session to the client.
 */
export function stripSessionSecret(session) {
  if (!session) return null;
  const { codeSecret, ...publicSession } = session;
  return publicSession;
}