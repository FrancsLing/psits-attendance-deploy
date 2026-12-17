const DEFAULT_LOCATION = { lat: 10.718498225774942, lng: 123.81978073606528 };
const RADIUS_OPTIONS = [15, 30, 60, 100];
const DRAFT_KEY = "psits.createSessionDraft";

const mapElement = document.getElementById("locationMap");
const mapError = document.getElementById("mapError");
const radiusSlider = document.getElementById("radiusSlider");
const radiusValue = document.getElementById("radiusValue");
const locationName = document.getElementById("locationName");
const mapLocationLabel = document.getElementById("mapLocationLabel");
const coordinatesText = document.getElementById("coordinatesText");
const form = document.getElementById("locationForm");
const locationMessage = document.getElementById("locationMessage");

let selectedZoneLocation = { ...DEFAULT_LOCATION };
let radiusCircle;
let map;
let marker;

function readDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "{}");
  } catch {
    return {};
  }
}

function updateCoordinates() {
  coordinatesText.textContent = `${selectedZoneLocation.lat.toFixed(6)}, ${selectedZoneLocation.lng.toFixed(6)}`;
}

function moveMarker(nextLocation) {
  selectedZoneLocation = { lat: nextLocation.lat, lng: nextLocation.lng };
  marker.setLatLng(selectedZoneLocation);
  radiusCircle.setLatLng(selectedZoneLocation);
  updateCoordinates();
}

function updateRadius() {
  const meters = RADIUS_OPTIONS[Number(radiusSlider.value)];
  radiusValue.value = `${meters}m`;
  radiusValue.textContent = `${meters}m`;
  radiusCircle?.setRadius(meters);
}

function initMap() {
  if (!window.L) {
    mapError.textContent = "The map library could not load. Check your internet connection and reload this page.";
    return;
  }

  map = window.L.map(mapElement, { zoomControl: false }).setView(DEFAULT_LOCATION, 17);
  window.L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
    maxNativeZoom: 17,
    maxZoom: 19,
    attribution: 'Tiles &copy; <a href="https://www.esri.com/">Esri</a>'
  }).addTo(map);

  radiusCircle = window.L.circle(DEFAULT_LOCATION, {
    radius: RADIUS_OPTIONS[Number(radiusSlider.value)],
    color: "#2862ed",
    weight: 1.5,
    fillColor: "#2862ed",
    fillOpacity: 0.14
  }).addTo(map);

  marker = window.L.marker(DEFAULT_LOCATION, { draggable: true, keyboard: true }).addTo(map);
  marker.on("dragend", function () {
    moveMarker(marker.getLatLng());
  });
  map.on("click", function (event) {
    moveMarker(event.latlng);
  });
  map.on("tileerror", function () {
    mapError.textContent = "Map tiles are unavailable right now. You can still set the location by moving the marker.";
  });
  map.on("tileload", function () {
    mapError.textContent = "";
  });
  mapError.textContent = "";

  window.setTimeout(function () {
    map.invalidateSize();
  }, 0);
}

const savedDraft = readDraft();
if (savedDraft.locationName) {
  locationName.value = savedDraft.locationName;
  mapLocationLabel.textContent = savedDraft.locationName;
}
if (Number.isFinite(Number(savedDraft.latitude)) && Number.isFinite(Number(savedDraft.longitude))) {
  selectedZoneLocation = { lat: Number(savedDraft.latitude), lng: Number(savedDraft.longitude) };
  coordinatesText.textContent = `${selectedZoneLocation.lat.toFixed(6)}, ${selectedZoneLocation.lng.toFixed(6)}`;
}
if (RADIUS_OPTIONS.includes(Number(savedDraft.radius))) {
  radiusSlider.value = String(RADIUS_OPTIONS.indexOf(Number(savedDraft.radius)));
}

radiusSlider.addEventListener("input", updateRadius);
locationName.addEventListener("input", function () {
  mapLocationLabel.textContent = locationName.value.trim() || "Selected location";
});

updateRadius();
initMap();
if (map && (selectedZoneLocation.lat !== DEFAULT_LOCATION.lat || selectedZoneLocation.lng !== DEFAULT_LOCATION.lng)) {
  map.setView(selectedZoneLocation, 17);
  marker.setLatLng(selectedZoneLocation);
  radiusCircle.setLatLng(selectedZoneLocation);
}

form.addEventListener("submit", function (event) {
  event.preventDefault();

  if (!locationName.value.trim()) {
    locationMessage.textContent = "Enter a name for this check-in location.";
    locationMessage.classList.add("error");
    locationName.focus();
    return;
  }

  const details = readDraft();
  details.locationName = locationName.value.trim();
  details.latitude = selectedZoneLocation.lat;
  details.longitude = selectedZoneLocation.lng;
  details.radius = RADIUS_OPTIONS[Number(radiusSlider.value)];
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(details));
  locationMessage.textContent = "";
  locationMessage.classList.remove("error");
  window.location.href = "./preview_session.html";
});
