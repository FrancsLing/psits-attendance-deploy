import { renderFixedCodeDigits } from "../../components/codeDisplay.js";
import { getSessionAttendance, overrideAttendance } from "../../services/attendanceService.js";
import { listAuditLogs } from "../../services/auditLogService.js";
import { getSessionById, listSessions } from "../../services/sessionService.js";
import {
  formatCountdownMMSS,
  formatDateLabel,
  formatTimeLabel
} from "../../utils/formatters.js";

const sessionSelect = document.getElementById("sessionSelect");
const sessionDetailLine = document.getElementById("sessionDetailLine");
const openCodeModalBtn = document.getElementById("openCodeModalBtn");
const openAuditModalBtn = document.getElementById("openAuditModalBtn");
const statTotal = document.getElementById("statTotal");
const statPresent = document.getElementById("statPresent");
const statLate = document.getElementById("statLate");
const statTimedOut = document.getElementById("statTimedOut");
const statExcused = document.getElementById("statExcused");
const statAbsent = document.getElementById("statAbsent");
const searchInput = document.getElementById("searchInput");
const sectionFilterSelect = document.getElementById("sectionFilterSelect");
const filterChips = document.getElementById("filterChips");
const logStatus = document.getElementById("logStatus");
const attendanceList = document.getElementById("attendanceList");

const codeModalBackdrop = document.getElementById("codeModalBackdrop");
const closeCodeModalBtn = document.getElementById("closeCodeModalBtn");
const closeCodeModalFooterBtn = document.getElementById("closeCodeModalFooterBtn");
const codeModalTitle = document.getElementById("codeModalTitle");
const modalDigits = [
  document.getElementById("modalDigit0"),
  document.getElementById("modalDigit1"),
  document.getElementById("modalDigit2"),
  document.getElementById("modalDigit3")
];
const modalCodeCountdown = document.getElementById("modalCodeCountdown");
const modalRefreshCodeBtn = document.getElementById("modalRefreshCodeBtn");
const modalCodeError = document.getElementById("modalCodeError");

const overrideModalBackdrop = document.getElementById("overrideModalBackdrop");
const closeOverrideModalBtn = document.getElementById("closeOverrideModalBtn");
const cancelOverrideBtn = document.getElementById("cancelOverrideBtn");
const overrideStudentLabel = document.getElementById("overrideStudentLabel");
const overrideForm = document.getElementById("overrideForm");
const overrideStatusSelect = document.getElementById("overrideStatusSelect");
const overrideReasonInput = document.getElementById("overrideReasonInput");
const overrideError = document.getElementById("overrideError");
const submitOverrideBtn = document.getElementById("submitOverrideBtn");

const auditModalBackdrop = document.getElementById("auditModalBackdrop");
const closeAuditModalBtn = document.getElementById("closeAuditModalBtn");
const closeAuditFooterBtn = document.getElementById("closeAuditFooterBtn");
const auditModalTitle = document.getElementById("auditModalTitle");
const auditCountLabel = document.getElementById("auditCountLabel");
const refreshAuditBtn = document.getElementById("refreshAuditBtn");
const auditModalError = document.getElementById("auditModalError");
const auditLogsList = document.getElementById("auditLogsList");

const OVERRIDE_STATUSES = ["Present", "Late", "Absent", "Excused"];

let allRecords = [];
let absentStudents = [];
let activeFilter = "all";
let activeSectionFilter = "all";
let currentSession = null;
let codeCountdownTimer = null;
let codeExpiresAtMs = 0;
let isLoadingCode = false;
let overrideTargetRecord = null;

function setLogStatus(text, isSuccess = false) {
  if (!logStatus) return;
  logStatus.textContent = text;
  logStatus.classList.toggle("success", Boolean(isSuccess));
}

