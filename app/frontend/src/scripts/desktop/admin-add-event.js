import { createSession } from "../../services/sessionService.js";
import { listUsers } from "../../services/userService.js";
import { formatPrettyDate, formatTime12 } from "../../utils/formatters.js";
import { BSIT_SECTIONS } from "../../utils/registration.js";
import {
  byId,
  initAdminShell,
  runOnReady,
  setInlineMessage,
  syncSidebarOfficersDot
} from "./admin-shared.js";

const DRAFT_KEY = "psits.desktopEventDraft";
const DEFAULT_AUDIENCE = "All BSIT Students";
const CUSTOM_AUDIENCE_VALUE = "__custom__";
const RADIUS_PRESETS = [15, 30, 60, 100];
const DEFAULT_COORDS = {
  lat: 10.718498225774942,
  lng: 123.81978073606528,
  radius: 30
};

const state = {
  wizardStep: 1,
  selectedZoneLocation: { ...DEFAULT_COORDS },
  availableSections: [...BSIT_SECTIONS],
  pendingDraftAudience: "",
  mapInstance: null,
  mapMarker: null,
  mapCircle: null
};

function snapToPresetRadius(radiusMeters) {
  const numeric = Number(radiusMeters);
  if (!Number.isFinite(numeric)) return 30;
  let closest = RADIUS_PRESETS[0];
  let bestDiff = Math.abs(numeric - closest);
  for (const preset of RADIUS_PRESETS) {
    const diff = Math.abs(numeric - preset);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = preset;
    }
  }
  return closest;
}

