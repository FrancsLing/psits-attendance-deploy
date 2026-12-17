import { renderDigitBoxes } from "../../components/codeDisplay.js";
import { deleteSession, listSessions, updateSession } from "../../services/sessionService.js";
import { listUsers } from "../../services/userService.js";
import { formatPrettyDate, formatTime12 } from "../../utils/formatters.js";
import {
  byId,
  getPreferredFeaturedSession,
  initAdminShell,
  runOnReady,
  setInlineMessage,
  showGlobalAlert,
  syncFooterTimestamp,
  syncSidebarOfficersDot,
  updateCodeCountdownDisplay
} from "./admin-shared.js";

const DEFAULT_AUDIENCE = "All BSIT Students";
const COMMON_BSIT_SECTIONS = [
  "BSIT-1A",
  "BSIT-1B",
  "BSIT-2A",
  "BSIT-2B",
  "BSIT-2E",
  "BSIT-3A",
  "BSIT-3B",
  "BSIT-4A",
  "BSIT-4B"
];

const state = {
  sessions: [],
  users: [],
  featuredSessionId: "",
  refreshInFlight: false,
  countdownTimerId: null
};

function normalizeSessionStatus(status) {
  const raw = String(status || "open").trim().toLowerCase();
  if (raw === "cancelled" || raw === "canceled") return "cancelled";
  if (raw === "closed" || raw === "ended") return "closed";
  if (raw === "open" || raw === "ongoing" || raw === "active") return "open";
  return raw;
}

function getStatusBadgeMeta(status) {
  const normalized = normalizeSessionStatus(status);
  if (normalized === "open") {
    return { label: "OPEN", badgeClass: "badge-success", heroClass: "", heroLabel: "Event Open" };
  }
  if (normalized === "cancelled") {
    return { label: "CANCELLED", badgeClass: "badge-danger", heroClass: "is-cancelled", heroLabel: "Event Cancelled" };
  }
  if (normalized === "closed") {
    return { label: "CLOSED", badgeClass: "badge-neutral", heroClass: "is-ended", heroLabel: "Event Closed" };
  }
  return {
    label: normalized.toUpperCase() || "SCHEDULED",
    badgeClass: "badge-blue",
    heroClass: "is-scheduled",
    heroLabel: "Event Scheduled"
  };
}

function populateEditAudienceDatalist() {
  const datalist = byId("editAudienceOptions");
  if (!datalist) return;

  const sectionSet = new Set(COMMON_BSIT_SECTIONS);
  for (const user of state.users) {
    const cleaned = String(user.section || "")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "-");
    if (cleaned) sectionSet.add(cleaned);
  }
  for (const sess of state.sessions) {
    const aud = String(sess.audience || "").trim();
    if (aud && aud !== DEFAULT_AUDIENCE) sectionSet.add(aud);
  }

  datalist.replaceChildren();
  const allOpt = document.createElement("option");
  allOpt.value = DEFAULT_AUDIENCE;
  datalist.appendChild(allOpt);

  for (const sec of Array.from(sectionSet).sort((a, b) => a.localeCompare(b))) {
    const opt = document.createElement("option");
    opt.value = sec;
    datalist.appendChild(opt);
  }
}

function getFeaturedSession() {
  return (
    state.sessions.find((item) => item.id === state.featuredSessionId) ||
    getPreferredFeaturedSession(state.sessions)
  );
}

