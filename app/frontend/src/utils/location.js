const EARTH_RADIUS_METERS = 6371000;
const GEO_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 5000
};
const WATCH_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 3000
};

/**
 * Calculate the distance in meters between two latitude/longitude points.
 */
export function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatGeoError(err) {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return new Error("Live location requires HTTPS (use the forwarded devtunnels.ms URL on your phone).");
  }
  if (!err || typeof err.code !== "number") {
    return new Error("Unable to read your location. Check your device location settings.");
  }
  if (err.code === 1) {
    return new Error("Location permission was denied. Allow location access in your browser settings.");
  }
  if (err.code === 2) {
    return new Error("Location signal is unavailable right now. Turn on GPS and try again.");
  }
  if (err.code === 3) {
    return new Error("Location check timed out. Move to an open area or try again.");
  }
  return new Error("Could not get your location.");
}

/**
 * Get a single high-accuracy geolocation reading.
 */
export function getCurrentCoordinates() {
  return new Promise((resolve, reject) => {
    if (!navigator?.geolocation) {
      reject(new Error("Geolocation is not supported on this device or browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
      },
      (err) => reject(formatGeoError(err)),
      GEO_OPTIONS
    );
  });
}

/**
 * Subscribe to live geolocation updates via watchPosition.
 */
export function watchLocation(onUpdate, onError) {
  if (!navigator?.geolocation) {
    onError?.(new Error("Geolocation is not supported on this device or browser."));
    return null;
  }

  return navigator.geolocation.watchPosition(
    (position) => {
      onUpdate?.({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy
      });
    },
    (err) => onError?.(formatGeoError(err)),
    WATCH_OPTIONS
  );
}

/**
 * Clear an active geolocation watch subscription.
 */
export function stopWatchingLocation(watchId) {
  if (watchId !== null && watchId !== undefined && navigator?.geolocation) {
    navigator.geolocation.clearWatch(watchId);
  }
}
