import { apiRequest } from "../services/apiClient.js";
import { requireAuth, logoutUser, showToast } from "../components/ui.js";
import { getCurrentCoordinates, calculateDistanceMeters } from "../utils/location.js";

const $ = (id) => document.getElementById(id);

let currentUser = null;
let activeEvents = [];
let selectedEvent = null;
let currentCoords = null;
let historyRecords = [];
let currentRecord = null;
let busy = false;
let toastTimer;

const eventTitle = $("session-title");
const timeInButton = $("btn-time-in");
const timeOutButton = $("btn-time-out");
const locationCard = $("location-card");
const timeoutModal = $("modal-timeout");

function notify(message, type = "success") {
  const toast = $("toast");
  toast.textContent = message;
  toast.className = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 3500);
  try { showToast(message, type); } catch (_) {}
}

function handleError(error, fallback) {
  console.error("[Student Home]", error);
  notify(error?.name === "TypeError"
    ? "Server unreachable. Please check your connection."
    : (error?.message || fallback), "error");
}

function sameId(a, b) { return String(a ?? "") === String(b ?? ""); }

function findRecord(eventId) {
  return historyRecords.find((record) => sameId(record.eventId, eventId)) || null;
}

function distanceToEvent(event, coords) {
  if (!event || !coords) return Infinity;
  const values = [
    Number(coords.latitude), Number(coords.longitude),
    Number(event.latitude), Number(event.longitude)
  ];
  if (!values.every(Number.isFinite)) return Infinity;
  return calculateDistanceMeters(values[0], values[1], values[2], values[3]);
}

function isInside(event = selectedEvent, coords = currentCoords) {
  const radius = Number(event?.radiusMeters);
  const distance = distanceToEvent(event, coords);
  return Number.isFinite(radius) && radius >= 0 && Number.isFinite(distance) && distance <= radius;
}

function updateSessionCard() {
  if (!selectedEvent) {
    eventTitle.textContent = "No active session right now";
    $("session-open-badge").classList.add("hidden");
    $("session-date").textContent = "";
    $("session-section").textContent = "Please check again later.";
    $("session-schedule").textContent = "No schedule available";
    $("session-extra").textContent = "";
    return;
  }

  $("session-open-badge").classList.remove("hidden");
  eventTitle.textContent = selectedEvent.title || "PSITS Event";
  $("session-date").textContent = String(selectedEvent.eventDate || "").toUpperCase();
  $("session-section").textContent = selectedEvent.sectionName || selectedEvent.section || selectedEvent.venueName || "PSITS Event";
  $("session-schedule").textContent = selectedEvent.startTime && selectedEvent.endTime
    ? `${selectedEvent.startTime} – ${selectedEvent.endTime}`
    : "Schedule not provided";
  $("session-extra").textContent = selectedEvent.venueName ? selectedEvent.venueName : "";
}

function updateLocationCard() {
  if (!selectedEvent) {
    locationCard.className = "location-card pending";
    $("location-state").textContent = "UNAVAILABLE";
    $("location-title").textContent = "No active session";
    $("location-detail").textContent = "Location verification will be available when a session is open.";
    $("btn-enable-location").textContent = "Location unavailable";
    return;
  }

  if (!currentCoords) {
    locationCard.className = "location-card pending";
    $("location-state").textContent = "NOT VERIFIED";
    $("location-title").textContent = "Enable your location";
    $("location-detail").textContent = "Allow location access to confirm that you are near the event venue.";
    $("btn-enable-location").textContent = "Verify my location";
    return;
  }

  const distance = distanceToEvent(selectedEvent, currentCoords);
  const radius = Number(selectedEvent.radiusMeters);
  if (!Number.isFinite(distance) || !Number.isFinite(radius)) {
    locationCard.className = "location-card outside";
    $("location-state").textContent = "UNAVAILABLE";
    $("location-title").textContent = "Event location unavailable";
    $("location-detail").textContent = "Please contact a PSITS Officer to verify the event location.";
    $("btn-enable-location").textContent = "Try again";
    return;
  }

  const inside = distance <= radius;
  locationCard.className = `location-card ${inside ? "" : "outside"}`;
  $("location-state").textContent = inside ? "VERIFIED" : "OUTSIDE ZONE";
  $("location-title").textContent = inside
    ? `Inside ${selectedEvent.venueName || "event venue"} • ${Math.round(distance)}m away`
    : `You are not at the location • ${Math.round(distance)}m away`;
  $("location-detail").textContent = inside
    ? `Perfect! You are within the ${radius}m permitted zone.`
    : `You must be within ${radius}m of the event location to record attendance.`;
  $("btn-enable-location").textContent = "Refresh location";
}