function renderOverview() {
  const datePill = byId("overviewDatePill");
  if (datePill) {
    datePill.textContent = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  const featured = getFeaturedSession();
  if (featured) {
    state.featuredSessionId = featured.id;
  }

  const studentAccountsCount = state.users.filter((u) => u.id !== "admin-1").length;
  byId("statRegisteredCount").textContent = String(studentAccountsCount);

  const heroTitle = byId("heroEventTitle");
  const heroMeta = byId("heroEventMeta");
  const heroStatusPill = byId("heroEventStatusPill");
  const heroStatusText = byId("heroEventStatusText");
  const heroBtn = byId("heroViewEventBtn");

  if (!featured) {
    heroTitle.textContent = "No campus events scheduled";
    heroMeta.textContent = "Create an event so students can check in and generate rotating sign-out codes.";
    heroStatusPill.className = "hero-status-pill is-ended";
    heroStatusText.textContent = "No active event";
    heroBtn.textContent = "Add event \u2192";
    byId("statTimedInLabel").textContent = "Timed in \u2022 Campus";
    byId("statTimedInCount").textContent = "0";
    byId("statTimedOutCount").textContent = "0";
    byId("overviewStillOnCampusPill").textContent = "0 students still on campus";
    renderDigitBoxes(byId("overviewCodeDigits"), "----");
    byId("overviewCodeCaption").textContent = "NO ACTIVE SESSION";
    byId("overviewCodeCountdown").textContent = "Create an event to activate sign-out codes";
    byId("overviewCodeProgress").style.width = "0%";
    renderManageSessionsList();
    return;
  }

  const counts = featured.counts || { total: 0, checkedIn: 0, timedOut: 0 };
  const statusMeta = getStatusBadgeMeta(featured.status);
  const isOngoing = normalizeSessionStatus(featured.status) === "open";
  const audienceLabel = featured.audience || DEFAULT_AUDIENCE;

  heroTitle.textContent = featured.title;
  heroMeta.textContent = `${formatPrettyDate(featured.date)} \u2022 ${formatTime12(featured.startTime)} \u2013 ${formatTime12(featured.endTime)} \u2022 ${featured.locationName} \u2022 ${audienceLabel}`;
  heroStatusPill.className = `hero-status-pill ${statusMeta.heroClass}`.trim();
  heroStatusText.textContent = statusMeta.heroLabel;
  heroBtn.textContent = "View event \u2192";

  byId("statTimedInLabel").textContent = `Timed in \u2022 ${featured.locationName}`;
  byId("statTimedInCount").textContent = String(counts.total || 0);
  byId("statTimedOutCount").textContent = String(counts.timedOut || 0);
  const onCampus = counts.checkedIn ?? Math.max(0, (counts.total || 0) - (counts.timedOut || 0));
  byId("overviewStillOnCampusPill").textContent = `${onCampus} student${onCampus === 1 ? "" : "s"} still on campus`;

  byId("overviewCodeCaption").textContent = `CURRENT SIGN-OUT CODE \u2022 ${featured.title.toUpperCase()}`;
  renderDigitBoxes(byId("overviewCodeDigits"), featured.timeoutCode?.code || "----");
  const pill = byId("overviewCodeStatusPill");
  pill.className = `status-pill ${isOngoing ? "is-live" : "status-pill-muted"}`;
  pill.querySelector("span:last-child").textContent = isOngoing ? "Code active" : "Standby";

  updateCodeCountdownDisplay(featured, byId("overviewCodeCountdown"), byId("overviewCodeProgress"));
  renderManageSessionsList();
}

async function handleDeleteSession(sessionItem, triggerBtn) {
  const confirmed = window.confirm(
    `Delete "${sessionItem.title || "this session"}"? This also removes its attendance records.`
  );
  if (!confirmed) return;

  triggerBtn.disabled = true;
  triggerBtn.textContent = "Deleting...";
  try {
    await deleteSession(sessionItem.id);
    if (state.featuredSessionId === sessionItem.id) {
      state.featuredSessionId = "";
    }
    showGlobalAlert(`Session "${sessionItem.title || "Untitled"}" deleted.`, "success");
    await loadOverviewData({ preserveAlert: true });
  } catch (error) {
    showGlobalAlert(error.message || "Failed to delete session.", "error");
    triggerBtn.disabled = false;
    triggerBtn.textContent = "Delete";
  }
}

async function handleQuickStatusChange(sessionItem, nextStatus, triggerBtn) {
  const actionLabel = nextStatus === "cancelled" ? "cancel" : "close";
  const confirmed = window.confirm(
    `Are you sure you want to ${actionLabel} "${sessionItem.title || "this session"}"?`
  );
  if (!confirmed) return;

  const originalText = triggerBtn.textContent;
  triggerBtn.disabled = true;
  triggerBtn.textContent = nextStatus === "cancelled" ? "Cancelling..." : "Closing...";
  try {
    await updateSession(sessionItem.id, { status: nextStatus });
    showGlobalAlert(
      `Session "${sessionItem.title || "Untitled"}" marked as ${nextStatus.toUpperCase()}.`,
      "success"
    );
    await loadOverviewData({ preserveAlert: true });
  } catch (error) {
    showGlobalAlert(error.message || `Failed to ${actionLabel} session.`, "error");
    triggerBtn.disabled = false;
    triggerBtn.textContent = originalText;
  }
}

function openEditSessionModal(sessionItem) {
  const modal = byId("editSessionModal");
  if (!modal || !sessionItem) return;

  populateEditAudienceDatalist();

  byId("editSessionIdInput").value = sessionItem.id || "";
  byId("editSessionTitleInput").value = sessionItem.title || "";
  byId("editSessionAudienceInput").value = sessionItem.audience || DEFAULT_AUDIENCE;
  const normalizedStatus = normalizeSessionStatus(sessionItem.status);
  byId("editSessionStatusSelect").value =
    normalizedStatus === "closed" || normalizedStatus === "cancelled" ? normalizedStatus : "open";
  byId("editSessionDateInput").value = sessionItem.date || "";
  byId("editSessionStartInput").value = sessionItem.startTime || "";
  byId("editSessionLateInput").value = sessionItem.lateTime || "";
  byId("editSessionEndInput").value = sessionItem.endTime || "";
  byId("editSessionLocationInput").value = sessionItem.locationName || "";
  byId("editSessionLatInput").value =
    sessionItem.latitude !== undefined && sessionItem.latitude !== null ? String(sessionItem.latitude) : "";
  byId("editSessionLngInput").value =
    sessionItem.longitude !== undefined && sessionItem.longitude !== null ? String(sessionItem.longitude) : "";
  byId("editSessionRadiusInput").value = String(sessionItem.radius || 30);

  setInlineMessage(byId("editSessionFeedback"), "");
  modal.classList.remove("hidden");
  byId("editSessionTitleInput")?.focus();
}

function closeEditSessionModal() {
  const modal = byId("editSessionModal");
  if (!modal) return;
  modal.classList.add("hidden");
  setInlineMessage(byId("editSessionFeedback"), "");
}

async function handleSaveEditSession(event) {
  event.preventDefault();
  const feedbackEl = byId("editSessionFeedback");
  const saveBtn = byId("btnSaveEditSession");

  const sessionId = byId("editSessionIdInput").value.trim();
  const title = byId("editSessionTitleInput").value.trim();
  const audience = byId("editSessionAudienceInput").value.trim() || DEFAULT_AUDIENCE;
  const status = byId("editSessionStatusSelect").value;
  const date = byId("editSessionDateInput").value;
  const startTime = byId("editSessionStartInput").value;
  const lateTime = byId("editSessionLateInput").value;
  const endTime = byId("editSessionEndInput").value;
  const locationName = byId("editSessionLocationInput").value.trim();
  const latitude = Number(byId("editSessionLatInput").value);
  const longitude = Number(byId("editSessionLngInput").value);
  const radius = Number(byId("editSessionRadiusInput").value);

  if (!title) {
    setInlineMessage(feedbackEl, "Event title is required.", "error");
    return;
  }
  if (!date || !startTime || !lateTime || !endTime) {
    setInlineMessage(feedbackEl, "Date, start time, late threshold, and end time are required.", "error");
    return;
  }
  if (startTime >= endTime) {
    setInlineMessage(feedbackEl, "End time must be later than start time.", "error");
    return;
  }
  if (lateTime < startTime || lateTime > endTime) {
    setInlineMessage(feedbackEl, "Late threshold must fall between start time and end time.", "error");
    return;
  }
  if (!locationName) {
    setInlineMessage(feedbackEl, "Venue / location name is required.", "error");
    return;
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    setInlineMessage(feedbackEl, "Valid latitude and longitude coordinates are required.", "error");
    return;
  }
  if (!Number.isFinite(radius) || radius < 15) {
    setInlineMessage(feedbackEl, "Radius must be at least 15 meters.", "error");
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";
  setInlineMessage(feedbackEl, "");

  try {
    await updateSession(sessionId, {
      title,
      audience,
      date,
      startTime,
      lateTime,
      endTime,
      locationName,
      latitude,
      longitude,
      radius,
      status
    });
    closeEditSessionModal();
    showGlobalAlert(`Session "${title}" updated.`, "success");
    await loadOverviewData({ preserveAlert: true });
  } catch (error) {
    setInlineMessage(feedbackEl, error.message || "Failed to update session.", "error");
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "Save changes";
  }
}

function renderManageSessionsList() {
  const listEl = byId("desktopSessionsList");
  if (!listEl) return;

  listEl.replaceChildren();
  if (!state.sessions.length) {
    const empty = document.createElement("p");
    empty.className = "muted-sub";
    empty.textContent = "No campus events created yet.";
    listEl.appendChild(empty);
    return;
  }

  for (const item of state.sessions) {
    const row = document.createElement("div");
    row.className = "session-manage-row";

    const info = document.createElement("div");
    info.className = "session-manage-info";

    const topline = document.createElement("div");
    topline.className = "session-manage-topline";

    const titleEl = document.createElement("strong");
    titleEl.textContent = item.title || "Untitled Event";

    const statusNormalized = normalizeSessionStatus(item.status);
    const statusMeta = getStatusBadgeMeta(item.status);
    const statusBadge = document.createElement("span");
    statusBadge.className = `badge-pill ${statusMeta.badgeClass}`;
    statusBadge.textContent = statusMeta.label;

    const audienceBadge = document.createElement("span");
    audienceBadge.className = "badge-pill badge-audience";
    audienceBadge.textContent = item.audience || DEFAULT_AUDIENCE;

    topline.append(titleEl, statusBadge, audienceBadge);

    const loggedCount = Number(item.counts?.total) || 0;
    const metaEl = document.createElement("p");
    metaEl.className = "session-manage-meta";
    metaEl.textContent = `${formatPrettyDate(item.date)} \u2022 ${formatTime12(item.startTime)} \u2013 ${formatTime12(item.endTime)} \u2022 ${item.locationName || "Campus"} \u2022 ${loggedCount} logged`;

    info.append(topline, metaEl);

    const actions = document.createElement("div");
    actions.className = "session-manage-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn-link-sm";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openEditSessionModal(item));

    const logsLink = document.createElement("a");
    logsLink.className = "btn-link-sm";
    logsLink.href = `./admin_attendance_logs.html?sessionId=${encodeURIComponent(item.id)}`;
    logsLink.textContent = "View logs";

    const codeLink = document.createElement("a");
    codeLink.className = "btn-link-sm";
    codeLink.href = `./admin_signout_code.html?sessionId=${encodeURIComponent(item.id)}`;
    codeLink.textContent = "Code";

    actions.append(editBtn, logsLink, codeLink);

    if (statusNormalized === "open") {
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "btn-outline-sm";
      closeBtn.textContent = "Close Session";
      closeBtn.addEventListener("click", () => handleQuickStatusChange(item, "closed", closeBtn));
      actions.appendChild(closeBtn);
    }

    if (statusNormalized !== "cancelled") {
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "btn-warning-sm";
      cancelBtn.textContent = "Cancel Session";
      cancelBtn.addEventListener("click", () => handleQuickStatusChange(item, "cancelled", cancelBtn));
      actions.appendChild(cancelBtn);
    }

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-danger-sm";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => handleDeleteSession(item, deleteBtn));

    actions.appendChild(deleteBtn);
    row.append(info, actions);
    listEl.appendChild(row);
  }
}

async function refreshSessionsOnly() {
  if (state.refreshInFlight) return;
  state.refreshInFlight = true;
  try {
    const data = await listSessions();
    state.sessions = data.sessions || [];
    renderOverview();
    syncFooterTimestamp();
  } catch (error) {
    showGlobalAlert(error.message || "Could not refresh sessions from backend.", "error");
  } finally {
    state.refreshInFlight = false;
  }
}

async function loadOverviewData({ preserveAlert = false } = {}) {
  if (!preserveAlert) {
    showGlobalAlert("");
  }
  try {
    const [sessionsRes, usersRes] = await Promise.all([listSessions(), listUsers()]);
    state.sessions = sessionsRes.sessions || [];
    state.users = usersRes.users || [];

    syncSidebarOfficersDot(state.users);
    if (!state.featuredSessionId || !state.sessions.some((s) => s.id === state.featuredSessionId)) {
      state.featuredSessionId = getPreferredFeaturedSession(state.sessions)?.id || "";
    }

    renderOverview();
    syncFooterTimestamp();
  } catch (error) {
    showGlobalAlert(
      error.message || "Unable to connect to PSITS backend server on port 3000.",
      "error"
    );
  }
}

function handleQueryNotices() {
  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get("sessionId");
  if (requestedId) {
    state.featuredSessionId = requestedId;
  }

  const published = params.get("published") === "1";
  const publishedTitle = params.get("title");
  if (published) {
    const label = publishedTitle ? `"${publishedTitle}"` : "New event";
    showGlobalAlert(`Event ${label} published with an active 4-digit sign-out code.`, "success");
    const cleanUrl = requestedId
      ? `${window.location.pathname}?sessionId=${encodeURIComponent(requestedId)}`
      : window.location.pathname;
    window.history.replaceState({}, "", cleanUrl);
    return true;
  }
  return false;
}

function initOverviewPage() {
  const session = initAdminShell();
  if (!session) return;

  const hasBanner = handleQueryNotices();

  byId("overviewRefreshBtn")?.addEventListener("click", () => loadOverviewData());
  byId("btnCloseEditSessionModal")?.addEventListener("click", closeEditSessionModal);
  byId("btnCancelEditSessionModal")?.addEventListener("click", closeEditSessionModal);
  byId("editSessionForm")?.addEventListener("submit", handleSaveEditSession);
  byId("editSessionModal")?.addEventListener("click", (event) => {
    if (event.target === byId("editSessionModal")) {
      closeEditSessionModal();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !byId("editSessionModal")?.classList.contains("hidden")) {
      closeEditSessionModal();
    }
  });
  byId("heroViewEventBtn")?.addEventListener("click", () => {
    const featured = getFeaturedSession();
    if (!featured) {
      window.location.href = "./admin_add_event.html";
      return;
    }
    window.location.href = `./admin_attendance_logs.html?sessionId=${encodeURIComponent(featured.id)}`;
  });

  loadOverviewData({ preserveAlert: hasBanner });

  if (state.countdownTimerId) {
    clearInterval(state.countdownTimerId);
  }
  state.countdownTimerId = setInterval(() => {
    const featured = getFeaturedSession();
    const expired = updateCodeCountdownDisplay(
      featured,
      byId("overviewCodeCountdown"),
      byId("overviewCodeProgress")
    );
    if (expired && !state.refreshInFlight) {
      refreshSessionsOnly();
    }
  }, 1000);
}

runOnReady(initOverviewPage);
