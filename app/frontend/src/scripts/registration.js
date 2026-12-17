const SECTION_OPTIONS = Array.from({ length: 4 }, (_, yearIndex) =>
  Array.from({ length: 6 }, (_, sectionIndex) => `BSIT ${yearIndex + 1}${String.fromCharCode(65 + sectionIndex)}`)
).flat();
const STUDENT_ID_PATTERN = /^\d{4}-\d{4}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_PATTERN = /^(?=.*\d).{8,}$/;

const form = document.querySelector("#registration-form");
const fullNameInput = document.querySelector("#full-name");
const studentIdInput = document.querySelector("#student-id");
const sectionInput = document.querySelector("#section");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const confirmPasswordInput = document.querySelector("#confirm-password");
const formMessage = document.querySelector("#form-message");

const fields = [
  { input: fullNameInput, error: document.querySelector("#full-name-error"), validate: validateFullName },
  { input: studentIdInput, error: document.querySelector("#student-id-error"), validate: validateStudentId },
  { input: sectionInput, error: document.querySelector("#section-error"), validate: validateSection },
  { input: emailInput, error: document.querySelector("#email-error"), validate: validateEmail },
  { input: passwordInput, error: document.querySelector("#password-error"), validate: validatePassword },
  { input: confirmPasswordInput, error: document.querySelector("#confirm-password-error"), validate: validateConfirmPassword },
];

for (const section of SECTION_OPTIONS) {
  if (Array.from(sectionInput.options).some((option) => option.value === section)) {
    continue;
  }

  const option = document.createElement("option");
  option.value = section;
  option.textContent = section;
  sectionInput.append(option);
}

function setFieldError(input, errorElement, message) {
  input.setAttribute("aria-invalid", message ? "true" : "false");
  errorElement.textContent = message;
  return !message;
}

function validateFullName() {
  const value = fullNameInput.value.trim();
  const message = value.length < 2
    ? "Enter your full name."
    : value.length > 100
      ? "Full name must be 100 characters or fewer."
      : "";
  return setFieldError(fullNameInput, document.querySelector("#full-name-error"), message);
}

function validateStudentId() {
  const value = studentIdInput.value.trim();
  const message = !value
    ? "Enter your Student ID."
    : !STUDENT_ID_PATTERN.test(value)
      ? "Use the format 2024-0318 (4 digits, hyphen, 4 digits)."
      : "";
  return setFieldError(studentIdInput, document.querySelector("#student-id-error"), message);
}

function validateSection() {
  const message = SECTION_OPTIONS.includes(sectionInput.value) ? "" : "Select your BSIT section.";
  return setFieldError(sectionInput, document.querySelector("#section-error"), message);
}

function validateEmail() {
  const value = emailInput.value.trim();
  let message = "";
  if (!value) {
    message = "Enter your email.";
  } else if (!EMAIL_PATTERN.test(value) || emailInput.validity.typeMismatch) {
    message = "Enter a valid email address.";
  }
  return setFieldError(emailInput, document.querySelector("#email-error"), message);
}

function validatePassword() {
  const value = passwordInput.value;
  const message = !value
    ? "Create a password."
    : !PASSWORD_PATTERN.test(value)
      ? "Use at least 8 characters and include at least one number."
      : "";
  return setFieldError(passwordInput, document.querySelector("#password-error"), message);
}

function validateConfirmPassword() {
  const message = !confirmPasswordInput.value
    ? "Confirm your password."
    : confirmPasswordInput.value !== passwordInput.value
      ? "Passwords do not match."
      : "";
  return setFieldError(confirmPasswordInput, document.querySelector("#confirm-password-error"), message);
}

for (const { input, validate } of fields) {
  input.addEventListener("input", () => {
    validate();
    formMessage.textContent = "";
    if (input === passwordInput && confirmPasswordInput.value) {
      validateConfirmPassword();
    }
  });
  input.addEventListener("change", validate);
  input.addEventListener("blur", validate);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  formMessage.textContent = "";

  const isValid = fields.map(({ validate }) => validate()).every(Boolean);
  if (!isValid) {
    fields.find(({ input }) => input.getAttribute("aria-invalid") === "true")?.input.focus();
    return;
  }

  formMessage.textContent = "Your details are valid, but registration is not being saved yet.";
});