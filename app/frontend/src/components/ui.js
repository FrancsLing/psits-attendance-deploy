import { clearSession, getSession } from "../utils/session.js";

/**
 * Return the entry-point login URL so index.html routes mobile vs desktop.
 */
function getLoginPageUrl() {
  return "../../index.html?page=login";
}

/**
 * Require a signed-in user (optionally matching allowedRoles); redirects otherwise.
 */
export function requireAuth(allowedRoles = []) {
  const session = getSession();
  if (!session?.token || !session?.user) {
    clearSession();
    window.location.href = getLoginPageUrl();
    return null;
  }

  if (allowedRoles.length > 0) {
    const allowed = allowedRoles.map((role) => role.toLowerCase());
    const normalizedRole = String(session.user.role || "").toLowerCase();
    if (!allowed.includes(normalizedRole)) {
      const isMobileView = Boolean(window.matchMedia?.("(max-width: 767px)").matches);
      window.location.href = normalizedRole === "admin"
        ? (isMobileView ? "./mobile/admin_home_mobile.html" : "./desktop/admin_dashboard.html")
        : getLoginPageUrl();
      return null;
    }
  }

  return session.user;
}

/**
 * Clear stored session and redirect to entry-point login.
 */
export function logoutUser() {
  clearSession();
  window.location.href = getLoginPageUrl();
}

/**
 * Set feedback message classes and text on a status container.
 */
export function setStatusMessage(element, text, type = "") {
  if (!element) return;
  element.textContent = text;
  element.classList.remove("error", "success");
  if (type) {
    element.classList.add(type);
  }
}

/**
 * Bind accessible show/hide password toggle buttons within a root element.
 */
export function bindPasswordToggles(root = document) {
  for (const toggleButton of root.querySelectorAll(".toggle-password[data-target]")) {
    toggleButton.addEventListener("click", () => {
      const targetId = toggleButton.dataset.target;
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;

      const nextVisible = input.type !== "text";
      input.type = nextVisible ? "text" : "password";
      toggleButton.setAttribute("aria-pressed", String(nextVisible));
      const fieldLabel = targetId.toLowerCase().includes("confirm") ? "confirm password" : "password";
      toggleButton.setAttribute("aria-label", nextVisible ? `Hide ${fieldLabel}` : `Show ${fieldLabel}`);
    });
  }
}

/**
 * No-op toast fallback; pages may handle custom toast banners.
 */
export function showToast() {}