function normalizeSectionName(section) {
  return String(section || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-");
}

function getSelectedAudience() {
  const selectEl = byId("eventAudienceSelect");
  const customInput = byId("eventAudienceCustomInput");
  if (!selectEl) return DEFAULT_AUDIENCE;
  if (selectEl.value === CUSTOM_AUDIENCE_VALUE) {
    return customInput?.value.trim() || "";
  }
  return selectEl.value || DEFAULT_AUDIENCE;
}

function toggleCustomAudienceInput() {
  const selectEl = byId("eventAudienceSelect");
  const customInput = byId("eventAudienceCustomInput");
  if (!selectEl || !customInput) return;
  const isCustom = selectEl.value === CUSTOM_AUDIENCE_VALUE;
  customInput.classList.toggle("hidden", !isCustom);
}

function applyAudienceValue(audienceValue) {
  const selectEl = byId("eventAudienceSelect");
  const customInput = byId("eventAudienceCustomInput");
  if (!selectEl) return;

  const target = String(audienceValue || "").trim() || DEFAULT_AUDIENCE;
  const hasOption = Array.from(selectEl.options).some((opt) => opt.value === target);
  if (hasOption) {
    selectEl.value = target;
    if (customInput) customInput.value = "";
  } else {
    selectEl.value = CUSTOM_AUDIENCE_VALUE;
    if (customInput) customInput.value = target;
  }
  toggleCustomAudienceInput();
}

function populateAudienceOptions(users = []) {
  const selectEl = byId("eventAudienceSelect");
  if (!selectEl) return;

  const currentSelection = state.pendingDraftAudience || getSelectedAudience() || DEFAULT_AUDIENCE;
  const sectionSet = new Set(BSIT_SECTIONS);
  for (const user of users) {
    const normalized = normalizeSectionName(user.section);
    if (normalized && normalized !== "ADMIN") {
      sectionSet.add(normalized);
    }
  }
  state.availableSections = Array.from(sectionSet).sort((a, b) => a.localeCompare(b));

  selectEl.replaceChildren();
  const allOpt = document.createElement("option");
  allOpt.value = DEFAULT_AUDIENCE;
  allOpt.textContent = DEFAULT_AUDIENCE;
  selectEl.appendChild(allOpt);

  for (const section of state.availableSections) {
    const opt = document.createElement("option");
    opt.value = section;
    opt.textContent = section;
    selectEl.appendChild(opt);
  }

  const customOpt = document.createElement("option");
  customOpt.value = CUSTOM_AUDIENCE_VALUE;
  customOpt.textContent = "Custom section...";
  selectEl.appendChild(customOpt);

  applyAudienceValue(currentSelection);
  state.pendingDraftAudience = "";
}

function updateLivePreview() {
  const titleVal = byId("eventTitleInput")?.value.trim() || "Untitled Campus Event";
  const audienceVal = getSelectedAudience() || DEFAULT_AUDIENCE;
  const dateVal = byId("eventDateInput")?.value || "";
  const startVal = byId("eventStartTimeInput")?.value || "";
  const endVal = byId("eventEndTimeInput")?.value || "";
  const locationVal = byId("eventLocationInput")?.value.trim() || "Specify check-in location";

  byId("previewEventTitle").textContent = titleVal;
  const previewAudienceEl = byId("previewEventAudience");
  if (previewAudienceEl) {
    previewAudienceEl.textContent = audienceVal;
  }
  byId("previewEventDate").textContent = dateVal ? formatPrettyDate(dateVal) : "Select a date";
  byId("previewEventTime").textContent =
    startVal && endVal ? `${formatTime12(startVal)} \u2013 ${formatTime12(endVal)}` : "Select time window";
  byId("previewEventLocation").textContent = locationVal;
}

function syncPublishReviewCard() {
  const titleVal = byId("eventTitleInput")?.value.trim() || "\u2014";
  const audienceVal = getSelectedAudience() || DEFAULT_AUDIENCE;
  const dateVal = byId("eventDateInput")?.value || "";
  const startVal = byId("eventStartTimeInput")?.value || "";
  const endVal = byId("eventEndTimeInput")?.value || "";
  const locationVal = byId("eventLocationInput")?.value.trim() || "\u2014";

  byId("reviewEventTitle").textContent = titleVal;
  const reviewAudienceEl = byId("reviewEventAudience");
  if (reviewAudienceEl) {
    reviewAudienceEl.textContent = audienceVal;
  }
  byId("reviewEventSchedule").textContent = `${formatPrettyDate(dateVal)} \u2022 ${formatTime12(startVal)} \u2013 ${formatTime12(endVal)}`;
  byId("reviewEventZone").textContent = `${locationVal} (${state.selectedZoneLocation.radius}m radius)`;
}

function validateWizardStep1() {
  const title = byId("eventTitleInput").value.trim();
  const audience = getSelectedAudience();
  const date = byId("eventDateInput").value;
  const startTime = byId("eventStartTimeInput").value;
  const lateTime = byId("eventLateTimeInput").value;
  const endTime = byId("eventEndTimeInput").value;
  const msgEl = byId("step1ValidationMsg");

  if (!title) {
    setInlineMessage(msgEl, "Please enter an event title.", "error");
    return false;
  }
  if (!audience) {
    setInlineMessage(msgEl, "Please specify a target section or audience.", "error");
    return false;
  }
  if (!date || !startTime || !lateTime || !endTime) {
    setInlineMessage(msgEl, "Please complete date, start time, late threshold, and end time.", "error");
    return false;
  }
  if (startTime >= endTime) {
    setInlineMessage(msgEl, "End time must be later than start time.", "error");
    return false;
  }
  if (lateTime < startTime || lateTime > endTime) {
    setInlineMessage(msgEl, "Late threshold must fall between start time and end time.", "error");
    return false;
  }

  setInlineMessage(msgEl, "");
  return true;
}

function validateWizardStep2() {
  const locationName = byId("eventLocationInput").value.trim();
  const msgEl = byId("step2ValidationMsg");
  if (!locationName) {
    setInlineMessage(msgEl, "Please enter a venue or building location name.", "error");
    return false;
  }
  setInlineMessage(msgEl, "");
  return true;
}

function updateSelectedZone(lat, lng, radiusMeters = state.selectedZoneLocation.radius) {
  const snappedRadius = snapToPresetRadius(radiusMeters);
  state.selectedZoneLocation = {
    lat: Number(lat),
    lng: Number(lng),
    radius: snappedRadius
  };

  byId("radiusDisplayValue").textContent = `${snappedRadius}m`;
  byId("eventRadiusRange").value = String(RADIUS_PRESETS.indexOf(snappedRadius));
  byId("locationHelpSummary").textContent = `Adjust the allowed radius below the map. The current selection is ${snappedRadius}m.`;
  byId("selectedCoordsText").textContent = `${state.selectedZoneLocation.lat.toFixed(5)}, ${state.selectedZoneLocation.lng.toFixed(5)}`;

  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.classList.toggle("active", Number(chip.dataset.radius) === snappedRadius);
  });

  if (state.mapMarker) {
    state.mapMarker.setLatLng([state.selectedZoneLocation.lat, state.selectedZoneLocation.lng]);
  }
  if (state.mapCircle) {
    state.mapCircle.setLatLng([state.selectedZoneLocation.lat, state.selectedZoneLocation.lng]);
    state.mapCircle.setRadius(snappedRadius);
  }
}

function ensureMapReady() {
  const container = byId("desktopLocationMap");
  if (!container || typeof window.L === "undefined") return;

  if (!state.mapInstance) {
    const { lat, lng, radius } = state.selectedZoneLocation;
    state.mapInstance = window.L.map(container).setView([lat, lng], 17);

    window.L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      {
        maxNativeZoom: 17,
        maxZoom: 19,
        attribution: "Tiles &copy; Esri"
      }
    ).addTo(state.mapInstance);

    state.mapMarker = window.L.marker([lat, lng], { draggable: true }).addTo(state.mapInstance);
    state.mapCircle = window.L.circle([lat, lng], {
      radius,
      color: "#2554e0",
      fillColor: "#2554e0",
      fillOpacity: 0.16,
      weight: 2
    }).addTo(state.mapInstance);

    state.mapInstance.on("click", (event) => {
      updateSelectedZone(event.latlng.lat, event.latlng.lng);
    });

    state.mapMarker.on("dragend", () => {
      const pos = state.mapMarker.getLatLng();
      updateSelectedZone(pos.lat, pos.lng);
    });
  }

  setTimeout(() => {
    state.mapInstance.invalidateSize();
  }, 50);
}

