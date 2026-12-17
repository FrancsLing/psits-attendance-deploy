import { createSessionSafe } from "../../services/sessionService.js";
import { formatDateLabel, formatTimeLabel } from "../../utils/formatters.js";

const DEFAULT_ZONE_LOCATION = { lat: 10.718498225774942, lng: 123.81978073606528 };
const DEFAULT_RADIUS = 30;
const DRAFT_KEY = "psits.createSessionDraft";

const previewMapElement = document.getElementById("previewMap");
const previewMapError = document.getElementById("previewMapError");
const zoneRadiusBadge = document.getElementById("zoneRadiusBadge");
const previewMapLabel = document.getElementById("previewMapLabel");
const previewCoordinates = document.getElementById("previewCoordinates");
const summaryTitle = document.getElementById("summaryTitle");
const summaryMeta = document.getElementById("summaryMeta");
const summaryTime = document.getElementById("summaryTime");
const summaryLocation = document.getElementById("summaryLocation");
const summaryLate = document.getElementById("summaryLate");
const previewMessage = document.getElementById("previewMessage");
const publishSessionBtn = document.getElementById("publishSessionBtn");

function readDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "{}");
  } catch {
    return {};
  }
}

function getZoneCoordinates(draft) {
  const lat = Number(draft.latitude);
  const lng = Number(draft.longitude);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return { lat, lng };
  }
  return { ...DEFAULT_ZONE_LOCATION };
}

function getZoneRadius(draft) {
  const radius = Number(draft.radius);
  return Number.isFinite(radius) && radius > 0 ? radius : DEFAULT_RADIUS;
}

function renderSummary(draft, zoneCoordinates, radiusMeters) {
  const titleText = String(draft.title || "").trim();
  const audienceText = String(draft.audience || "").trim() || "All BSIT Students";
  const locationText = String(draft.locationName || "").trim();
  const startLabel = formatTimeLabel(draft.startTime);
  const endLabel = formatTimeLabel(draft.endTime);
  const lateLabel = formatTimeLabel(draft.lateTime);

  summaryTitle.textContent = titleText || "Session details not set";
  summaryMeta.textContent = `${audienceText} \u00b7 ${formatDateLabel(draft.date)}`;
  summaryTime.textContent = startLabel && endLabel ? `${startLabel} \u2013 ${endLabel}` : "Start and end time not set";
  summaryLocation.textContent = locationText ? `${locationText} \u00b7 ${radiusMeters}m` : `Location not set \u00b7 ${radiusMeters}m`;
  summaryLate.textContent = lateLabel ? `Late after ${lateLabel}` : "Late cutoff not set";

  zoneRadiusBadge.textContent = `${radiusMeters}m radius`;
  previewMapLabel.textContent = locationText || "Location not set";
  previewCoordinates.textContent = `${zoneCoordinates.lat.toFixed(6)}, ${zoneCoordinates.lng.toFixed(6)} \u00b7 Shared check-in & check-out geofence`;
}

function initPreviewMap(zoneCoordinates, radiusMeters) {
  if (!window.L) {
    previewMapError.textContent = "The map library could not load. Check your internet connection and reload this page.";
    return;
  }

  const previewMap = window.L.map(previewMapElement, {
    zoomControl: false,
    dragging: false,
    touchZoom: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    keyboard: false
  }).setView(zoneCoordinates, 17);

  window.L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
    maxNativeZoom: 17,
    maxZoom: 19,
    attribution: 'Tiles &copy; <a href="https://www.esri.com/">Esri</a>'
  }).addTo(previewMap);

  const zoneCircle = window.L.circle(zoneCoordinates, {
    radius: radiusMeters,
    color: "#2862ed",
    weight: 1.5,
    fillColor: "#2862ed",
    fillOpacity: 0.14
  }).addTo(previewMap);

  window.L.marker(zoneCoordinates, { draggable: false, keyboard: false }).addTo(previewMap);

  previewMap.fitBounds(zoneCircle.getBounds(), { padding: [24, 24], maxZoom: 17 });

  previewMap.on("tileerror", function () {
    previewMapError.textContent = "Map tiles are unavailable right now. The check-in and check-out zone coordinates are still shown below.";
  });
  previewMap.on("tileload", function () {
    previewMapError.textContent = "";
  });
  previewMapError.textContent = "";

  window.setTimeout(function () {
    previewMap.invalidateSize();
  }, 0);
}

function getMissingDraftStep(draft) {
  if (!draft.title || !draft.date || !draft.startTime || !draft.lateTime || !draft.endTime) {
    return "Complete the session details in Step 01 before publishing.";
  }
  if (!String(draft.locationName || "").trim()) {
    return "Set and name the check-in and check-out zone in Step 02 before publishing.";
  }
  return "";
}

const sessionDraft = readDraft();
const zoneCoordinates = getZoneCoordinates(sessionDraft);
const zoneRadius = getZoneRadius(sessionDraft);

renderSummary(sessionDraft, zoneCoordinates, zoneRadius);
initPreviewMap(zoneCoordinates, zoneRadius);

const missingMessage = getMissingDraftStep(sessionDraft);
if (missingMessage) {
  previewMessage.textContent = missingMessage;
  previewMessage.classList.add("error");
}

publishSessionBtn.addEventListener("click", async function () {
  const currentDraft = readDraft();
  const validationError = getMissingDraftStep(currentDraft);
  if (validationError) {
    previewMessage.textContent = validationError;
    previewMessage.classList.add("error");
    return;
  }

  const coords = getZoneCoordinates(currentDraft);
  const radius = getZoneRadius(currentDraft);

  publishSessionBtn.disabled = true;
  publishSessionBtn.textContent = "Publishing...";
  previewMessage.textContent = "";
  previewMessage.classList.remove("error");

  try {
    const { ok, data } = await createSessionSafe({
      title: currentDraft.title,
      audience: String(currentDraft.audience || "").trim() || "All BSIT Students",
      date: currentDraft.date,
      startTime: currentDraft.startTime,
      lateTime: currentDraft.lateTime,
      endTime: currentDraft.endTime,
      locationName: currentDraft.locationName,
      latitude: coords.lat,
      longitude: coords.lng,
      radius
    });

    if (!ok || !data?.session?.id) {
      previewMessage.textContent = data?.message || "Could not publish session.";
      previewMessage.classList.add("error");
      return;
    }

    sessionStorage.removeItem(DRAFT_KEY);
    window.location.href = `./open_session_mobile.html?sessionId=${encodeURIComponent(data.session.id)}&published=1`;
  } catch {
    previewMessage.textContent = "Cannot reach the mock database server. Make sure 'node src/server.js' is running in app/backend.";
    previewMessage.classList.add("error");
  } finally {
    publishSessionBtn.disabled = false;
    publishSessionBtn.textContent = "Publish & Open Session";
  }
});
