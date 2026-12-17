import { renderFixedCodeDigits } from "../../components/codeDisplay.js";
import { deleteSession, getSessionById, listSessions, updateSession } from "../../services/sessionService.js";
import {
  formatCountdownMMSS,
  formatDateLabel,
  formatTimeLabel
} from "../../utils/formatters.js";
import { BSIT_SECTION_GROUPS } from "../../utils/registration.js";

const sessionStatusPill = document.getElementById("sessionStatusPill");
const sessionStatusText = document.getElementById("sessionStatusText");
const sessionTitle = document.getElementById("sessionTitle");
const sessionMeta = document.getElementById("sessionMeta");
const publishedBanner = document.getElementById("publishedBanner");
const codeDigits = [
  document.getElementById("codeDigit0"),
  document.getElementById("codeDigit1"),
  document.getElementById("codeDigit2"),
  document.getElementById("codeDigit3")
];
const codeCountdown = document.getElementById("codeCountdown");
const refreshCodeBtn = document.getElementById("refreshCodeBtn");
const detailAudience = document.getElementById("detailAudience");
const detailTime = document.getElementById("detailTime");
const detailLate = document.getElementById("detailLate");
const detailLocation = document.getElementById("detailLocation");
const detailCoordinates = document.getElementById("detailCoordinates");
const statTotal = document.getElementById("statTotal");
const statPresent = document.getElementById("statPresent");
const statLate = document.getElementById("statLate");
const statTimedOut = document.getElementById("statTimedOut");
const openSessionStatus = document.getElementById("openSessionStatus");
const viewLogLink = document.getElementById("viewLogLink");
const openEditModalBtn = document.getElementById("openEditModalBtn");
const quickStatusRow = document.getElementById("quickStatusRow");
const toggleCloseSessionBtn = document.getElementById("toggleCloseSessionBtn");
const cancelSessionBtn = document.getElementById("cancelSessionBtn");
const deleteSessionBtn = document.getElementById("deleteSessionBtn");

const editSessionBackdrop = document.getElementById("editSessionBackdrop");
const closeEditModalBtn = document.getElementById("closeEditModalBtn");
const cancelEditModalBtn = document.getElementById("cancelEditModalBtn");
const editSessionForm = document.getElementById("editSessionForm");
const editTitle = document.getElementById("editTitle");
const editAudience = document.getElementById("editAudience");
const editDate = document.getElementById("editDate");
const editStatus = document.getElementById("editStatus");
const editStartTime = document.getElementById("editStartTime");
const editLateTime = document.getElementById("editLateTime");
const editEndTime = document.getElementById("editEndTime");
const editLocationName = document.getElementById("editLocationName");
const editRadius = document.getElementById("editRadius");
const editSessionError = document.getElementById("editSessionError");
const saveEditSessionBtn = document.getElementById("saveEditSessionBtn");

let activeSessionId = "";
let activeSessionData = null;
let expiresAtMs = 0;
let countdownTimer = null;
let isRefreshing = false;

function getNormalizedStatus(status) {
  const lower = String(status || "open").trim().toLowerCase();
  if (lower === "closed" || lower === "cancelled" || lower === "open") {
    return lower;
  }
  return "open";
}

function setStatusNotice(text, isSuccess = false) {
  if (!openSessionStatus) return;
  openSessionStatus.textContent = text;
  openSessionStatus.classList.toggle("success", Boolean(isSuccess));
}

function populateAudienceSelect(selectEl, currentValue = "All BSIT Students") {
  if (!selectEl) return;
  selectEl.replaceChildren();

  const allOpt = document.createElement("option");
  allOpt.value = "All BSIT Students";
  allOpt.textContent = "All BSIT Students";
  selectEl.appendChild(allOpt);

  for (const [groupLabel, sections] of Object.entries(BSIT_SECTION_GROUPS)) {
    const group = document.createElement("optgroup");
    group.label = groupLabel;
    for (const section of sections) {
      const opt = document.createElement("option");
      opt.value = section;
      opt.textContent = section;
      group.appendChild(opt);
    }
    selectEl.appendChild(group);
  }

  const normalized = String(currentValue || "").trim() || "All BSIT Students";
  const hasOpt = Array.from(selectEl.options).some((opt) => opt.value === normalized);
  if (!hasOpt) {
    const customOpt = document.createElement("option");
    customOpt.value = normalized;
    customOpt.textContent = normalized;
    selectEl.appendChild(customOpt);
  }
  selectEl.value = normalized;
}

