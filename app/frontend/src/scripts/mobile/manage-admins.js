import { setStatusMessage } from "../../components/ui.js";
import {
  createAdminAccount,
  listUsersSafe,
  updateUserRoleSafe
} from "../../services/userService.js";
import { getActingAdmin } from "../../utils/session.js";

const tabPromote = document.getElementById("tabPromote");
const tabAdd = document.getElementById("tabAdd");
const promotePanel = document.getElementById("promotePanel");
const addAdminPanel = document.getElementById("addAdminPanel");
const adminActionStatus = document.getElementById("adminActionStatus");
const userSearchInput = document.getElementById("userSearchInput");
const roleFilterChips = document.getElementById("roleFilterChips");
const userList = document.getElementById("userList");
const addAdminForm = document.getElementById("addAdminForm");
const adminFullName = document.getElementById("adminFullName");
const adminStudentId = document.getElementById("adminStudentId");
const adminEmail = document.getElementById("adminEmail");
const adminPassword = document.getElementById("adminPassword");
const createAdminBtn = document.getElementById("createAdminBtn");

let allUsers = [];
let activeRoleFilter = "all";
let busy = false;

function setStatus(text, type = "") {
  setStatusMessage(adminActionStatus, text, type);
}

function switchTab(mode) {
  const showPromote = mode === "promote";
  tabPromote.classList.toggle("active", showPromote);
  tabPromote.setAttribute("aria-selected", String(showPromote));
  tabAdd.classList.toggle("active", !showPromote);
  tabAdd.setAttribute("aria-selected", String(!showPromote));
  promotePanel.hidden = !showPromote;
  addAdminPanel.hidden = showPromote;
}

function buildUserCard(user, actingAdmin) {
  const card = document.createElement("article");
  card.className = "user-card";

  const top = document.createElement("div");
  top.className = "user-top";

  const info = document.createElement("div");
  const name = document.createElement("h2");
  name.className = "user-name";
  name.textContent = user.fullName || "Unnamed user";

  const isAdmin = String(user.role || "").toLowerCase() === "admin";
  const metaParts = [user.studentId, user.section].filter(Boolean);
  if (isAdmin && (user.canAttend || (user.section && String(user.section).toUpperCase() !== "ADMIN"))) {
    metaParts.push("Can Time In/Out");
  }
  const meta = document.createElement("p");
  meta.className = "user-meta";
  meta.textContent = metaParts.join(" \u00b7 ") || "No ID";

  const email = document.createElement("p");
  email.className = "user-email";
  email.textContent = user.email || "";

  info.appendChild(name);
  info.appendChild(meta);
  info.appendChild(email);

  const rolePill = document.createElement("span");
  rolePill.className = isAdmin ? "role-pill role-admin" : "role-pill role-student";
  rolePill.textContent = isAdmin ? "Admin" : "Student";

  top.appendChild(info);
  top.appendChild(rolePill);

  const actions = document.createElement("div");
  actions.className = "user-actions";

  if (!isAdmin) {
    const promoteBtn = document.createElement("button");
    promoteBtn.type = "button";
    promoteBtn.className = "promote-btn";
    promoteBtn.textContent = "Promote to Admin";
    promoteBtn.disabled = busy || !actingAdmin;
    promoteBtn.addEventListener("click", () => updateRole(user.id, "admin"));
    actions.appendChild(promoteBtn);
  } else if (user.id === "admin-1" || (actingAdmin && user.id === actingAdmin.id)) {
    const label = document.createElement("span");
    label.className = "protected-label";
    label.textContent = actingAdmin && user.id === actingAdmin.id ? "You" : "Protected";
    actions.appendChild(label);
  } else {
    const demoteBtn = document.createElement("button");
    demoteBtn.type = "button";
    demoteBtn.className = "demote-btn";
    demoteBtn.textContent = "Demote to Student";
    demoteBtn.disabled = busy || !actingAdmin;
    demoteBtn.addEventListener("click", () => updateRole(user.id, "student"));
    actions.appendChild(demoteBtn);
  }

  card.appendChild(top);
  card.appendChild(actions);
  return card;
}