function setWizardStep(stepNumber) {
  state.wizardStep = stepNumber;

  document.querySelectorAll(".stepper-tab").forEach((tab) => {
    const tabStep = Number(tab.dataset.step);
    tab.classList.toggle("active", tabStep === stepNumber);
    tab.classList.toggle("completed", tabStep < stepNumber);
    tab.setAttribute("aria-selected", String(tabStep === stepNumber));
  });

  document.querySelectorAll(".wizard-step").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `wizardStep${stepNumber}`);
  });

  const subtitle = byId("addEventSubtitle");
  const nextTitle = byId("previewNextCardTitle");
  const nextDesc = byId("previewNextCardDesc");

  if (stepNumber === 1) {
    subtitle.textContent = "Enter basic details and schedule for student attendance.";
    nextTitle.textContent = "Next: Define check-in zone";
    nextDesc.textContent = "Your event details stay saved as you move through setup.";
  } else if (stepNumber === 2) {
    subtitle.textContent = "Define a location and radius for student attendance.";
    nextTitle.textContent = "Next: View preview";
    nextDesc.textContent = "After confirming the check-in zone, review and publish your event.";
    ensureMapReady();
  } else {
    subtitle.textContent = "Review your event preview and publish it for student attendance.";
    nextTitle.textContent = "Ready to publish";
    nextDesc.textContent = "Students will immediately see this event and its check-in zone.";
    syncPublishReviewCard();
  }
}

function saveEventDraft() {
  const draft = {
    title: byId("eventTitleInput").value,
    audience: getSelectedAudience() || DEFAULT_AUDIENCE,
    date: byId("eventDateInput").value,
    startTime: byId("eventStartTimeInput").value,
    lateTime: byId("eventLateTimeInput").value,
    endTime: byId("eventEndTimeInput").value,
    locationName: byId("eventLocationInput").value,
    selectedZoneLocation: state.selectedZoneLocation
  };
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  byId("addEventDraftBadge").textContent = "Draft saved";
  setInlineMessage(byId("step2ValidationMsg"), "Draft saved locally.", "success");
}

function restoreEventDraftIfPresent() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    if (!draft) return;
    if (draft.title) byId("eventTitleInput").value = draft.title;
    if (draft.audience) {
      state.pendingDraftAudience = draft.audience;
      applyAudienceValue(draft.audience);
    }
    if (draft.date) byId("eventDateInput").value = draft.date;
    if (draft.startTime) byId("eventStartTimeInput").value = draft.startTime;
    if (draft.lateTime) byId("eventLateTimeInput").value = draft.lateTime;
    if (draft.endTime) byId("eventEndTimeInput").value = draft.endTime;
    if (draft.locationName) byId("eventLocationInput").value = draft.locationName;
    if (draft.selectedZoneLocation) {
      updateSelectedZone(
        draft.selectedZoneLocation.lat ?? DEFAULT_COORDS.lat,
        draft.selectedZoneLocation.lng ?? DEFAULT_COORDS.lng,
        draft.selectedZoneLocation.radius ?? DEFAULT_COORDS.radius
      );
    }
    byId("addEventDraftBadge").textContent = "Draft loaded";
    updateLivePreview();
  } catch {
    // Ignore malformed draft
  }
}

function resetEventWizard() {
  byId("eventTitleInput").value = "";
  applyAudienceValue(DEFAULT_AUDIENCE);
  byId("eventDateInput").value = "";
  byId("eventStartTimeInput").value = "";
  byId("eventLateTimeInput").value = "";
  byId("eventEndTimeInput").value = "";
  byId("eventLocationInput").value = "";
  localStorage.removeItem(DRAFT_KEY);
  byId("addEventDraftBadge").textContent = "Draft";
  updateSelectedZone(DEFAULT_COORDS.lat, DEFAULT_COORDS.lng, DEFAULT_COORDS.radius);
  if (state.mapInstance) {
    state.mapInstance.setView([DEFAULT_COORDS.lat, DEFAULT_COORDS.lng], 17);
  }
  setInlineMessage(byId("step1ValidationMsg"), "");
  setInlineMessage(byId("step2ValidationMsg"), "");
  setInlineMessage(byId("publishEventMessage"), "");
  updateLivePreview();
  setWizardStep(1);
}