function stopCountdown() {
  if (countdownTimer) {
    window.clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function startCountdown(expiresAtIso) {
  stopCountdown();
  const parsed = Date.parse(expiresAtIso || "");
  if (!Number.isFinite(parsed)) {
    codeCountdown.textContent = "--:--";
    return;
  }

  expiresAtMs = parsed;

  const tick = () => {
    const remainingSeconds = Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
    codeCountdown.textContent = formatCountdownMMSS(remainingSeconds);
    if (remainingSeconds <= 0 && !isRefreshing && activeSessionId) {
      loadSession(activeSessionId);
    }
  };

  tick();
  countdownTimer = window.setInterval(tick, 1000);
}

function renderSession(session) {
  activeSessionId = session.id;
  activeSessionData = session;

  const status = getNormalizedStatus(session.status);
  sessionStatusPill.classList.remove("upcoming", "closed", "cancelled");
  if (status === "closed") {
    sessionStatusPill.classList.add("closed");
    sessionStatusText.textContent = "SESSION CLOSED";
  } else if (status === "cancelled") {
    sessionStatusPill.classList.add("cancelled");
    sessionStatusText.textContent = "SESSION CANCELLED";
  } else {
    sessionStatusText.textContent = "SESSION OPEN";
  }

  const audience = String(session.audience || "").trim() || "All BSIT Students";
  sessionTitle.textContent = session.title || "Untitled session";
  sessionMeta.textContent = `${audience} \u00b7 ${formatDateLabel(session.date)}`;
  if (detailAudience) {
    detailAudience.textContent = audience;
  }

  const startLabel = formatTimeLabel(session.startTime);
  const endLabel = formatTimeLabel(session.endTime);
  const lateLabel = formatTimeLabel(session.lateTime);

  detailTime.textContent = startLabel && endLabel ? `${startLabel} \u2013 ${endLabel}` : "-";
  detailLate.textContent = lateLabel ? `After ${lateLabel}` : "-";
  detailLocation.textContent = session.locationName
    ? `${session.locationName} (${session.radius || 30}m)`
    : "-";

  const lat = Number(session.latitude);
  const lng = Number(session.longitude);
  detailCoordinates.textContent = Number.isFinite(lat) && Number.isFinite(lng)
    ? `${lat.toFixed(6)}, ${lng.toFixed(6)}`
    : "-";

  const counts = session.counts || {};
  statTotal.textContent = String(Number(counts.total) || 0);
  statPresent.textContent = String(Number(counts.present) || 0);
  statLate.textContent = String(Number(counts.late) || 0);
  statTimedOut.textContent = String(Number(counts.timedOut) || 0);

  renderFixedCodeDigits(codeDigits, session.timeoutCode?.code);
  startCountdown(session.timeoutCode?.expiresAt);

  viewLogLink.href = `./attendance_log_mobile.html?sessionId=${encodeURIComponent(session.id)}`;

  if (openEditModalBtn) {
    openEditModalBtn.hidden = false;
  }
  if (quickStatusRow) {
    quickStatusRow.hidden = false;
  }
  if (toggleCloseSessionBtn) {
    toggleCloseSessionBtn.textContent = status === "open" ? "Close Session" : "Reopen Session";
    toggleCloseSessionBtn.dataset.targetStatus = status === "open" ? "closed" : "open";
    toggleCloseSessionBtn.disabled = false;
  }
  if (cancelSessionBtn) {
    cancelSessionBtn.hidden = status === "cancelled";
    cancelSessionBtn.disabled = false;
  }
  if (deleteSessionBtn) {
    deleteSessionBtn.hidden = false;
  }
}

function openEditModal() {
  if (!activeSessionData || !editSessionBackdrop) return;
  editTitle.value = activeSessionData.title || "";
  populateAudienceSelect(editAudience, activeSessionData.audience || "All BSIT Students");
  editDate.value = activeSessionData.date || "";
  editStatus.value = getNormalizedStatus(activeSessionData.status);
  editStartTime.value = activeSessionData.startTime || "";
  editLateTime.value = activeSessionData.lateTime || "";
  editEndTime.value = activeSessionData.endTime || "";
  editLocationName.value = activeSessionData.locationName || "";
  editRadius.value = String(Number(activeSessionData.radius) || 30);
  editSessionError.textContent = "";
  editSessionBackdrop.hidden = false;
  editTitle.focus();
}

function closeEditModal() {
  if (!editSessionBackdrop) return;
  editSessionBackdrop.hidden = true;
  editSessionError.textContent = "";
}

async function loadSession(sessionId) {
  if (isRefreshing) return;
  isRefreshing = true;
  setStatusNotice("");

  try {
    const data = await getSessionById(sessionId);
    if (!data?.session) {
      throw new Error("Session not found.");
    }
    renderSession(data.session);
  } catch (error) {
    stopCountdown();
    renderFixedCodeDigits(codeDigits, "");
    codeCountdown.textContent = "--:--";
    setStatusNotice(
      error?.name === "TypeError"
        ? "Cannot reach the mock database server. Make sure 'node src/server.js' is running in app/backend."
        : (error?.message || "Could not load session.")
    );
  } finally {
    isRefreshing = false;
  }
}

async function handleStatusUpdate(nextStatus, triggerBtn) {
  if (!activeSessionId || !activeSessionData) return;
  const verb = nextStatus === "cancelled" ? "Cancel" : nextStatus === "closed" ? "Close" : "Reopen";
  const confirmed = window.confirm(`${verb} "${activeSessionData.title || "this session"}"?`);
  if (!confirmed) return;

  triggerBtn.disabled = true;
  const originalLabel = triggerBtn.textContent;
  triggerBtn.textContent = "Updating...";
  setStatusNotice("");

  try {
    const data = await updateSession(activeSessionId, { status: nextStatus });
    if (data?.session) {
      renderSession(data.session);
    } else {
      await loadSession(activeSessionId);
    }
    setStatusNotice(`Session marked as ${nextStatus.toUpperCase()}.`, true);
  } catch (error) {
    setStatusNotice(error?.message || "Could not update session status.");
    triggerBtn.disabled = false;
    triggerBtn.textContent = originalLabel;
  }
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("published") === "1" && publishedBanner) {
    publishedBanner.hidden = false;
  }

  const requestedId = params.get("sessionId");
  if (requestedId) {
    await loadSession(requestedId);
    return;
  }

  try {
    const data = await listSessions();
    const sessions = Array.isArray(data?.sessions) ? data.sessions : [];
    const preferred = sessions.find((item) => item.status === "open") || sessions[0];
    if (!preferred) {
      sessionTitle.textContent = "No open session yet";
      setStatusNotice("Create and publish a session first.");
      return;
    }
    renderSession(preferred);
  } catch {
    sessionTitle.textContent = "Session unavailable";
    setStatusNotice("Cannot reach the mock database server. Make sure 'node src/server.js' is running in app/backend.");
  }
}

if (refreshCodeBtn) {
  refreshCodeBtn.addEventListener("click", function () {
    if (activeSessionId) {
      loadSession(activeSessionId);
    }
  });
}

openEditModalBtn?.addEventListener("click", openEditModal);
closeEditModalBtn?.addEventListener("click", closeEditModal);
cancelEditModalBtn?.addEventListener("click", closeEditModal);
editSessionBackdrop?.addEventListener("click", function (event) {
  if (event.target === editSessionBackdrop) {
    closeEditModal();
  }
});
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape" && editSessionBackdrop && !editSessionBackdrop.hidden) {
    closeEditModal();
  }
});

