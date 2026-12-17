import { getSessionAttendance, overrideAttendance } from "../../services/attendanceService.js";
import { listAuditLogs } from "../../services/auditLogService.js";
import { deleteSession, listSessions } from "../../services/sessionService.js";
import { listUsers } from "../../services/userService.js";
import { formatDateTimeCell, formatPrettyDate } from "../../utils/formatters.js";
import {
  byId,
  getPreferredFeaturedSession,
  initAdminShell,
  populateSessionDropdown,
  runOnReady,
  setInlineMessage,
  showGlobalAlert,
  syncFooterTimestamp,
  syncSidebarOfficersDot
} from "./admin-shared.js";

const PAGE_SIZE = 8;

const state = {
  sessions: [],
  logsSessionId: "",
  attendanceRecords: [],
  absentStudents: [],
  attendanceSummary: {
    total: 0,
    present: 0,
    late: 0,
    excused: 0,
    checkedIn: 0,
    timedOut: 0,
    absent: 0
  },
  activeView: "attendance",
  logsFilter: "all",
  logsSection: "all",
  logsSearch: "",
  logsSort: "section-asc",
  logsPage: 1,
  auditLogs: [],
  auditScope: "selected",
  auditAction: ""
};

function getSelectedSession() {
  return state.sessions.find((item) => item.id === state.logsSessionId) || null;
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

function populateSectionFilter() {
  const selectEl = byId("logsSectionSelect");
  if (!selectEl) return;

  const sectionMap = new Map();
  for (const rec of [...state.attendanceRecords, ...state.absentStudents]) {
    const key = normalizeSectionKey(rec.section);
    if (!sectionMap.has(key)) {
      sectionMap.set(key, formatSectionLabel(rec.section));
    }
  }

  const sortedEntries = Array.from(sectionMap.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  selectEl.replaceChildren();
  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = "All sections";
  selectEl.appendChild(allOpt);

  for (const [key, label] of sortedEntries) {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = label;
    selectEl.appendChild(opt);
  }

  if (state.logsSection !== "all" && !sectionMap.has(state.logsSection)) {
    state.logsSection = "all";
  }
  selectEl.value = state.logsSection;
}

function sortRecords(list) {
  const sorted = [...list];
  if (state.logsSort === "section-asc") {
    sorted.sort(
      (a, b) =>
        normalizeSectionKey(a.section).localeCompare(normalizeSectionKey(b.section)) ||
        Number(String(a.status || "").toLowerCase() === "absent") -
          Number(String(b.status || "").toLowerCase() === "absent") ||
        String(a.fullName || "").localeCompare(String(b.fullName || ""))
    );
  } else if (state.logsSort === "name-asc") {
    sorted.sort((a, b) => String(a.fullName || "").localeCompare(String(b.fullName || "")));
  } else if (state.logsSort === "timein-desc") {
    sorted.sort((a, b) => String(b.timeIn || "").localeCompare(String(a.timeIn || "")));
  } else if (state.logsSort === "status") {
    sorted.sort(
      (a, b) =>
        String(a.status || "").localeCompare(String(b.status || "")) ||
        Number(Boolean(a.timeOut)) - Number(Boolean(b.timeOut))
    );
  }
  return sorted;
}

function matchesSearchAndSection(rec, query) {
  if (state.logsSection !== "all" && normalizeSectionKey(rec.section) !== state.logsSection) {
    return false;
  }
  if (!query) return true;
  const nameMatch = String(rec.fullName || "").toLowerCase().includes(query);
  const idMatch = String(rec.studentId || "").toLowerCase().includes(query);
  const sectionMatch = formatSectionLabel(rec.section).toLowerCase().includes(query);
  return nameMatch || idMatch || sectionMatch;
}

function getRowStatusLower(row) {
  return String(row?.status || "").trim().toLowerCase();
}

function getOverrideReasonText(row) {
  return String(row?.overrideReason || row?.overriddenReason || row?.reason || "").trim();
}

function getFilteredSortedRecords() {
  const search = state.logsSearch.trim().toLowerCase();

  if (state.logsFilter === "absent") {
    return sortRecords(state.absentStudents.filter((rec) => matchesSearchAndSection(rec, search)));
  }

  if (state.logsFilter === "excused") {
    return sortRecords(
      state.attendanceRecords.filter(
        (rec) => getRowStatusLower(rec) === "excused" && matchesSearchAndSection(rec, search)
      )
    );
  }

  if (state.logsFilter === "all") {
    const combined = [...state.attendanceRecords, ...state.absentStudents];
    return sortRecords(combined.filter((rec) => matchesSearchAndSection(rec, search)));
  }

  const filtered = state.attendanceRecords.filter((rec) => {
    if (getRowStatusLower(rec) === "excused") return false;
    const isSignedOut = Boolean(rec.timeOut);
    if (state.logsFilter === "on-campus" && isSignedOut) return false;
    if (state.logsFilter === "signed-out" && !isSignedOut) return false;
    return matchesSearchAndSection(rec, search);
  });

  return sortRecords(filtered);
}

function renderPaginationControls(totalPages) {
  const container = byId("logsPagination");
  container.replaceChildren();

  const createBtn = (label, targetPage, disabled = false, active = false) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `page-btn${active ? " active" : ""}`;
    btn.textContent = label;
    btn.disabled = disabled;
    if (!disabled) {
      btn.addEventListener("click", () => {
        state.logsPage = targetPage;
        renderLogsTableAndSummary();
      });
    }
    return btn;
  };

  container.appendChild(createBtn("Previous", Math.max(1, state.logsPage - 1), state.logsPage <= 1));

  const maxVisible = Math.min(totalPages, 5);
  for (let page = 1; page <= maxVisible; page += 1) {
    container.appendChild(createBtn(String(page), page, false, page === state.logsPage));
  }

  container.appendChild(createBtn("Next", Math.min(totalPages, state.logsPage + 1), state.logsPage >= totalPages));
}

function formatGroupCountText(sectionStats) {
  const total = sectionStats.total;
  if (state.logsFilter === "all" && (sectionStats.absent > 0 || sectionStats.excused > 0)) {
    const parts = [`${total} ${total === 1 ? "student" : "students"}`, `${sectionStats.attended} attended`];
    if (sectionStats.excused > 0) parts.push(`${sectionStats.excused} excused`);
    if (sectionStats.absent > 0) parts.push(`${sectionStats.absent} absent`);
    return parts.join(" \u2022 ");
  }
  return `${total} ${total === 1 ? "student" : "students"}`;
}

function getRowDisplayStatus(row) {
  const statusLower = getRowStatusLower(row);
  if (statusLower === "absent") {
    return { label: "Absent", badgeClass: "badge-danger" };
  }
  if (statusLower === "excused") {
    return { label: "Excused", badgeClass: "badge-excused" };
  }
  if (row.timeOut) {
    return { label: "Signed out", badgeClass: "badge-success" };
  }
  if (statusLower === "late") {
    return { label: "On campus (Late)", badgeClass: "badge-blue" };
  }
  return { label: "On campus", badgeClass: "badge-blue" };
}

function renderLogsTableAndSummary() {
  const allRecords = state.attendanceRecords;
  const excusedRecords = allRecords.filter((r) => getRowStatusLower(r) === "excused");
  const nonExcusedRecords = allRecords.filter((r) => getRowStatusLower(r) !== "excused");

  const excusedCount = state.attendanceSummary.excused ?? excusedRecords.length;
  const totalCheckedIn = state.attendanceSummary.total ?? nonExcusedRecords.length;
  const signedOut =
    state.attendanceSummary.timedOut ?? nonExcusedRecords.filter((r) => Boolean(r.timeOut)).length;
  const stillOnCampus =
    state.attendanceSummary.checkedIn ?? Math.max(0, nonExcusedRecords.length - signedOut);
  const absentCount = state.attendanceSummary.absent ?? state.absentStudents.length;

  byId("logsTotalCheckedIn").textContent = String(totalCheckedIn);
  byId("logsSignedOut").textContent = String(signedOut);
  byId("logsStillOnCampus").textContent = String(stillOnCampus);
  byId("logsExcusedCount").textContent = String(excusedCount);
  byId("logsAbsentCount").textContent = String(absentCount);

  byId("filterCountAll").textContent = String(allRecords.length + state.absentStudents.length);
  byId("filterCountOnCampus").textContent = String(stillOnCampus);
  byId("filterCountSignedOut").textContent = String(signedOut);
  byId("filterCountExcused").textContent = String(excusedCount);
  byId("filterCountAbsent").textContent = String(absentCount);

  const selectedSession = getSelectedSession();
  byId("logsDateFilterInput").value = selectedSession ? formatPrettyDate(selectedSession.date) : "All dates";
  const deleteEventBtn = byId("btnDeleteSelectedEvent");
  if (deleteEventBtn) {
    deleteEventBtn.disabled = !selectedSession;
  }

  const filtered = getFilteredSortedRecords();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (state.logsPage > totalPages) {
    state.logsPage = totalPages;
  }

  const sectionTotals = new Map();
  for (const row of filtered) {
    const key = normalizeSectionKey(row.section);
    if (!sectionTotals.has(key)) {
      sectionTotals.set(key, { total: 0, attended: 0, excused: 0, absent: 0 });
    }
    const stats = sectionTotals.get(key);
    stats.total += 1;
    const st = getRowStatusLower(row);
    if (st === "absent") {
      stats.absent += 1;
    } else if (st === "excused") {
      stats.excused += 1;
    } else {
      stats.attended += 1;
    }
  }

  const startIndex = (state.logsPage - 1) * PAGE_SIZE;
  const pageRows = filtered.slice(startIndex, startIndex + PAGE_SIZE);
  const tbody = byId("logsTableBody");
  tbody.replaceChildren();

  if (!pageRows.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.className = "table-empty-cell";
    td.textContent = selectedSession
      ? state.logsFilter === "absent"
        ? "No absent students match the current filter."
        : state.logsFilter === "excused"
          ? "No excused students match the current filter."
          : "No attendance records match the current filter."
      : "Select or create an event to inspect attendance records.";
    tr.appendChild(td);
    tbody.appendChild(tr);
  } else {
    const locationLabel = selectedSession?.locationName || "Campus";
    const groupBySection = state.logsSort === "section-asc";
    let lastSectionKey = "";

    for (const row of pageRows) {
      if (groupBySection) {
        const currentKey = normalizeSectionKey(row.section);
        if (currentKey !== lastSectionKey) {
          lastSectionKey = currentKey;
          const groupTr = document.createElement("tr");
          groupTr.className = "section-group-row";
          const groupTd = document.createElement("td");
          groupTd.colSpan = 7;

          const bar = document.createElement("div");
          bar.className = "section-group-bar";

          const labelEl = document.createElement("strong");
          labelEl.textContent = formatSectionLabel(row.section);

          const stats = sectionTotals.get(currentKey) || { total: 0, attended: 0, excused: 0, absent: 0 };
          const countEl = document.createElement("span");
          countEl.className = "section-group-count";
          countEl.textContent = formatGroupCountText(stats);

          bar.append(labelEl, countEl);
          groupTd.appendChild(bar);
          groupTr.appendChild(groupTd);
          tbody.appendChild(groupTr);
        }
      }

      const tr = document.createElement("tr");

      const studentTd = document.createElement("td");
      studentTd.className = "student-cell";
      const strongName = document.createElement("strong");
      strongName.textContent = row.fullName || "Student";
      const spanId = document.createElement("span");
      spanId.textContent = row.studentId || "\u2014";
      studentTd.append(strongName, spanId);

      const sectionTd = document.createElement("td");
      sectionTd.textContent = formatSectionLabel(row.section);

      const statusLower = getRowStatusLower(row);
      const isAbsentOrExcused = statusLower === "absent" || statusLower === "excused";
      const timeInTd = document.createElement("td");
      timeInTd.textContent =
        !isAbsentOrExcused && row.timeIn ? formatDateTimeCell(row.timeIn) : "\u2014";

      const timeOutTd = document.createElement("td");
      timeOutTd.textContent =
        !isAbsentOrExcused && row.timeOut ? formatDateTimeCell(row.timeOut) : "\u2014";

      const locTd = document.createElement("td");
      locTd.textContent = locationLabel;

      const statusTd = document.createElement("td");
      statusTd.className = "status-cell";
      const displayStatus = getRowDisplayStatus(row);
      const statusBadge = document.createElement("span");
      statusBadge.className = `badge-pill ${displayStatus.badgeClass}`;
      statusBadge.textContent = displayStatus.label;
      statusTd.appendChild(statusBadge);

      const overrideReason = getOverrideReasonText(row);
      if (overrideReason) {
        const noteEl = document.createElement("span");
        noteEl.className = "override-reason-note";
        noteEl.title = `Manual override: ${overrideReason}`;
        noteEl.textContent = `Note: ${overrideReason}`;
        statusTd.appendChild(noteEl);
      }

      const actionTd = document.createElement("td");
      const overrideBtn = document.createElement("button");
      overrideBtn.type = "button";
      overrideBtn.className = "btn-outline-sm";
      overrideBtn.textContent = "Override";
      overrideBtn.addEventListener("click", () => openOverrideModal(row));
      actionTd.appendChild(overrideBtn);

      tr.append(studentTd, sectionTd, timeInTd, timeOutTd, locTd, statusTd, actionTd);
      tbody.appendChild(tr);
    }
  }

  const endNum = filtered.length ? Math.min(startIndex + pageRows.length, filtered.length) : 0;
  const startNum = filtered.length ? startIndex + 1 : 0;
  byId("logsShowingText").textContent = `Showing ${startNum}\u2013${endNum} of ${filtered.length} records`;

  renderPaginationControls(totalPages);
}

function openOverrideModal(row) {
  const modal = byId("overrideAttendanceModal");
  if (!modal || !row) return;

  const userId = row.userId || row.id || "";
  byId("overrideUserIdInput").value = userId;
  byId("overrideStudentName").textContent = row.fullName || "Student";

  const displayStatus = getRowDisplayStatus(row);
  byId("overrideStudentMeta").textContent = `${row.studentId || "\u2014"} \u2022 ${formatSectionLabel(row.section)} \u2022 Current: ${displayStatus.label}`;

  const statusLower = getRowStatusLower(row);
  const initialStatus =
    statusLower === "late"
      ? "Late"
      : statusLower === "absent"
        ? "Absent"
        : statusLower === "excused"
          ? "Excused"
          : "Present";
  byId("overrideStatusSelect").value = initialStatus;
  byId("overrideReasonInput").value = getOverrideReasonText(row);

  setInlineMessage(byId("overrideModalFeedback"), "");
  modal.classList.remove("hidden");
  byId("overrideReasonInput")?.focus();
}

function closeOverrideModal() {
  const modal = byId("overrideAttendanceModal");
  if (!modal) return;
  modal.classList.add("hidden");
  setInlineMessage(byId("overrideModalFeedback"), "");
}

async function handleSubmitOverride(event) {
  event.preventDefault();
  const feedbackEl = byId("overrideModalFeedback");
  const submitBtn = byId("btnSubmitOverride");

  const userId = byId("overrideUserIdInput").value.trim();
  const status = byId("overrideStatusSelect").value;
  const reason = byId("overrideReasonInput").value.trim();

  if (!state.logsSessionId || !userId) {
    setInlineMessage(feedbackEl, "Missing session or student reference.", "error");
    return;
  }
  if (!reason) {
    setInlineMessage(feedbackEl, "Please enter a reason for this manual override.", "error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Saving...";
  setInlineMessage(feedbackEl, "");

  try {
    await overrideAttendance({
      sessionId: state.logsSessionId,
      userId,
      status,
      reason
    });
    closeOverrideModal();
    showGlobalAlert(`Attendance status updated to ${status}.`, "success");
    await Promise.all([loadAttendanceForSelectedSession(), loadAuditLogsData()]);
  } catch (error) {
    setInlineMessage(feedbackEl, error.message || "Failed to override attendance.", "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Save override";
  }
}

function formatAuditDetails(entry) {
  const parts = [];
  if (entry.reason) {
    parts.push(String(entry.reason));
  }
  if (entry.details) {
    if (typeof entry.details === "string") {
      if (entry.details !== entry.reason) parts.push(entry.details);
    } else if (typeof entry.details === "object") {
      const summary = Object.entries(entry.details)
        .filter(([, value]) => value !== undefined && value !== null && value !== "")
        .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`)
        .join(" \u2022 ");
      if (summary) parts.push(summary);
    }
  }
  return parts.join(" \u2014 ") || "\u2014";
}

function populateAuditActionFilter(entries) {
  const selectEl = byId("auditActionSelect");
  if (!selectEl) return;

  const actions = new Set();
  for (const item of entries) {
    if (item.action) actions.add(String(item.action));
  }

  const previous = state.auditAction;
  selectEl.replaceChildren();
  const allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = "All actions";
  selectEl.appendChild(allOpt);

  for (const action of Array.from(actions).sort((a, b) => a.localeCompare(b))) {
    const opt = document.createElement("option");
    opt.value = action;
    opt.textContent = action;
    selectEl.appendChild(opt);
  }

  if (previous && actions.has(previous)) {
    selectEl.value = previous;
  } else {
    state.auditAction = "";
    selectEl.value = "";
  }
}

function renderAuditLogsTable() {
  const tbody = byId("auditLogsTableBody");
  const countBadge = byId("auditLogsCountBadge");
  const showingEl = byId("auditShowingText");
  if (!tbody) return;

  const filtered = state.auditAction
    ? state.auditLogs.filter((entry) => String(entry.action || "") === state.auditAction)
    : state.auditLogs;

  if (countBadge) {
    countBadge.textContent = String(state.auditLogs.length);
  }

  tbody.replaceChildren();
  if (!filtered.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "table-empty-cell";
    td.textContent = "No audit log entries recorded for this selection.";
    tr.appendChild(td);
    tbody.appendChild(tr);
  } else {
    for (const entry of filtered) {
      const tr = document.createElement("tr");

      const timeTd = document.createElement("td");
      timeTd.textContent = formatDateTimeCell(entry.timestamp || entry.createdAt);

      const actionTd = document.createElement("td");
      const actionBadge = document.createElement("span");
      const actionStr = String(entry.action || "event");
      const actionLower = actionStr.toLowerCase();
      actionBadge.className = `badge-pill ${
        actionLower.includes("override")
          ? "badge-excused"
          : actionLower.includes("cancel") || actionLower.includes("fail") || actionLower.includes("delete")
            ? "badge-danger"
            : actionLower.includes("update") || actionLower.includes("close")
              ? "badge-warning"
              : "badge-blue"
      }`;
      actionBadge.textContent = actionStr;
      actionTd.appendChild(actionBadge);

      const actorTd = document.createElement("td");
      actorTd.textContent = entry.actorName || entry.actor || "System";

      const targetTd = document.createElement("td");
      targetTd.textContent = entry.targetName || entry.target || "\u2014";

      const detailsTd = document.createElement("td");
      detailsTd.className = "audit-details-cell";
      detailsTd.textContent = formatAuditDetails(entry);

      tr.append(timeTd, actionTd, actorTd, targetTd, detailsTd);
      tbody.appendChild(tr);
    }
  }

  if (showingEl) {
    showingEl.textContent = `Showing ${filtered.length} audit ${filtered.length === 1 ? "entry" : "entries"}`;
  }
}

async function loadAuditLogsData() {
  try {
    const filters = {};
    if (state.auditScope === "selected" && state.logsSessionId) {
      filters.sessionId = state.logsSessionId;
    }
    const res = await listAuditLogs(filters);
    state.auditLogs = res?.logs || res?.auditLogs || (Array.isArray(res) ? res : []);
    populateAuditActionFilter(state.auditLogs);
    renderAuditLogsTable();
  } catch (error) {
    if (state.activeView === "audit") {
      showGlobalAlert(error.message || "Failed to load audit logs.", "error");
    }
  }
}

function setActiveLogsView(viewName) {
  state.activeView = viewName;
  const attendancePanel = byId("attendanceRecordsPanel");
  const auditPanel = byId("auditLogsPanel");

  document.querySelectorAll(".view-switch-tab").forEach((tab) => {
    const isTarget = tab.dataset.view === viewName;
    tab.classList.toggle("active", isTarget);
    tab.setAttribute("aria-selected", String(isTarget));
  });

  if (attendancePanel) {
    attendancePanel.classList.toggle("hidden", viewName !== "attendance");
  }
  if (auditPanel) {
    auditPanel.classList.toggle("hidden", viewName !== "audit");
  }

  if (viewName === "audit") {
    loadAuditLogsData();
  }
}

async function loadAttendanceForSelectedSession() {
  const selectEl = byId("logsEventSelect");
  if (!state.logsSessionId || !state.sessions.some((s) => s.id === state.logsSessionId)) {
    state.logsSessionId = getPreferredFeaturedSession(state.sessions)?.id || "";
  }
  populateSessionDropdown(selectEl, state.sessions, state.logsSessionId);

  if (!state.logsSessionId) {
    state.attendanceRecords = [];
    state.absentStudents = [];
    state.attendanceSummary = {
      total: 0,
      present: 0,
      late: 0,
      excused: 0,
      checkedIn: 0,
      timedOut: 0,
      absent: 0
    };
    populateSectionFilter();
    renderLogsTableAndSummary();
    await loadAuditLogsData();
    return;
  }

  try {
    const data = await getSessionAttendance(state.logsSessionId);
    state.attendanceRecords = data.records || [];
    state.absentStudents = data.absentStudents || [];
    state.attendanceSummary = data.summary || {
      total: 0,
      present: 0,
      late: 0,
      excused: 0,
      checkedIn: 0,
      timedOut: 0,
      absent: state.absentStudents.length
    };
    populateSectionFilter();
    renderLogsTableAndSummary();
    syncFooterTimestamp();
    await loadAuditLogsData();
  } catch (error) {
    showGlobalAlert(error.message || "Failed to load attendance logs.", "error");
  }
}

function escapeCsvField(value) {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

function exportAttendanceCsv() {
  const rows = getFilteredSortedRecords();
  const sessionObj = getSelectedSession();
  const locationLabel = sessionObj?.locationName || "Campus";
  const header = [
    "Student Name",
    "Student ID",
    "Year & Section",
    "Time In",
    "Time Out",
    "Location",
    "Status",
    "Override Reason"
  ];

  const csvLines = [header.map(escapeCsvField).join(",")];
  for (const row of rows) {
    const statusLower = getRowStatusLower(row);
    const isAbsentOrExcused = statusLower === "absent" || statusLower === "excused";
    const statusLabel = getRowDisplayStatus(row).label;
    csvLines.push(
      [
        row.fullName || "",
        row.studentId || "",
        formatSectionLabel(row.section),
        !isAbsentOrExcused && row.timeIn ? formatDateTimeCell(row.timeIn) : "",
        !isAbsentOrExcused && row.timeOut ? formatDateTimeCell(row.timeOut) : "",
        locationLabel,
        statusLabel,
        getOverrideReasonText(row)
      ]
        .map(escapeCsvField)
        .join(",")
    );
  }

  const blob = new Blob([csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug = String(sessionObj?.title || "attendance")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const suffix = state.logsFilter === "absent" ? "absent-students" : "logs";
  link.href = url;
  link.download = `${slug || "attendance"}-${suffix}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function handleDeleteSelectedEvent() {
  const selected = getSelectedSession();
  if (!selected) return;

  const confirmed = window.confirm(
    `Delete "${selected.title || "this event"}"? This also removes its attendance records.`
  );
  if (!confirmed) return;

  const btn = byId("btnDeleteSelectedEvent");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Deleting...";
  }

  try {
    await deleteSession(selected.id);
    state.logsSessionId = "";
    state.logsSection = "all";
    state.logsPage = 1;
    window.history.replaceState({}, "", window.location.pathname);

    const sessionsRes = await listSessions();
    state.sessions = sessionsRes.sessions || [];
    showGlobalAlert(`Event "${selected.title || "Untitled"}" deleted.`, "success");
    await loadAttendanceForSelectedSession();
  } catch (error) {
    showGlobalAlert(error.message || "Failed to delete event.", "error");
  } finally {
    if (btn) {
      btn.textContent = "Delete event";
      btn.disabled = !getSelectedSession();
    }
  }
}

async function initAttendanceLogsPage() {
  const session = initAdminShell();
  if (!session) return;

  const requestedId = new URLSearchParams(window.location.search).get("sessionId");
  if (requestedId) {
    state.logsSessionId = requestedId;
  }

  byId("logsEventSelect")?.addEventListener("change", (event) => {
    state.logsSessionId = event.target.value;
    state.logsSection = "all";
    state.logsPage = 1;
    loadAttendanceForSelectedSession();
  });

  byId("logsSectionSelect")?.addEventListener("change", (event) => {
    state.logsSection = event.target.value;
    state.logsPage = 1;
    renderLogsTableAndSummary();
  });

  byId("logsSearchInput")?.addEventListener("input", (event) => {
    state.logsSearch = event.target.value;
    state.logsPage = 1;
    renderLogsTableAndSummary();
  });

  document.querySelectorAll(".filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.logsFilter = tab.dataset.filter;
      state.logsPage = 1;
      document.querySelectorAll(".filter-tab").forEach((btn) => {
        btn.classList.toggle("active", btn === tab);
      });
      renderLogsTableAndSummary();
    });
  });

  byId("logsSortSelect")?.addEventListener("change", (event) => {
    state.logsSort = event.target.value;
    state.logsPage = 1;
    renderLogsTableAndSummary();
  });

  byId("btnExportCsv")?.addEventListener("click", exportAttendanceCsv);
  byId("btnDeleteSelectedEvent")?.addEventListener("click", handleDeleteSelectedEvent);

  document.querySelectorAll(".view-switch-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      setActiveLogsView(tab.dataset.view || "attendance");
    });
  });

  byId("auditScopeSelect")?.addEventListener("change", (event) => {
    state.auditScope = event.target.value;
    loadAuditLogsData();
  });

  byId("auditActionSelect")?.addEventListener("change", (event) => {
    state.auditAction = event.target.value;
    renderAuditLogsTable();
  });

  byId("btnRefreshAuditLogs")?.addEventListener("click", () => loadAuditLogsData());

  byId("btnCloseOverrideModal")?.addEventListener("click", closeOverrideModal);
  byId("btnCancelOverrideModal")?.addEventListener("click", closeOverrideModal);
  byId("overrideAttendanceForm")?.addEventListener("submit", handleSubmitOverride);
  byId("overrideAttendanceModal")?.addEventListener("click", (event) => {
    if (event.target === byId("overrideAttendanceModal")) {
      closeOverrideModal();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !byId("overrideAttendanceModal")?.classList.contains("hidden")) {
      closeOverrideModal();
    }
  });

  showGlobalAlert("");
  try {
    const [sessionsRes, usersRes] = await Promise.all([listSessions(), listUsers()]);
    state.sessions = sessionsRes.sessions || [];
    syncSidebarOfficersDot(usersRes.users || []);
    await loadAttendanceForSelectedSession();
  } catch (error) {
    showGlobalAlert(
      error.message || "Unable to connect to PSITS backend server on port 3000.",
      "error"
    );
  }
}

runOnReady(initAttendanceLogsPage);
