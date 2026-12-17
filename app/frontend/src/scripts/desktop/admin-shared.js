import { formatCountdownMMSS, formatPrettyDate } from "../../utils/formatters.js";
import { clearSession, getSession } from "../../utils/session.js";

export const CODE_WINDOW_SECONDS = 300;

export function byId(id) {
  return document.getElementById(id);
}

/**
 * Clear stored session and return to the entry-point login router.
 */
export function redirectToLogin() {
  clearSession();
  window.location.href = "../../../index.html?page=login";
}

/**
 * Verify admin session, populate sidebar profile, and wire Sign Out.
 */
export function initAdminShell() {
  const session = getSession();
  if (!session?.user || String(session.user.role || "").toLowerCase() !== "admin") {
    redirectToLogin();
    return null;
  }

  const nameEl = byId("sidebarOfficerName");
  const roleEl = byId("sidebarOfficerRole");
  if (nameEl) nameEl.textContent = session.user.fullName || "PSITS Officer";
  if (roleEl) roleEl.textContent = session.user.position || "PSITS Officer";

  byId("desktopSignOutBtn")?.addEventListener("click", redirectToLogin);
  return session;
}

/**
 * Execute callback immediately if DOM is ready, or on DOMContentLoaded.
 */
export function runOnReady(fn) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", fn);
  } else {
    fn();
  }
}

export function showGlobalAlert(message, type = "") {
  const banner = byId("globalAlertBanner");
  if (!banner) return;
  if (!message) {
    banner.textContent = "";
    banner.className = "global-alert hidden";
    return;
  }
  banner.textContent = message;
  banner.className = `global-alert${type ? ` ${type}` : ""}`;
}

export function setInlineMessage(element, message, type = "") {
  if (!element) return;
  if (!message) {
    element.textContent = "";
    element.className = "inline-feedback hidden";
    return;
  }
  element.textContent = message;
  element.className = `inline-feedback${type ? ` ${type}` : ""}`;
}

/**
 * Prioritize ongoing/open/active events, then scheduled/upcoming, then newest.
 */
export function getPreferredFeaturedSession(sessions) {
  if (!Array.isArray(sessions) || !sessions.length) return null;
  const ongoing = sessions.find((item) => {
    const status = String(item.status || "").toLowerCase();
    return status === "open" || status === "ongoing" || status === "active";
  });
  if (ongoing) return ongoing;

  const scheduled = sessions.find((item) => {
    const status = String(item.status || "").toLowerCase();
    return status === "scheduled" || status === "upcoming";
  });
  return scheduled || sessions[0];
}

/**
 * Populate a <select> dropdown with session options safely.
 */
export function populateSessionDropdown(selectEl, sessions, selectedId) {
  if (!selectEl) return;
  selectEl.replaceChildren();

  if (!Array.isArray(sessions) || !sessions.length) {
    const emptyOpt = document.createElement("option");
    emptyOpt.value = "";
    emptyOpt.textContent = "No events created yet";
    selectEl.appendChild(emptyOpt);
    return;
  }

  for (const item of sessions) {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = `${item.title} (${formatPrettyDate(item.date)})`;
    if (item.id === selectedId) {
      opt.selected = true;
    }
    selectEl.appendChild(opt);
  }
}

/**
 * Toggle the subtle indicator dot beside "Add officers" when additional officers exist.
 */
export function syncSidebarOfficersDot(users) {
  const dot = byId("sidebarOfficersDot");
  if (!dot || !Array.isArray(users)) return;
  const officers = users.filter((u) => String(u.role || "").toLowerCase() === "admin");
  dot.classList.toggle("hidden", officers.length <= 1);
}

/**
 * Update countdown label and progress bar; returns true if the timer hit zero.
 */
export function updateCodeCountdownDisplay(sessionObj, textEl, fillEl) {
  if (!sessionObj?.timeoutCode?.expiresAt || !textEl || !fillEl) return false;
  const expiresMs = new Date(sessionObj.timeoutCode.expiresAt).getTime();
  if (Number.isNaN(expiresMs)) return false;

  const remainingSec = Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));
  textEl.textContent = `Next code in ${formatCountdownMMSS(remainingSec)}`;
  const pct = Math.max(0, Math.min(100, (remainingSec / CODE_WINDOW_SECONDS) * 100));
  fillEl.style.width = `${pct.toFixed(1)}%`;
  return remainingSec <= 0;
}

export function syncFooterTimestamp() {
  const footerSync = byId("footerSyncStatus");
  if (!footerSync) return;
  const timeText = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  footerSync.textContent = `Attendance records synced at ${timeText}`;
}