async function handlePublishEvent() {
  if (!validateWizardStep1() || !validateWizardStep2()) return;

  const publishBtn = byId("btnPublishEvent");
  const msgEl = byId("publishEventMessage");
  publishBtn.disabled = true;
  publishBtn.textContent = "Publishing...";
  setInlineMessage(msgEl, "");

  try {
    const payload = {
      title: byId("eventTitleInput").value.trim(),
      audience: getSelectedAudience() || DEFAULT_AUDIENCE,
      date: byId("eventDateInput").value,
      startTime: byId("eventStartTimeInput").value,
      lateTime: byId("eventLateTimeInput").value,
      endTime: byId("eventEndTimeInput").value,
      locationName: byId("eventLocationInput").value.trim(),
      latitude: state.selectedZoneLocation.lat,
      longitude: state.selectedZoneLocation.lng,
      radius: state.selectedZoneLocation.radius
    };

    const result = await createSession(payload);
    localStorage.removeItem(DRAFT_KEY);

    const createdId = result.session?.id || "";
    const params = new URLSearchParams({
      published: "1",
      title: payload.title
    });
    if (createdId) {
      params.set("sessionId", createdId);
    }
    window.location.href = `./admin_dashboard.html?${params.toString()}`;
  } catch (error) {
    setInlineMessage(msgEl, error.message || "Failed to publish event.", "error");
    publishBtn.disabled = false;
    publishBtn.textContent = "Publish event \u2192";
  }
}

function wireWizardEvents() {
  document.querySelectorAll(".stepper-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const targetStep = Number(tab.dataset.step);
      if (targetStep === 2 && !validateWizardStep1()) return;
      if (targetStep === 3 && (!validateWizardStep1() || !validateWizardStep2())) return;
      setWizardStep(targetStep);
    });
  });

  byId("eventAudienceSelect")?.addEventListener("change", () => {
    toggleCustomAudienceInput();
    updateLivePreview();
  });

  [
    "eventTitleInput",
    "eventAudienceCustomInput",
    "eventDateInput",
    "eventStartTimeInput",
    "eventLateTimeInput",
    "eventEndTimeInput",
    "eventLocationInput"
  ].forEach((id) => {
    byId(id)?.addEventListener("input", updateLivePreview);
    byId(id)?.addEventListener("change", updateLivePreview);
  });

  byId("btnResetWizard")?.addEventListener("click", resetEventWizard);
  byId("btnStep1Next")?.addEventListener("click", () => {
    if (validateWizardStep1()) setWizardStep(2);
  });
  byId("btnStep2Back")?.addEventListener("click", () => setWizardStep(1));
  byId("btnSaveDraft")?.addEventListener("click", saveEventDraft);
  byId("btnStep2Next")?.addEventListener("click", () => {
    if (validateWizardStep2()) setWizardStep(3);
  });
  byId("btnStep3Back")?.addEventListener("click", () => setWizardStep(2));
  byId("btnPublishEvent")?.addEventListener("click", handlePublishEvent);

  byId("eventRadiusRange")?.addEventListener("input", (event) => {
    const presetRadius = RADIUS_PRESETS[Number(event.target.value)] ?? 30;
    updateSelectedZone(
      state.selectedZoneLocation.lat,
      state.selectedZoneLocation.lng,
      presetRadius
    );
  });

  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      updateSelectedZone(
        state.selectedZoneLocation.lat,
        state.selectedZoneLocation.lng,
        Number(chip.dataset.radius)
      );
    });
  });

  byId("btnUseMyLocation")?.addEventListener("click", () => {
    if (!navigator.geolocation) {
      setInlineMessage(byId("step2ValidationMsg"), "Geolocation is unavailable in this browser.", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateSelectedZone(position.coords.latitude, position.coords.longitude);
        if (state.mapInstance) {
          state.mapInstance.setView([position.coords.latitude, position.coords.longitude], 17);
        }
        setInlineMessage(byId("step2ValidationMsg"), "Map updated to your current GPS position.", "success");
      },
      () => {
        setInlineMessage(byId("step2ValidationMsg"), "Location permission denied. Click directly on the map instead.", "error");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}

async function initAddEventPage() {
  const session = initAdminShell();
  if (!session) return;

  populateAudienceOptions();
  wireWizardEvents();
  restoreEventDraftIfPresent();
  updateSelectedZone(
    state.selectedZoneLocation.lat,
    state.selectedZoneLocation.lng,
    state.selectedZoneLocation.radius
  );
  updateLivePreview();

  try {
    const usersRes = await listUsers();
    const users = usersRes.users || [];
    syncSidebarOfficersDot(users);
    populateAudienceOptions(users);
    updateLivePreview();
  } catch {
    // Non-critical sidebar indicator lookup
  }
}

runOnReady(initAddEventPage);
