export const STUDENT_ID_PATTERN = /^[0-9]{7}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const BSIT_SECTION_GROUPS = {
  "1st Year": ["BSIT-1A", "BSIT-1B", "BSIT-1C", "BSIT-1D", "BSIT-1E", "BSIT-1TAB"],
  "2nd Year": ["BSIT-2A", "BSIT-2B", "BSIT-2C", "BSIT-2D", "BSIT-2E", "BSIT-2F", "BSIT-2TAB"],
  "3rd Year": ["BSIT-3A", "BSIT-3B", "BSIT-3TAB"],
  "4th Year": ["BSIT-4A", "BSIT-4B", "BSIT-4TAB"]
};

export const BSIT_SECTIONS = Object.values(BSIT_SECTION_GROUPS).flat();

/**
 * Collapse surrounding and repeated whitespace in a full name.
 */
export function normalizeFullName(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

/**
 * Resolve the entry-point login URL so index.html routes mobile vs desktop.
 */
export function getLoginPageUrl(query = "") {
  return `../../index.html${query ? `${query}&page=login` : "?page=login"}`;
}

/**
 * Validate normalized full name length (2..100 characters).
 */
export function validateFullNameValue(raw) {
  const value = normalizeFullName(raw);
  if (value.length < 2) return "Enter your full name.";
  if (value.length > 100) return "Full name must be 100 characters or fewer.";
  return "";
}

/**
 * Validate 7-digit Student ID string.
 */
export function validateStudentIdValue(raw) {
  const value = String(raw || "").trim();
  if (!value) return "Enter your Student ID.";
  if (!STUDENT_ID_PATTERN.test(value)) return "Enter a 7-digit Student ID (e.g. 5250000).";
  return "";
}

/**
 * Validate BSIT year & section selection.
 */
export function validateSectionValue(raw) {
  return BSIT_SECTIONS.includes(String(raw || "").trim())
    ? ""
    : "Select your BSIT section.";
}

/**
 * Validate email address string and browser typeMismatch flag.
 */
export function validateEmailValue(raw, typeMismatch = false) {
  const value = String(raw || "").trim();
  if (!value) return "Enter your email.";
  if (!EMAIL_PATTERN.test(value) || typeMismatch) return "Enter a valid email address.";
  return "";
}

/**
 * Validate registration password length (at least 8 characters).
 */
export function validatePasswordValue(raw) {
  const value = String(raw || "");
  if (!value) return "Create a password.";
  if (value.length < 8) return "Use at least 8 characters.";
  return "";
}

/**
 * Validate password confirmation equality.
 */
export function validateConfirmPasswordValue(confirmRaw, passwordRaw) {
  const confirmValue = String(confirmRaw || "");
  if (!confirmValue) return "Confirm your password.";
  if (confirmValue !== String(passwordRaw || "")) return "Passwords do not match.";
  return "";
}