function updateAttendanceUI() {
  currentRecord = selectedEvent ? findRecord(selectedEvent.id) : null;
  const completed = Boolean(currentRecord?.timeOut);
  const timedIn = Boolean(currentRecord && !currentRecord.timeOut);
  const canAttend = Boolean(selectedEvent && currentCoords && isInside());

  $("record-status").classList.toggle("hidden", !currentRecord);
  $("record-time-in").textContent = currentRecord?.timeIn || "—";
  $("record-time-out").textContent = currentRecord?.timeOut || "Not yet recorded";

  $("attendance-heading").textContent = completed
    ? "Your attendance is complete."
    : timedIn ? "You're checked in." : "Your attendance starts here.";
  $("attendance-instruction").textContent = completed
    ? "You have successfully completed attendance for this session."
    : timedIn
      ? "Your Time In is recorded. Stay inside the permitted zone and enter the 4-digit code to Time Out."
      : `Stay inside the ${selectedEvent?.radiusMeters ?? 30}m zone to check in. Time-out unlocks after a successful time-in.`;

  timeInButton.classList.toggle("hidden", completed);
  timeOutButton.classList.toggle("hidden", completed);
  $("btn-done").classList.toggle("hidden", !completed);

  timeInButton.disabled = busy || !canAttend || timedIn;
  timeOutButton.disabled = busy || !canAttend || !timedIn;
  timeOutButton.textContent = "Time Out";

  $("btn-done").onclick = () => showCompletion();
}

function updateUI() {
  updateSessionCard();
  updateLocationCard();
  updateAttendanceUI();
}

function showCompletion() {
  if (!currentRecord) return;
  $("complete-event").textContent = selectedEvent?.title || currentRecord.eventTitle || "PSITS Event";
  $("complete-time-in").textContent = currentRecord.timeIn || "—";
  $("complete-time-out").textContent = currentRecord.timeOut || "—";
  $("complete-status").textContent = currentRecord.status || "Present";
  $("complete-screen").classList.remove("hidden");
}

async function loadEvents() {
  const result = await apiRequest("/events/active");
  activeEvents = Array.isArray(result?.events) ? result.events : [];
  selectedEvent = activeEvents[0] || null;
}

async function loadHistory() {
  const result = await apiRequest("/attendance/my-history");
  historyRecords = Array.isArray(result?.records) ? result.records : [];
}

async function refreshData() {
  await Promise.all([loadEvents(), loadHistory()]);
  updateUI();
}

async function init() {
  try {
    currentUser = await requireAuth(["STUDENT"]);
    if (!currentUser) return;

    const firstName = (currentUser.fullName || "Student").trim().split(/\s+/)[0];
    $("student-greeting").textContent = `Hi, ${firstName}.`;
    const section = currentUser.section || currentUser.sectionName || "Student";
    const memberId = currentUser.studentId || currentUser.memberId || "—";
    $("student-profile-line").textContent = `${section} / Member ID ${memberId}`;

    await refreshData();
  } catch (error) {
    handleError(error, "Unable to load your student home screen.");
    eventTitle.textContent = "Unable to load active session";
    updateLocationCard();
    updateAttendanceUI();
  }
}

$("btn-logout").addEventListener("click", () => logoutUser());

