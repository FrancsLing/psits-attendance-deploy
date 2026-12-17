import { BSIT_SECTION_GROUPS } from "../../utils/registration.js";

const DRAFT_KEY = "psits.createSessionDraft";

const form = document.getElementById("createSessionForm");
const formMessage = document.getElementById("formMessage");
const audienceSelect = document.getElementById("sessionAudience");

function readDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "{}");
  } catch {
    return {};
  }
}

function populateAudienceOptions() {
  if (!audienceSelect) return;
  audienceSelect.replaceChildren();

  const allOpt = document.createElement("option");
  allOpt.value = "All BSIT Students";
  allOpt.textContent = "All BSIT Students";
  audienceSelect.appendChild(allOpt);

  for (const [groupLabel, sections] of Object.entries(BSIT_SECTION_GROUPS)) {
    const group = document.createElement("optgroup");
    group.label = groupLabel;
    for (const section of sections) {
      const opt = document.createElement("option");
      opt.value = section;
      opt.textContent = section;
      group.appendChild(opt);
    }
    audienceSelect.appendChild(group);
  }
}

function restoreDraft() {
  const draft = readDraft();
  if (!draft || typeof draft !== "object") return;

  const fieldNames = ["title", "date", "startTime", "lateTime", "endTime"];
  for (const name of fieldNames) {
    const input = form.elements.namedItem(name);
    if (input && draft[name]) {
      input.value = draft[name];
    }
  }

  if (audienceSelect && draft.audience) {
    const hasOption = Array.from(audienceSelect.options).some(
      (opt) => opt.value === draft.audience
    );
    if (!hasOption) {
      const customOpt = document.createElement("option");
      customOpt.value = draft.audience;
      customOpt.textContent = draft.audience;
      audienceSelect.appendChild(customOpt);
    }
    audienceSelect.value = draft.audience;
  }
}

populateAudienceOptions();
restoreDraft();

form.addEventListener("submit", function (event) {
  event.preventDefault();

  const formDetails = Object.fromEntries(new FormData(form).entries());
  if (formDetails.lateTime <= formDetails.startTime || formDetails.endTime <= formDetails.startTime) {
    formMessage.textContent = "Set the late cutoff and end time after the start time.";
    formMessage.classList.add("error");
    return;
  }

  const existingDraft = readDraft();
  const mergedDraft = {
    ...existingDraft,
    ...formDetails,
    audience: String(formDetails.audience || "").trim() || "All BSIT Students"
  };

  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(mergedDraft));
  window.location.href = "./set_location.html";
});
