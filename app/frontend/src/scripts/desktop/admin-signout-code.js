import { renderDigitBoxes } from "../../components/codeDisplay.js";
import { listSessions } from "../../services/sessionService.js";
import { listUsers } from "../../services/userService.js";
import { formatPrettyDate, formatTime12 } from "../../utils/formatters.js";
import {
  byId,
  getPreferredFeaturedSession,
  initAdminShell,
  populateSessionDropdown,
  runOnReady,
  showGlobalAlert,
  syncSidebarOfficersDot,
  updateCodeCountdownDisplay
} from "./admin-shared.js";

const state = {
  sessions: [],
  signoutSessionId: "",
  refreshInFlight: false,
  countdownTimerId: null
};

function getSelectedSession() {
  return (
    state.sessions.find((item) => item.id === state.signoutSessionId) ||
    getPreferredFeaturedSession(state.sessions)
  );
}

function renderSignoutCode() {
  const selectEl = byId("signoutEventSelect");
  const chosen = getSelectedSession();
  state.signoutSessionId = chosen?.id || "";
  populateSessionDropdown(selectEl, state.sessions, state.signoutSessionId);

  if (!chosen) {
    byId("signoutSelectedTitle").textContent = "No campus events available";
    byId("signoutSelectedMeta").textContent = "Add an event first to generate a rotating 4-digit sign-out code.";
    renderDigitBoxes(byId("signoutBigDigits"), "----");
    byId("signoutStatCheckedIn").textContent = "0";
    byId("signoutStatTimedOut").textContent = "0";
    byId("signoutStatOnCampus").textContent = "0";
    byId("signoutCountdownText").textContent = "Waiting for an event";
    byId("signoutProgressFill").style.width = "0%";
    return;
  }

  const counts = chosen.counts || { total: 0, checkedIn: 0, timedOut: 0 };
  const onCampus = counts.checkedIn ?? Math.max(0, (counts.total || 0) - (counts.timedOut || 0));
  const statusLower = String(chosen.status || "").toLowerCase();
  const isOngoing = statusLower === "open" || statusLower === "ongoing" || statusLower === "active";

  byId("signoutSelectedTitle").textContent = chosen.title;
  byId("signoutSelectedMeta").textContent = `${formatPrettyDate(chosen.date)} \u2022 ${formatTime12(chosen.startTime)} \u2013 ${formatTime12(chosen.endTime)} \u2022 ${chosen.locationName}`;
  renderDigitBoxes(byId("signoutBigDigits"), chosen.timeoutCode?.code || "----");
  byId("signoutStatCheckedIn").textContent = String(counts.total || 0);
  byId("signoutStatTimedOut").textContent = String(counts.timedOut || 0);
  byId("signoutStatOnCampus").textContent = String(onCampus);

  const pill = byId("signoutStatusPill");
  pill.className = `status-pill ${isOngoing ? "is-live" : "status-pill-muted"}`;
  pill.querySelector("span:last-child").textContent = isOngoing ? "Code active" : "Standby";

  updateCodeCountdownDisplay(chosen, byId("signoutCountdownText"), byId("signoutProgressFill"));
}

async function refreshSessionsOnly() {
  if (state.refreshInFlight) return;
  state.refreshInFlight = true;
  try {
    const data = await listSessions();
    state.sessions = data.sessions || [];
    renderSignoutCode();
  } catch (error) {
    showGlobalAlert(error.message || "Could not refresh sessions from backend.", "error");
  } finally {
    state.refreshInFlight = false;
  }
}

async function loadPageData() {
  showGlobalAlert("");
  try {
    const [sessionsRes, usersRes] = await Promise.all([listSessions(), listUsers()]);
    state.sessions = sessionsRes.sessions || [];
    syncSidebarOfficersDot(usersRes.users || []);
    renderSignoutCode();
  } catch (error) {
    showGlobalAlert(
      error.message || "Unable to connect to PSITS backend server on port 3000.",
      "error"
    );
  }
}

function initSignoutCodePage() {
  const session = initAdminShell();
  if (!session) return;

  const requestedId = new URLSearchParams(window.location.search).get("sessionId");
  if (requestedId) {
    state.signoutSessionId = requestedId;
  }

  byId("signoutEventSelect")?.addEventListener("change", (event) => {
    state.signoutSessionId = event.target.value;
    renderSignoutCode();
  });

  byId("signoutRefreshBtn")?.addEventListener("click", refreshSessionsOnly);

  loadPageData();

  if (state.countdownTimerId) {
    clearInterval(state.countdownTimerId);
  }
  state.countdownTimerId = setInterval(() => {
    const chosen = getSelectedSession();
    const expired = updateCodeCountdownDisplay(
      chosen,
      byId("signoutCountdownText"),
      byId("signoutProgressFill")
    );
    if (expired && !state.refreshInFlight) {
      refreshSessionsOnly();
    }
  }, 1000);
}

runOnReady(initSignoutCodePage);
