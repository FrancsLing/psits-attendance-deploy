import { bindPasswordToggles, setStatusMessage } from "../components/ui.js";
import { registerStudentAccount } from "../services/authService.js";
import {
  getLoginPageUrl,
  normalizeFullName,
  validateConfirmPasswordValue,
  validateEmailValue,
  validateFullNameValue,
  validatePasswordValue,
  validateSectionValue,
  validateStudentIdValue
} from "../utils/registration.js";

const form = document.getElementById("registrationForm");
const fullNameInput = document.getElementById("fullName");
const studentIdInput = document.getElementById("studentId");
const sectionInput = document.getElementById("section");
const emailInput = document.getElementById("schoolEmail");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");
const formMessage = document.getElementById("formMessage");
const submitButton = form?.querySelector(".submit-button");

const fields = [
  {
    input: fullNameInput,
    error: document.getElementById("fullName-error"),
    validate: () => validateFullNameValue(fullNameInput?.value)
  },
  {
    input: studentIdInput,
    error: document.getElementById("studentId-error"),
    validate: () => validateStudentIdValue(studentIdInput?.value)
  },
  {
    input: sectionInput,
    error: document.getElementById("section-error"),
    validate: () => validateSectionValue(sectionInput?.value)
  },
  {
    input: emailInput,
    error: document.getElementById("schoolEmail-error"),
    validate: () => validateEmailValue(emailInput?.value, Boolean(emailInput?.validity?.typeMismatch))
  },
  {
    input: passwordInput,
    error: document.getElementById("password-error"),
    validate: () => validatePasswordValue(passwordInput?.value)
  },
  {
    input: confirmPasswordInput,
    error: document.getElementById("confirmPassword-error"),
    validate: () => validateConfirmPasswordValue(confirmPasswordInput?.value, passwordInput?.value)
  }
];

function runFieldValidation(field) {
  if (!field.input || !field.error) return true;
  const message = field.validate();
  field.input.setAttribute("aria-invalid", message ? "true" : "false");
  field.error.textContent = message;
  return !message;
}

if (form) {
  bindPasswordToggles(form);

  const confirmField = fields[5];
  for (const field of fields) {
    if (!field.input) continue;
    field.input.addEventListener("input", () => {
      runFieldValidation(field);
      setStatusMessage(formMessage, "");
      if (field.input === passwordInput && confirmPasswordInput?.value) {
        runFieldValidation(confirmField);
      }
    });
    field.input.addEventListener("change", () => runFieldValidation(field));
    field.input.addEventListener("blur", () => runFieldValidation(field));
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatusMessage(formMessage, "");

    const isValid = fields.map(runFieldValidation).every(Boolean);
    if (!isValid) {
      fields.find(({ input }) => input?.getAttribute("aria-invalid") === "true")?.input?.focus();
      return;
    }

    const normalizedName = normalizeFullName(fullNameInput?.value);
    if (fullNameInput) fullNameInput.value = normalizedName;

    const defaultSubmitLabel = submitButton?.textContent || "Create Account";
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Creating account...";
    }

    try {
      const { ok, data } = await registerStudentAccount({
        fullName: normalizedName,
        studentId: studentIdInput?.value,
        section: sectionInput?.value,
        email: emailInput?.value,
        password: passwordInput?.value
      });

      if (!ok) {
        setStatusMessage(formMessage, data?.message || "Could not create account.", "error");
        return;
      }

      window.location.href = getLoginPageUrl("?registered=1");
    } catch {
      setStatusMessage(
        formMessage,
        "Cannot reach the mock database server. Make sure 'node src/server.js' is running in app/backend.",
        "error"
      );
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = defaultSubmitLabel;
      }
    }
  });
}
