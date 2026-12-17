import { listUsers, updateUserRole } from "../../services/userService.js";
import {
  byId,
  initAdminShell,
  redirectToLogin,
  runOnReady,
  setInlineMessage,
  showGlobalAlert,
  syncSidebarOfficersDot
} from "./admin-shared.js";

const state = {
  session: null,
  users: [],
  matchedStudent: null
};

function updateMatchingReviewText() {
  const user = state.matchedStudent;
  if (!user) return;
  const position = byId("officerPositionSelect").value || "PSITS Officer";
  byId("matchingReviewText").textContent =
    `${user.fullName} will be added as a PSITS officer with the position of ${position}. They will still be able to Time In & Time Out.`;
}

function renderMatchedStudentCard(user) {
  state.matchedStudent = user;
  const card = byId("matchingStudentCard");
  if (!user) {
    card.classList.add("hidden");
    return;
  }

  const isOfficer = String(user.role || "").toLowerCase() === "admin";
  const badge = byId("matchingAccountBadge");
  badge.textContent = isOfficer ? "Already an officer" : "Account found";
  badge.className = `badge-pill ${isOfficer ? "badge-blue" : "badge-success"}`;

  byId("matchingStudentName").textContent = user.fullName || "Unnamed student";
  byId("matchingStudentId").textContent = user.studentId || "\u2014";
  byId("matchingStudentSection").textContent = user.section || "BSIT";
  byId("matchingStudentRole").textContent = isOfficer
    ? `Officer (${user.position || "PSITS Officer"})`
    : "Student";

  if (user.position) {
    const selectEl = byId("officerPositionSelect");
    const hasOption = Array.from(selectEl.options).some((opt) => opt.value === user.position);
    if (hasOption) {
      selectEl.value = user.position;
    }
  }

  byId("btnConfirmAddOfficer").textContent = isOfficer ? "Update position \u2192" : "Add officer \u2192";
  updateMatchingReviewText();
  card.classList.remove("hidden");
}

function renderCurrentOfficersList() {
  const container = byId("currentOfficersList");
  if (!container) return;

  syncSidebarOfficersDot(state.users);
  const officers = state.users.filter((u) => String(u.role || "").toLowerCase() === "admin");

  container.replaceChildren();
  if (!officers.length) {
    const empty = document.createElement("p");
    empty.className = "muted-sub";
    empty.textContent = "No officers found.";
    container.appendChild(empty);
    return;
  }

  const actingId = state.session?.user?.id || "";

  for (const officer of officers) {
    const row = document.createElement("div");
    row.className = "officer-row";

    const info = document.createElement("div");
    info.className = "officer-row-info";

    const nameEl = document.createElement("strong");
    nameEl.textContent = officer.fullName || "PSITS Officer";

    const metaEl = document.createElement("span");
    metaEl.textContent = `${officer.studentId || "\u2014"} \u2022 ${officer.section || "PSITS"} \u2022 ${officer.email || ""}`;

    info.append(nameEl, metaEl);

    const actions = document.createElement("div");
    actions.className = "officer-row-actions";

    const posBadge = document.createElement("span");
    posBadge.className = "badge-pill badge-blue";
    posBadge.textContent = officer.position || "PSITS Officer";
    actions.appendChild(posBadge);

    if (officer.id !== "admin-1" && officer.id !== actingId) {
      const demoteBtn = document.createElement("button");
      demoteBtn.type = "button";
      demoteBtn.className = "btn-demote-sm";
      demoteBtn.textContent = "Remove officer";
      demoteBtn.addEventListener("click", () => handleDemoteOfficer(officer));
      actions.appendChild(demoteBtn);
    }

    row.append(info, actions);
    container.appendChild(row);
  }
}

async function loadUsersOnly() {
  const data = await listUsers();
  state.users = data.users || [];
  renderCurrentOfficersList();
}

async function handleFindStudent(event) {
  event.preventDefault();
  const query = byId("officerSearchInput").value.trim();
  const msgEl = byId("officerSearchMessage");

  if (!query) {
    setInlineMessage(msgEl, "Enter a student ID number to search.", "error");
    renderMatchedStudentCard(null);
    return;
  }

  try {
    const freshUsers = await listUsers();
    state.users = freshUsers.users || state.users;
  } catch {
    // Keep cached users if network blip
  }

  const normalized = query.toLowerCase();
  const exact = state.users.find(
    (u) => String(u.studentId || "").trim().toLowerCase() === normalized
  );
  const partial =
    exact ||
    state.users.find((u) => {
      const sid = String(u.studentId || "").toLowerCase();
      const name = String(u.fullName || "").toLowerCase();
      return sid.includes(normalized) || name.includes(normalized);
    });

  if (!partial) {
    renderMatchedStudentCard(null);
    setInlineMessage(msgEl, `No registered student account matched "${query}".`, "error");
    return;
  }

  setInlineMessage(msgEl, "");
  renderMatchedStudentCard(partial);
}

async function handleConfirmAddOfficer() {
  const target = state.matchedStudent;
  if (!target) return;

  const actingId = state.session?.user?.id;
  if (!actingId) {
    redirectToLogin();
    return;
  }

  const position = byId("officerPositionSelect").value || "PSITS Officer";
  const btn = byId("btnConfirmAddOfficer");
  const msgEl = byId("officerSearchMessage");
  btn.disabled = true;

  try {
    const result = await updateUserRole(target.id, "admin", position);
    await loadUsersOnly();
    renderMatchedStudentCard(result.user);
    setInlineMessage(
      msgEl,
      result.message || `${target.fullName} updated to ${position}.`,
      "success"
    );
  } catch (error) {
    setInlineMessage(msgEl, error.message || "Unable to update officer access.", "error");
  } finally {
    btn.disabled = false;
  }
}

async function handleDemoteOfficer(officer) {
  const actingId = state.session?.user?.id;
  if (!actingId) {
    redirectToLogin();
    return;
  }

  const msgEl = byId("officerSearchMessage");
  try {
    const result = await updateUserRole(officer.id, "student");
    await loadUsersOnly();
    if (state.matchedStudent?.id === officer.id && result.user) {
      renderMatchedStudentCard(result.user);
    }
    setInlineMessage(msgEl, result.message || `${officer.fullName} changed back to student.`, "success");
  } catch (error) {
    setInlineMessage(msgEl, error.message || "Unable to remove officer role.", "error");
  }
}

async function initAddOfficersPage() {
  const session = initAdminShell();
  if (!session) return;
  state.session = session;

  byId("findStudentForm")?.addEventListener("submit", handleFindStudent);
  byId("officerPositionSelect")?.addEventListener("change", updateMatchingReviewText);
  byId("btnCancelOfficer")?.addEventListener("click", () => {
    renderMatchedStudentCard(null);
    byId("officerSearchInput").value = "";
    setInlineMessage(byId("officerSearchMessage"), "");
  });
  byId("btnConfirmAddOfficer")?.addEventListener("click", handleConfirmAddOfficer);

  showGlobalAlert("");
  try {
    await loadUsersOnly();
  } catch (error) {
    showGlobalAlert(
      error.message || "Unable to connect to PSITS backend server on port 3000.",
      "error"
    );
  }
}

runOnReady(initAddOfficersPage);