function normalizeSectionKey(section) {
  const cleaned = String(section || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-");
  return cleaned || "UNASSIGNED";
}

function formatSectionLabel(section) {
  const key = normalizeSectionKey(section);
  return key === "UNASSIGNED" ? "Unassigned" : key;
}

function formatAuditTimestamp(raw) {
  if (!raw) return "Unknown time";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return String(raw);
  }
  return parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function populateSectionFilter() {
  if (!sectionFilterSelect) return;

  const sectionMap = new Map();
  for (const rec of [...allRecords, ...absentStudents]) {
    const key = normalizeSectionKey(rec.section);
    if (!sectionMap.has(key)) {
      sectionMap.set(key, formatSectionLabel(rec.section));
    }
  }

  const sortedEntries = Array.from(sectionMap.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  sectionFilterSelect.replaceChildren();
  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = "All sections";
  sectionFilterSelect.appendChild(allOpt);

  for (const [key, label] of sortedEntries) {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = label;
    sectionFilterSelect.appendChild(opt);
  }

  if (activeSectionFilter !== "all" && !sectionMap.has(activeSectionFilter)) {
    activeSectionFilter = "all";
  }
  sectionFilterSelect.value = activeSectionFilter;
}

function getStatusClass(status) {
  if (status === "Present") return "status-pill status-present";
  if (status === "Late") return "status-pill status-late";
  if (status === "Excused") return "status-pill status-excused";
  if (status === "Absent") return "status-pill status-absent";
  return "status-pill status-checked-in";
}

function createTimeBlock(label, timeValue, emptyLabel = "Not yet") {
  const block = document.createElement("div");
  block.className = "time-block";

  const title = document.createElement("span");
  title.textContent = label;

  const formatted = formatTimeLabel(timeValue);
  const value = document.createElement("strong");
  value.textContent = formatted || emptyLabel;
  if (!formatted) {
    value.className = "pending";
  }

  block.appendChild(title);
  block.appendChild(value);
  return block;
}

function openOverrideModal(record) {
  if (!overrideModalBackdrop || !currentSession?.id) return;
  overrideTargetRecord = record;
  const studentParts = [record.fullName || "Unnamed student", record.studentId, formatSectionLabel(record.section)]
    .filter(Boolean);
  overrideStudentLabel.textContent = studentParts.join(" \u00b7 ");

  const currentStatus = OVERRIDE_STATUSES.includes(record.status) ? record.status : "Present";
  overrideStatusSelect.value = currentStatus;
  overrideReasonInput.value = record.overrideReason || "";
  overrideError.textContent = "";
  overrideModalBackdrop.hidden = false;
  overrideReasonInput.focus();
}

function closeOverrideModal() {
  if (!overrideModalBackdrop) return;
  overrideModalBackdrop.hidden = true;
  overrideTargetRecord = null;
  overrideError.textContent = "";
}

function buildRecordCard(record) {
  const card = document.createElement("article");
  card.className = "record-card";

  const top = document.createElement("div");
  top.className = "record-top";

  const identity = document.createElement("div");
  const name = document.createElement("h2");
  name.className = "record-name";
  name.textContent = record.fullName || "Unnamed student";

  const meta = document.createElement("p");
  meta.className = "record-meta";
  const parts = [record.studentId, formatSectionLabel(record.section)].filter(Boolean);
  meta.textContent = parts.join(" \u00b7 ") || "No ID or section";

  identity.appendChild(name);
  identity.appendChild(meta);

  const badge = document.createElement("span");
  const statusText = record.status || "Checked In";
  badge.className = getStatusClass(statusText);
  badge.textContent = statusText;

  top.appendChild(identity);
  top.appendChild(badge);

  const emptyTimeText = (statusText === "Absent" || statusText === "Excused") ? "Not recorded" : "Not yet";
  const times = document.createElement("div");
  times.className = "record-times";
  times.appendChild(createTimeBlock("TIME IN", record.timeIn, emptyTimeText));
  times.appendChild(createTimeBlock("TIME OUT", record.timeOut, emptyTimeText));

  card.appendChild(top);
  card.appendChild(times);

  const reasonText = String(record.overrideReason || "").trim();
  if (reasonText) {
    const note = document.createElement("p");
    note.className = "record-override-note";
    note.textContent = `Override reason: ${reasonText}`;
    card.appendChild(note);
  }

  const cardFooter = document.createElement("div");
  cardFooter.className = "record-card-footer";

  const overrideBtn = document.createElement("button");
  overrideBtn.type = "button";
  overrideBtn.className = "override-btn";
  overrideBtn.textContent = "Override";
  overrideBtn.addEventListener("click", () => openOverrideModal(record));
  cardFooter.appendChild(overrideBtn);
  card.appendChild(cardFooter);

  return card;
}

function updateSummary(summary) {
  const counts = summary || {};
  statTotal.textContent = String(Number(counts.total) || 0);
  statPresent.textContent = String(Number(counts.present) || 0);
  statLate.textContent = String(Number(counts.late) || 0);
  statTimedOut.textContent = String(Number(counts.timedOut) || 0);
  if (statExcused) {
    const excusedCount = Number.isFinite(Number(counts.excused))
      ? Number(counts.excused)
      : allRecords.filter((rec) => rec.status === "Excused").length;
    statExcused.textContent = String(excusedCount);
  }
  if (statAbsent) {
    statAbsent.textContent = String(Number(counts.absent) || 0);
  }
}

function updateSessionDetail(session) {
  currentSession = session || null;
  if (openCodeModalBtn) {
    openCodeModalBtn.disabled = !currentSession?.id;
  }
  if (openAuditModalBtn) {
    openAuditModalBtn.disabled = !currentSession?.id;
  }

  if (!session) {
    sessionDetailLine.textContent = "No session selected.";
    return;
  }

  const audienceText = String(session.audience || "").trim() || "All BSIT Students";
  const statusText = String(session.status || "open").toUpperCase();
  const dateText = formatDateLabel(session.date);
  const startText = formatTimeLabel(session.startTime);
  const endText = formatTimeLabel(session.endTime);
  const windowText = startText && endText ? `${startText} \u2013 ${endText}` : "Time not set";
  const locationText = session.locationName || "Location not set";
  sessionDetailLine.textContent = `${statusText} \u00b7 ${audienceText} \u00b7 ${dateText} \u00b7 ${windowText} \u00b7 ${locationText}`;
}

function stopCodeCountdown() {
  if (codeCountdownTimer) {
    window.clearInterval(codeCountdownTimer);
    codeCountdownTimer = null;
  }
}

function startCodeCountdown(expiresAtIso) {
  stopCodeCountdown();
  const parsed = Date.parse(expiresAtIso || "");
  if (!Number.isFinite(parsed)) {
    modalCodeCountdown.textContent = "--:--";
    return;
  }

  codeExpiresAtMs = parsed;

  const tick = () => {
    const remainingSeconds = Math.max(0, Math.ceil((codeExpiresAtMs - Date.now()) / 1000));
    modalCodeCountdown.textContent = formatCountdownMMSS(remainingSeconds);
    if (remainingSeconds <= 0 && !isLoadingCode && !codeModalBackdrop?.hidden && currentSession?.id) {
      loadSessionCode(currentSession.id);
    }
  };

  tick();
  codeCountdownTimer = window.setInterval(tick, 1000);
}

async function loadSessionCode(sessionId) {
  if (isLoadingCode) return;
  isLoadingCode = true;
  modalCodeError.textContent = "";

  try {
    const data = await getSessionById(sessionId);
    if (!data?.session) {
      throw new Error("Session not found.");
    }

    codeModalTitle.textContent = data.session.title || "Session Time-Out Code";
    renderFixedCodeDigits(modalDigits, data.session.timeoutCode?.code);
    startCodeCountdown(data.session.timeoutCode?.expiresAt);
  } catch (error) {
    stopCodeCountdown();
    renderFixedCodeDigits(modalDigits, "");
    modalCodeCountdown.textContent = "--:--";
    modalCodeError.textContent = error?.name === "TypeError"
      ? "Cannot reach the mock database server. Make sure 'node src/server.js' is running in app/backend."
      : (error?.message || "Could not load time-out code.");
  } finally {
    isLoadingCode = false;
  }
}

function openCodeModal() {
  if (!currentSession?.id || !codeModalBackdrop) return;
  codeModalBackdrop.hidden = false;
  codeModalTitle.textContent = currentSession.title || "Session Time-Out Code";
  closeCodeModalBtn?.focus?.();
  loadSessionCode(currentSession.id);
}

function closeCodeModal() {
  if (!codeModalBackdrop) return;
  codeModalBackdrop.hidden = true;
  stopCodeCountdown();
  openCodeModalBtn?.focus?.();
}

function renderAuditEntries(entries) {
  auditLogsList.replaceChildren();
  if (!entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No audit log entries recorded for this session yet.";
    auditLogsList.appendChild(empty);
    auditCountLabel.textContent = "0 entries";
    return;
  }

  auditCountLabel.textContent = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;

  for (const entry of entries) {
    const item = document.createElement("article");
    item.className = "audit-item";

    const header = document.createElement("div");
    header.className = "audit-item-top";

    const actionEl = document.createElement("span");
    actionEl.className = "audit-action-badge";
    actionEl.textContent = entry.action || "EVENT";

    const timeEl = document.createElement("span");
    timeEl.className = "audit-timestamp";
    timeEl.textContent = formatAuditTimestamp(entry.timestamp || entry.createdAt);

    header.append(actionEl, timeEl);

    const actors = document.createElement("p");
    actors.className = "audit-actors";
    const actorText = entry.actorName || entry.actor || "System";
    const targetText = entry.targetName || entry.target || "";
    actors.textContent = targetText ? `${actorText} \u2192 ${targetText}` : actorText;

    item.append(header, actors);

    const detailsText = String(entry.reason || entry.details || entry.message || "").trim();
    if (detailsText) {
      const detailsEl = document.createElement("p");
      detailsEl.className = "audit-details";
      detailsEl.textContent = detailsText;
      item.appendChild(detailsEl);
    }

    auditLogsList.appendChild(item);
  }
}

async function loadAuditLogsForSession(sessionId) {
  if (!sessionId) return;
  auditModalError.textContent = "";
  auditCountLabel.textContent = "Loading entries...";
  auditLogsList.replaceChildren();

  try {
    const data = await listAuditLogs({ sessionId });
    const entries = Array.isArray(data?.logs)
      ? data.logs
      : Array.isArray(data?.auditLogs)
        ? data.auditLogs
        : Array.isArray(data)
          ? data
          : [];
    renderAuditEntries(entries);
  } catch (error) {
    auditCountLabel.textContent = "Unavailable";
    auditModalError.textContent = error?.message || "Could not load audit logs.";
  }
}

function openAuditModal() {
  if (!currentSession?.id || !auditModalBackdrop) return;
  auditModalBackdrop.hidden = false;
  auditModalTitle.textContent = `${currentSession.title || "Session"} — Audit Logs`;
  closeAuditModalBtn?.focus?.();
  loadAuditLogsForSession(currentSession.id);
}

function closeAuditModal() {
  if (!auditModalBackdrop) return;
  auditModalBackdrop.hidden = true;
  openAuditModalBtn?.focus?.();
}

function matchesSearchAndSection(rec, query) {
  if (activeSectionFilter !== "all" && normalizeSectionKey(rec.section) !== activeSectionFilter) {
    return false;
  }
  if (!query) return true;
  const haystack = [rec.fullName, rec.studentId, formatSectionLabel(rec.section)]
    .map((val) => String(val || "").toLowerCase())
    .join(" ");
  return haystack.includes(query);
}

function renderGroupedCards(items) {
  const sorted = [...items].sort(
    (a, b) =>
      normalizeSectionKey(a.section).localeCompare(normalizeSectionKey(b.section)) ||
      Number(String(a.status || "").toLowerCase() === "absent") -
        Number(String(b.status || "").toLowerCase() === "absent") ||
      String(a.fullName || "").localeCompare(String(b.fullName || ""))
  );

  const groups = new Map();
  for (const item of sorted) {
    const key = normalizeSectionKey(item.section);
    if (!groups.has(key)) {
      groups.set(key, {
        label: formatSectionLabel(item.section),
        items: [],
        absentCount: 0
      });
    }
    const group = groups.get(key);
    group.items.push(item);
    if (String(item.status || "").toLowerCase() === "absent") {
      group.absentCount += 1;
    }
  }

  for (const group of groups.values()) {
    const block = document.createElement("div");
    block.className = "section-group-block";

    const header = document.createElement("div");
    header.className = "section-group-header";

    const titleEl = document.createElement("strong");
    titleEl.textContent = group.label;

    const countEl = document.createElement("span");
    countEl.className = "section-group-count";
    const totalCount = group.items.length;
    if (activeFilter === "all" && group.absentCount > 0) {
      countEl.textContent = `${totalCount} ${totalCount === 1 ? "student" : "students"} \u2022 ${group.absentCount} absent`;
    } else {
      countEl.textContent = `${totalCount} ${totalCount === 1 ? "student" : "students"}`;
    }

    header.append(titleEl, countEl);

    const cardsWrap = document.createElement("div");
    cardsWrap.className = "section-group-cards";
    for (const item of group.items) {
      cardsWrap.appendChild(buildRecordCard(item));
    }

    block.append(header, cardsWrap);
    attendanceList.appendChild(block);
  }
}

function getCombinedAbsentList() {
  const seen = new Set();
  const merged = [];
  for (const rec of allRecords) {
    if (rec.status === "Absent") {
      const uid = rec.userId || rec.id;
      if (uid) seen.add(uid);
      merged.push(rec);
    }
  }
  for (const student of absentStudents) {
    const uid = student.userId || student.id;
    if (uid && seen.has(uid)) continue;
    merged.push(student);
  }
  return merged;
}

function renderFilteredRecords() {
  const query = String(searchInput?.value || "").trim().toLowerCase();
  attendanceList.textContent = "";

  if (activeFilter === "Absent") {
    const absentPool = getCombinedAbsentList();
    const filteredAbsent = absentPool.filter((student) =>
      matchesSearchAndSection(student, query)
    );

    if (absentPool.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No absent students for this session.";
      attendanceList.appendChild(empty);
      return;
    }
    if (filteredAbsent.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No matching absent students found.";
      attendanceList.appendChild(empty);
      return;
    }

    renderGroupedCards(filteredAbsent);
    return;
  }

  if (activeFilter === "all") {
    const seen = new Set(allRecords.map((rec) => rec.userId || rec.id).filter(Boolean));
    const uniqueAbsent = absentStudents.filter((st) => !seen.has(st.userId || st.id));
    const combined = [...allRecords, ...uniqueAbsent];
    const filteredCombined = combined.filter((record) =>
      matchesSearchAndSection(record, query)
    );

    if (combined.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No attendance records or students available for this session yet.";
      attendanceList.appendChild(empty);
      return;
    }

    if (filteredCombined.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No matching students found for the current search or section filter.";
      attendanceList.appendChild(empty);
      return;
    }

    renderGroupedCards(filteredCombined);
    return;
  }

  const filtered = allRecords.filter((record) => {
    const matchesFilter =
      activeFilter === "timedOut"
        ? Boolean(record.timeOut)
        : record.status === activeFilter;

    if (!matchesFilter) return false;
    return matchesSearchAndSection(record, query);
  });

  if (allRecords.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No attendance records logged for this session yet.";
    attendanceList.appendChild(empty);
    return;
  }

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No matching students found for the current search or filter.";
    attendanceList.appendChild(empty);
    return;
  }

  renderGroupedCards(filtered);
}

async function loadAttendance(sessionId) {
  setLogStatus("");

  try {
    const data = await getSessionAttendance(sessionId);
    allRecords = Array.isArray(data?.records) ? data.records : [];
    absentStudents = Array.isArray(data?.absentStudents) ? data.absentStudents : [];
    updateSessionDetail(data?.session || null);
    updateSummary(data?.summary || {});
    populateSectionFilter();
    renderFilteredRecords();
  } catch {
    allRecords = [];
    absentStudents = [];
    updateSummary({});
    populateSectionFilter();
    attendanceList.textContent = "";
    setLogStatus("Cannot load attendance records. Make sure 'node src/server.js' is running in app/backend.");
  }
}

async function init() {
  try {
    const data = await listSessions();
    const sessions = Array.isArray(data?.sessions) ? data.sessions : [];

    sessionSelect.textContent = "";
    if (sessions.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "No sessions found";
      sessionSelect.appendChild(opt);
      updateSessionDetail(null);
      updateSummary({});
      populateSectionFilter();
      renderFilteredRecords();
      return;
    }

    for (const session of sessions) {
      const opt = document.createElement("option");
      opt.value = session.id;
      opt.textContent = `${session.title} (${formatDateLabel(session.date)})`;
      sessionSelect.appendChild(opt);
    }

    const requestedId = new URLSearchParams(window.location.search).get("sessionId");
    const hasRequested = sessions.some((s) => s.id === requestedId);
    const initialId = hasRequested ? requestedId : sessions[0].id;
    sessionSelect.value = initialId;
    await loadAttendance(initialId);
  } catch {
    sessionSelect.textContent = "";
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Server unavailable";
    sessionSelect.appendChild(opt);
    sessionDetailLine.textContent = "Unable to connect to the mock database.";
    setLogStatus("Cannot reach the mock database server. Make sure 'node src/server.js' is running in app/backend.");
  }
}

sessionSelect.addEventListener("change", function () {
  closeCodeModal();
  closeOverrideModal();
  closeAuditModal();
  activeSectionFilter = "all";
  if (sessionSelect.value) {
    loadAttendance(sessionSelect.value);
  }
});

openCodeModalBtn?.addEventListener("click", openCodeModal);
closeCodeModalBtn?.addEventListener("click", closeCodeModal);
closeCodeModalFooterBtn?.addEventListener("click", closeCodeModal);
modalRefreshCodeBtn?.addEventListener("click", function () {
  if (currentSession?.id) {
    loadSessionCode(currentSession.id);
  }
});
codeModalBackdrop?.addEventListener("click", function (event) {
  if (event.target === codeModalBackdrop) {
    closeCodeModal();
  }
});

closeOverrideModalBtn?.addEventListener("click", closeOverrideModal);
cancelOverrideBtn?.addEventListener("click", closeOverrideModal);
overrideModalBackdrop?.addEventListener("click", function (event) {
  if (event.target === overrideModalBackdrop) {
    closeOverrideModal();
  }
});

if (overrideForm) {
  overrideForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!currentSession?.id || !overrideTargetRecord) return;

    const statusVal = overrideStatusSelect.value;
    const reasonVal = overrideReasonInput.value.trim();
    const userId = overrideTargetRecord.userId || overrideTargetRecord.id;

    if (!reasonVal) {
      overrideError.textContent = "Enter a reason for this manual override.";
      overrideReasonInput.focus();
      return;
    }
    if (!userId) {
      overrideError.textContent = "Missing student user ID.";
      return;
    }

    submitOverrideBtn.disabled = true;
    submitOverrideBtn.textContent = "Saving...";
    overrideError.textContent = "";

    try {
      await overrideAttendance({
        sessionId: currentSession.id,
        userId,
        status: statusVal,
        reason: reasonVal
      });
      const studentName = overrideTargetRecord.fullName || "Student";
      closeOverrideModal();
      await loadAttendance(currentSession.id);
      setLogStatus(`Updated ${studentName} to ${statusVal}.`, true);
    } catch (error) {
      overrideError.textContent = error?.message || "Could not save manual override.";
    } finally {
      submitOverrideBtn.disabled = false;
      submitOverrideBtn.textContent = "Save Override";
    }
  });
}

