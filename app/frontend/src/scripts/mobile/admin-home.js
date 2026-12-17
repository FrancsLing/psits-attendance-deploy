import { clearSession, getSession } from "../../utils/session.js";

const adminGreeting = document.getElementById("adminGreeting");
const signOutBtn = document.getElementById("signOutBtn");

const session = getSession();
if (adminGreeting && session?.user?.fullName) {
  adminGreeting.textContent = `Welcome, ${session.user.fullName}`;
}

if (signOutBtn) {
  signOutBtn.addEventListener("click", function () {
    clearSession();
    window.location.href = "../../../index.html?page=login";
  });
}
