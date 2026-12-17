/**
 * Render a 4-digit code into dynamically created `.digit-box` spans inside container.
 */
export function renderDigitBoxes(container, codeValue) {
  if (!container) return;
  const digits = /^\d{4}$/.test(String(codeValue || ""))
    ? String(codeValue).split("")
    : ["-", "-", "-", "-"];

  container.replaceChildren();
  for (const ch of digits) {
    const box = document.createElement("span");
    box.className = "digit-box";
    box.textContent = ch;
    container.appendChild(box);
  }
}

/**
 * Populate 4 existing digit element slots with either digits or fallback dashes.
 */
export function renderFixedCodeDigits(digitElements, codeValue) {
  const chars = /^\d{4}$/.test(String(codeValue || ""))
    ? String(codeValue).split("")
    : ["-", "-", "-", "-"];
  digitElements.forEach((box, idx) => {
    if (box) box.textContent = chars[idx];
  });
}