openAuditModalBtn?.addEventListener("click", openAuditModal);
closeAuditModalBtn?.addEventListener("click", closeAuditModal);
closeAuditFooterBtn?.addEventListener("click", closeAuditModal);
refreshAuditBtn?.addEventListener("click", function () {
  if (currentSession?.id) {
    loadAuditLogsForSession(currentSession.id);
  }
});
auditModalBackdrop?.addEventListener("click", function (event) {
  if (event.target === auditModalBackdrop) {
    closeAuditModal();
  }
});

document.addEventListener("keydown", function (event) {
  if (event.key !== "Escape") return;
  if (overrideModalBackdrop && !overrideModalBackdrop.hidden) {
    closeOverrideModal();
  } else if (auditModalBackdrop && !auditModalBackdrop.hidden) {
    closeAuditModal();
  } else if (codeModalBackdrop && !codeModalBackdrop.hidden) {
    closeCodeModal();
  }
});

searchInput.addEventListener("input", renderFilteredRecords);
sectionFilterSelect?.addEventListener("change", function (event) {
  activeSectionFilter = event.target.value;
  renderFilteredRecords();
});

filterChips.addEventListener("click", function (event) {
  const button = event.target.closest("button[data-filter]");
  if (!button) return;

  activeFilter = button.dataset.filter || "all";
  const buttons = filterChips.querySelectorAll("button[data-filter]");
  for (const chip of buttons) {
    const isActive = chip === button;
    chip.classList.toggle("active", isActive);
    chip.setAttribute("aria-pressed", String(isActive));
  }
  renderFilteredRecords();
});

init();