$("btn-enable-location").addEventListener("click", async () => {
  if (!selectedEvent) return notify("There is no active session.", "error");
  const button = $("btn-enable-location");
  const oldText = button.textContent;
  button.disabled = true;
  button.textContent = "Checking location...";
  try {
    currentCoords = await getCurrentCoordinates();
    updateUI();
    if (isInside()) notify("Location verified. You are inside the permitted zone.");
    else notify("You are outside the permitted zone.", "warning");
  } catch (error) {
    handleError(error, "Could not get your location. Check your device permissions.");
  } finally {
    button.disabled = false;
    button.textContent = oldText;
    updateLocationCard();
  }
});

timeInButton.addEventListener("click", async () => {
  if (busy || !selectedEvent) return;
  const event = selectedEvent;
  busy = true;
  timeInButton.textContent = "Checking in...";
  updateAttendanceUI();

  try {
    const coords = await getCurrentCoordinates();
    currentCoords = coords;
    updateLocationCard();
    if (!isInside(event, coords)) throw new Error("You are outside the permitted event radius. Move closer to the venue.");

    const response = await apiRequest("/attendance/time-in", {
      method: "POST",
      body: JSON.stringify({
        eventId: event.id,
        latitude: coords.latitude,
        longitude: coords.longitude
      })
    });
    notify(response?.record?.status
      ? `Time In recorded • ${response.record.status}`
      : "Time In recorded successfully.");
    await loadHistory();
  } catch (error) {
    handleError(error, "Unable to record Time In.");
  } finally {
    busy = false;
    timeInButton.textContent = "Time In";
    updateUI();
  }
});

function openTimeoutModal() {
  if (!currentRecord || currentRecord.timeOut) return;
  if (!isInside()) return notify("Verify your location and stay within the permitted zone first.", "error");
  $("timeout-code-input").value = "";
  timeoutModal.classList.remove("hidden");
  $("timeout-code-input").focus();
}
function closeTimeoutModal() {
  timeoutModal.classList.add("hidden");
  $("timeout-code-input").value = "";
}
timeOutButton.addEventListener("click", openTimeoutModal);
$("cancel-timeout").addEventListener("click", closeTimeoutModal);
$("close-timeout").addEventListener("click", closeTimeoutModal);
timeoutModal.addEventListener("click", (event) => {
  if (event.target === timeoutModal && !busy) closeTimeoutModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !timeoutModal.classList.contains("hidden") && !busy) closeTimeoutModal();
  if (event.key === "Enter" && !timeoutModal.classList.contains("hidden")) $("confirm-timeout").click();
});

$("timeout-code-input").addEventListener("input", (event) => {
  event.target.value = event.target.value.replace(/\D/g, "").slice(0, 4);
});

$("confirm-timeout").addEventListener("click", async () => {
  if (busy || !selectedEvent) return;
  const code = $("timeout-code-input").value.trim();
  if (!/^\d{4}$/.test(code)) {
    $("code-help").textContent = "Please enter the complete 4-digit code.";
    $("code-help").style.color = "#B91C1C";
    return;
  }

  const event = selectedEvent;
  const button = $("confirm-timeout");
  busy = true;
  button.disabled = true;
  button.textContent = "Verifying...";
  try {
    const coords = await getCurrentCoordinates();
    currentCoords = coords;
    updateLocationCard();
    if (!isInside(event, coords)) throw new Error("You are outside the permitted event radius. Time Out was not submitted.");

    const response = await apiRequest("/attendance/time-out", {
      method: "POST",
      body: JSON.stringify({
        eventId: event.id,
        code,
        latitude: coords.latitude,
        longitude: coords.longitude
      })
    });
    closeTimeoutModal();
    notify("Time Out recorded successfully.");
    await loadHistory();
    updateUI();
    showCompletion();
  } catch (error) {
    handleError(error, "Unable to record Time Out.");
  } finally {
    busy = false;
    button.disabled = false;
    button.textContent = "Verify & Time Out";
    updateUI();
  }
});

$("close-completion").addEventListener("click", () => {
  $("complete-screen").classList.add("hidden");
});

init();