function renderUsers() {
  const actingAdmin = getActingAdmin();
  const query = String(userSearchInput.value || "").trim().toLowerCase();

  const filtered = allUsers.filter((user) => {
    const role = String(user.role || "student").toLowerCase();
    if (activeRoleFilter !== "all" && role !== activeRoleFilter) {
      return false;
    }
    if (!query) return true;
    const haystack = [user.fullName, user.studentId, user.email, user.section]
      .map((val) => String(val || "").toLowerCase())
      .join(" ");
    return haystack.includes(query);
  });

  userList.textContent = "";
  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = allUsers.length === 0
      ? "No registered accounts yet."
      : "No matching accounts found.";
    userList.appendChild(empty);
    return;
  }

  for (const user of filtered) {
    userList.appendChild(buildUserCard(user, actingAdmin));
  }
}

async function loadUsers() {
  try {
    const { ok, data } = await listUsersSafe();
    if (!ok) {
      throw new Error(data?.message || "Unable to load users.");
    }
    allUsers = Array.isArray(data?.users) ? data.users : [];
    renderUsers();
  } catch {
    userList.textContent = "";
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "Cannot load users. Make sure 'node src/server.js' is running in app/backend.";
    userList.appendChild(empty);
  }
}

async function updateRole(userId, nextRole) {
  if (busy) return;
  if (!getActingAdmin()) {
    setStatus("Sign in with an admin account to change user roles.", "error");
    return;
  }

  busy = true;
  renderUsers();
  setStatus("");

  try {
    const { ok, data } = await updateUserRoleSafe(userId, nextRole);
    if (!ok) {
      const msg = data?.message === "Route not found."
        ? "Route not found. Stop and restart 'node src/server.js' (or run 'node --watch src/server.js') in app/backend."
        : (data?.message || "Could not update user role.");
      setStatus(msg, "error");
      return;
    }

    setStatus(data?.message || "Role updated.", "success");
    await loadUsers();
  } catch {
    setStatus("Cannot reach the mock database server. Make sure 'node src/server.js' is running in app/backend.", "error");
  } finally {
    busy = false;
    renderUsers();
  }
}

tabPromote.addEventListener("click", () => switchTab("promote"));
tabAdd.addEventListener("click", () => switchTab("add"));
userSearchInput.addEventListener("input", renderUsers);

roleFilterChips.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-role]");
  if (!button) return;

  activeRoleFilter = button.dataset.role || "all";
  const buttons = roleFilterChips.querySelectorAll("button[data-role]");
  for (const chip of buttons) {
    const isActive = chip === button;
    chip.classList.toggle("active", isActive);
    chip.setAttribute("aria-pressed", String(isActive));
  }
  renderUsers();
});

addAdminForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;

  if (!getActingAdmin()) {
    setStatus("Sign in with an admin account to create new admins.", "error");
    return;
  }

  adminFullName.value = adminFullName.value.trim().replace(/\s+/g, " ");
  busy = true;
  createAdminBtn.disabled = true;
  setStatus("");

  try {
    const { ok, data } = await createAdminAccount({
      fullName: adminFullName.value,
      studentId: adminStudentId.value.trim(),
      email: adminEmail.value.trim(),
      password: adminPassword.value
    });

    if (!ok) {
      const msg = data?.message === "Route not found."
        ? "Route not found. Stop and restart 'node src/server.js' (or run 'node --watch src/server.js') in app/backend."
        : (data?.message || "Could not create admin account.");
      setStatus(msg, "error");
      return;
    }

    addAdminForm.reset();
    setStatus(data?.message || "Admin account created.", "success");
    await loadUsers();
    switchTab("promote");
  } catch {
    setStatus("Cannot reach the mock database server. Make sure 'node src/server.js' is running in app/backend.", "error");
  } finally {
    busy = false;
    createAdminBtn.disabled = false;
  }
});

if (!getActingAdmin()) {
  setStatus("Sign in as an admin to promote students or add new admin accounts.", "error");
}
loadUsers();
