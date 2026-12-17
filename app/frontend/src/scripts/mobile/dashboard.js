import { deleteSession, listSessions, updateSession } from "../../services/sessionService.js";
import { formatDateLabel, formatTimeLabel } from "../../utils/formatters.js";
import { BSIT_SECTION_GROUPS } from "../../utils/registration.js";

const createSessionBtn = document.getElementById("createSessionBtn");
const sessionList = document.getElementById("sessionList");
const sessionCountBadge = document.getElementById("sessionCountBadge");
const sessionCountText = document.getElementById("sessionCountText");
const sessionActionStatus = document.getElementById("sessionActionStatus");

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

let editingSession = null;

function setActionStatus(text, isError = false) {
  if (!sessionActionStatus) return;
  sessionActionStatus.textContent = text;
  sessionActionStatus.classList.toggle("error", Boolean(isError));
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

function getNormalizedStatus(status) {
  const lower = String(status || "open").trim().toLowerCase();
  if (lower === "closed" || lower === "cancelled" || lower === "open") {
    return lower;
  }
  return "open";
}

function buildStatusPill(statusValue) {
  const status = getNormalizedStatus(statusValue);
  const pill = document.createElement("span");
  if (status === "open") {
    pill.className = "open-pill";
    const dot = document.createElement("span");
    pill.appendChild(dot);
    pill.appendChild(document.createTextNode("OPEN"));
  } else if (status === "closed") {
    pill.className = "status-pill-closed";
    pill.textContent = "CLOSED";
  } else {
    pill.className = "status-pill-cancelled";
    pill.textContent = "CANCELLED";
  }
  return pill;
}

function openEditModal(session) {
  if (!editSessionBackdrop) return;
  editingSession = session;
  editTitle.value = session.title || "";
  populateAudienceSelect(editAudience, session.audience || "All BSIT Students");
  editDate.value = session.date || "";
  editStatus.value = getNormalizedStatus(session.status);
  editStartTime.value = session.startTime || "";
  editLateTime.value = session.lateTime || "";
  editEndTime.value = session.endTime || "";
  editLocationName.value = session.locationName || "";
  editRadius.value = String(Number(session.radius) || 30);
  editSessionError.textContent = "";
  editSessionBackdrop.hidden = false;
  editTitle.focus();
}

function closeEditModal() {
  if (!editSessionBackdrop) return;
  editSessionBackdrop.hidden = true;
  editingSession = null;
  editSessionError.textContent = "";
}

async function handleQuickStatusChange(session, nextStatus, button) {
  const verb = nextStatus === "cancelled" ? "Cancel" : nextStatus === "closed" ? "Close" : "Reopen";
  const confirmed = window.confirm(`${verb} "${session.title || "this session"}"?`);
  if (!confirmed) return;

  setActionStatus("");
  button.disabled = true;
  const originalLabel = button.textContent;
  button.textContent = "Updating...";

  try {
    await updateSession(session.id, { status: nextStatus });
    setActionStatus(`Session "${session.title || "session"}" marked as ${nextStatus.toUpperCase()}.`);
    await loadSessions();
  } catch (error) {
    setActionStatus(error?.message || "Could not update session status.", true);
    button.disabled = false;
    button.textContent = originalLabel;
  }
}

function buildSessionCard(session) {
  const card = document.createElement("article");
  card.className = "session-card";

  const status = getNormalizedStatus(session.status);
  const audience = String(session.audience || "").trim() || "All BSIT Students";

  const topline = document.createElement("div");
  topline.className = "card-topline";

  const toplineLeft = document.createElement("div");
  toplineLeft.className = "card-topline-left";
  toplineLeft.appendChild(buildStatusPill(status));

  const audiencePill = document.createElement("span");
  audiencePill.className = "audience-pill";
  audiencePill.textContent = audience;
  toplineLeft.appendChild(audiencePill);

  const dateLabel = document.createElement("span");
  dateLabel.className = "session-date-label";
  dateLabel.textContent = formatDateLabel(session.date);

  topline.appendChild(toplineLeft);
  topline.appendChild(dateLabel);

  const title = document.createElement("h3");
  const titleLink = document.createElement("a");
  titleLink.className = "session-title-link";
  titleLink.href = `./open_session_mobile.html?sessionId=${encodeURIComponent(session.id)}`;
  titleLink.textContent = session.title || "Untitled session";
  title.appendChild(titleLink);

  const startLabel = formatTimeLabel(session.startTime);
  const endLabel = formatTimeLabel(session.endTime);
  const timeRange = startLabel && endLabel ? `${startLabel} \u2013 ${endLabel}` : "Time not set";
  const locationText = session.locationName
    ? `${session.locationName}${session.radius ? ` (${session.radius}m)` : ""}`
    : "Location not set";

  const meta = document.createElement("p");
  meta.className = "session-meta";
  meta.textContent = `${timeRange} \u00b7 ${locationText}`;

  const footer = document.createElement("div");
  footer.className = "session-card-footer";

  const footerTop = document.createElement("div");
  footerTop.className = "session-card-footer-top";

  const counts = session.counts || {};
  const total = Number(counts.total) || 0;
  const late = Number(counts.late) || 0;
  const summary = document.createElement("span");
  summary.className = "session-attendance-summary";
  summary.textContent = late > 0 ? `${total} logged \u00b7 ${late} late` : `${total} logged`;

  const viewLink = document.createElement("a");
  viewLink.className = "view-attendance-link";
  viewLink.href = `./attendance_log_mobile.html?sessionId=${encodeURIComponent(session.id)}`;
  viewLink.textContent = "View attendance \u203a";

  footerTop.appendChild(summary);
  footerTop.appendChild(viewLink);

  const controls = document.createElement("div");
  controls.className = "session-card-controls";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "card-action-btn edit-btn";
  editBtn.textContent = "Edit";
  editBtn.addEventListener("click", () => openEditModal(session));
  controls.appendChild(editBtn);

  if (status === "open") {
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "card-action-btn warn-btn";
    closeBtn.textContent = "Close";
    closeBtn.addEventListener("click", () => handleQuickStatusChange(session, "closed", closeBtn));
    controls.appendChild(closeBtn);
  } else {
    const reopenBtn = document.createElement("button");
    reopenBtn.type = "button";
    reopenBtn.className = "card-action-btn";
    reopenBtn.textContent = "Reopen";
    reopenBtn.addEventListener("click", () => handleQuickStatusChange(session, "open", reopenBtn));
    controls.appendChild(reopenBtn);
  }

  if (status !== "cancelled") {
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "card-action-btn cancel-btn";
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => handleQuickStatusChange(session, "cancelled", cancelBtn));
    controls.appendChild(cancelBtn);
  }

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "delete-session-btn";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", () => handleDeleteSession(session, deleteBtn));
  controls.appendChild(deleteBtn);

  footer.appendChild(footerTop);
  footer.appendChild(controls);

  card.appendChild(topline);
  card.appendChild(title);
  card.appendChild(meta);
  card.appendChild(footer);
  return card;
}

