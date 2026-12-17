import { loginAccount } from "../services/authService.js";
import { setSession } from "../utils/session.js";

function showLoginAlert(alertEl, message) {
  if (!alertEl) return;
  if (!message) {
    alertEl.textContent = "";
    alertEl.hidden = true;
    return;
  }
  alertEl.textContent = message;
  alertEl.hidden = false;
}

function bindToggleButton(toggleBtn, passwordInput) {
  if (!toggleBtn || !passwordInput) return;
  toggleBtn.addEventListener("click", () => {
    const isVisible = passwordInput.type === "text";
    passwordInput.type = isVisible ? "password" : "text";
    toggleBtn.setAttribute("aria-pressed", String(!isVisible));
    toggleBtn.setAttribute("aria-label", isVisible ? "Show password" : "Hide password");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");

  if (loginForm) {
    const identifier =
      document.getElementById("identifier") || document.getElementById("loginIdentifier");
    const password =
      document.getElementById("password") || document.getElementById("loginPassword");
    const passwordToggle =
      document.getElementById("passwordToggle") ||
      document.querySelector('[data-toggle-password="loginPassword"]');
    const loginAlert = document.getElementById("loginAlert");
    const submitBtn =
      document.getElementById("loginButton") || loginForm.querySelector('button[type="submit"]');

    if (identifier) {
      identifier.addEventListener("input", () => {
        identifier.setCustomValidity("");
        showLoginAlert(loginAlert, "");
      });
    }

    if (password) {
      password.addEventListener("input", () => {
        password.setCustomValidity("");
        showLoginAlert(loginAlert, "");
      });
    }

    bindToggleButton(passwordToggle, password);

    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!identifier || !password) return;

      const value = identifier.value.trim();
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      const isStudentId = /^[0-9]{7}$/.test(value);

      if (!isEmail && !isStudentId) {
        const msg = "Enter a valid email address or 7-digit Student ID.";
        identifier.setCustomValidity(msg);
        identifier.reportValidity();
        showLoginAlert(loginAlert, msg);
        return;
      }

      if (password.value.length < 8) {
        const msg = "Password must be at least 8 characters.";
        password.setCustomValidity(msg);
        password.reportValidity();
        showLoginAlert(loginAlert, msg);
        return;
      }

      identifier.value = value;
      showLoginAlert(loginAlert, "");

      const originalLabel = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Signing in...";
      }

      try {
        const { ok, status, data } = await loginAccount({
          identifier: value,
          password: password.value
        });
        if (!ok) {
          throw new Error(data?.message || `Sign in failed (${status}).`);
        }

        setSession({ token: data.token, user: data.user });

        if (String(data.user?.role || "").toLowerCase() === "admin") {
          const isMobile = Boolean(window.matchMedia?.("(max-width: 767px)").matches);
          window.location.href = isMobile
            ? "./mobile/admin_home_mobile.html"
            : "./desktop/admin_dashboard.html";
        } else {
          window.location.href = "./studentdashboard.html";
        }
      } catch (error) {
        showLoginAlert(loginAlert, error?.message || "Sign in failed.");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalLabel;
        }
      }
    });
  }

  const registerForm = document.getElementById("registerForm");
  if (registerForm) {
    const fullName = registerForm.querySelector("#fullname");

    if (fullName) {
      fullName.addEventListener("input", () => {
        fullName.setCustomValidity("");
      });
    }

    registerForm.addEventListener("submit", (event) => {
      event.preventDefault();

      if (fullName) {
        fullName.value = fullName.value.trim().replace(/\s+/g, " ");
        fullName.setCustomValidity(fullName.value ? "" : "Enter your full name.");

        if (!fullName.value) {
          fullName.reportValidity();
          return;
        }
      }

      window.location.href = "student_login.html?registered=1";
    });
  }
});
