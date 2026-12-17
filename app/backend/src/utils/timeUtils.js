/**
 * Format an ISO date string (YYYY-MM-DD) for student display.
 */
export function formatDateLabel(dateValue) {
  if (!dateValue) return "";
  const parts = String(dateValue).split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return String(dateValue);
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  return dateObj.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

/**
 * Format a 24-hour time string (HH:MM) as 12-hour AM/PM display text.
 */
export function formatTimeLabel(timeValue) {
  if (!timeValue || !String(timeValue).includes(":")) return "";
  const [hoursText, minutesText] = String(timeValue).split(":");
  const hours = Number(hoursText);
  const minutes = Number(minutesText);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return String(timeValue);
  const period = hours >= 12 ? "PM" : "AM";
  const twelveHour = hours % 12 || 12;
  return `${String(twelveHour).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`;
}

/**
 * Return the current local wall-clock time as HH:MM.
 */
export function getCurrentHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}