async function handleDeleteSession(session, button) {
  const confirmed = window.confirm(
    `Delete "${session.title || "this session"}"? This also removes its attendance records.`
  );
  if (!confirmed) return;

  setActionStatus("");
  button.disabled = true;
  button.textContent = "Deleting...";
  try {
    await deleteSession(session.id);
    setActionStatus(`Deleted "${session.title || "session"}".`);
    await loadSessions();
  } catch (error) {
    setActionStatus(error?.message || "Could not delete session.", true);
    button.disabled = false;
    button.textContent = "Delete";
  }
}

function showEmptyState(message) {
  if (!sessionList) return;
  sessionList.className = "empty-message";
  sessionList.textContent = message;
  if (sessionCountBadge) {
    sessionCountBadge.hidden = true;
  }
}

async function loadSessions() {
  if (!sessionList) return;

  try {
    const data = await listSessions();
    const sessions = Array.isArray(data?.sessions) ? data.sessions : [];

    if (sessions.length === 0) {
      showEmptyState("No sessions yet. Create a session to see it here.");
      return;
    }

    sessionList.className = "";
    sessionList.textContent = "";
    for (const session of sessions) {
      sessionList.appendChild(buildSessionCard(session));
    }

    if (sessionCountBadge && sessionCountText) {
      sessionCountText.textContent = `${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}`;
      sessionCountBadge.hidden = false;
    }
  } catch {
    showEmptyState("Cannot load sessions. Make sure 'node src/server.js' is running in app/backend.");
  }
}

if (editSessionForm) {
  editSessionForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!editingSession) return;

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
      await updateSession(editingSession.id, {
        title: titleVal,
        audience: audienceVal,
        date: dateVal,
        startTime: startVal,
        lateTime: lateVal,
        endTime: endVal,
        locationName: locationVal,
        latitude: editingSession.latitude,
        longitude: editingSession.longitude,
        radius: radiusVal,
        status: statusVal
      });
      const updatedTitle = titleVal;
      closeEditModal();
      setActionStatus(`Updated "${updatedTitle}".`);
      await loadSessions();
    } catch (error) {
      editSessionError.textContent = error?.message || "Could not update session.";
    } finally {
      saveEditSessionBtn.disabled = false;
      saveEditSessionBtn.textContent = "Save Changes";
    }
  });
}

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

if (createSessionBtn) {
  createSessionBtn.addEventListener("click", function () {
    window.location.href = "./create_session.html";
  });
}

loadSessions();