if (editSessionForm) {
  editSessionForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!activeSessionId || !activeSessionData) return;

    const titleVal = editTitle.value.trim();
    const audienceVal = editAudience.value.trim() || "All BSIT Students";
    const dateVal = editDate.value;
    const startVal = editStartTime.value;
    const lateVal = editLateTime.value;
    const endVal = editEndTime.value;
    const locationVal = editLocationName.value.trim();
    const radiusVal = Number(editRadius.value);
    const statusVal = editStatus.value;

    if (!titleVal || !dateVal || !startVal || !lateVal || !endVal || !locationVal) {
      editSessionError.textContent = "Fill in all required fields.";
      return;
    }
    if (lateVal <= startVal || endVal <= startVal) {
      editSessionError.textContent = "Late cutoff and end time must be after start time.";
      return;
    }
    if (!Number.isFinite(radiusVal) || radiusVal < 5) {
      editSessionError.textContent = "Enter a valid geofence radius (at least 5m).";
      return;
    }

    saveEditSessionBtn.disabled = true;
    saveEditSessionBtn.textContent = "Saving...";
    editSessionError.textContent = "";

    try {
      const data = await updateSession(activeSessionId, {
        title: titleVal,
        audience: audienceVal,
        date: dateVal,
        startTime: startVal,
        lateTime: lateVal,
        endTime: endVal,
        locationName: locationVal,
        latitude: activeSessionData.latitude,
        longitude: activeSessionData.longitude,
        radius: radiusVal,
        status: statusVal
      });
      closeEditModal();
      if (data?.session) {
        renderSession(data.session);
      } else {
        await loadSession(activeSessionId);
      }
      setStatusNotice("Session updated.", true);
    } catch (error) {
      editSessionError.textContent = error?.message || "Could not update session.";
    } finally {
      saveEditSessionBtn.disabled = false;
      saveEditSessionBtn.textContent = "Save Changes";
    }
  });
}

toggleCloseSessionBtn?.addEventListener("click", function () {
  const nextStatus = toggleCloseSessionBtn.dataset.targetStatus || "closed";
  handleStatusUpdate(nextStatus, toggleCloseSessionBtn);
});

cancelSessionBtn?.addEventListener("click", function () {
  handleStatusUpdate("cancelled", cancelSessionBtn);
});

if (deleteSessionBtn) {
  deleteSessionBtn.addEventListener("click", async function () {
    if (!activeSessionId) return;
    const label = sessionTitle?.textContent?.trim() || "this session";
    const confirmed = window.confirm(
      `Delete "${label}"? This also removes its attendance records.`
    );
    if (!confirmed) return;

    deleteSessionBtn.disabled = true;
    deleteSessionBtn.textContent = "Deleting...";
    setStatusNotice("");
    try {
      await deleteSession(activeSessionId);
      stopCountdown();
      window.location.href = "./admin_dashboard_mobile.html";
    } catch (error) {
      setStatusNotice(error?.message || "Could not delete session.");
      deleteSessionBtn.disabled = false;
      deleteSessionBtn.textContent = "Delete Session";
    }
  });
}

init();
