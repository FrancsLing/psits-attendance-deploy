/**
 * Format an ISO YYYY-MM-DD string as DD MMM YYYY (en-GB).
 */
export function formatDateLabel(dateValue) {
  if (!dateValue) return "Date not set";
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
 * Format an ISO YYYY-MM-DD string as Mon D, YYYY (en-US).
 */
export function formatPrettyDate(isoDate) {
  if (!isoDate) return "\u2014";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

/**
 * Format a 24-hour HH:MM string as 08:00 AM (2-digit hour).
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
 * Format a 24-hour HH:MM string as 8:00 AM (compact hour for desktop cards).
 */
export function formatTime12(time24) {
  if (!time24 || !String(time24).includes(":")) return "\u2014";
  const parts = String(time24).split(":");
  const hourNum = Number.parseInt(parts[0], 10);
  const minStr = parts[1] || "00";
  if (Number.isNaN(hourNum)) return time24;
  const suffix = hourNum >= 12 ? "PM" : "AM";
  const hour12 = hourNum % 12 === 0 ? 12 : hourNum % 12;
  return `${hour12}:${minStr} ${suffix}`;
}

/**
 * Format either an ISO timestamp or HH:MM time string for table cells.
 */
export function formatDateTimeCell(value) {
  if (!value) return "\u2014";
  const str = String(value).trim();
  if (/^\d{2}:\d{2}$/.test(str)) {
    return formatTimeLabel(str);
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  return parsed.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

/**
 * Format remaining seconds as MM:SS.
 */
export function formatCountdownMMSS(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}
