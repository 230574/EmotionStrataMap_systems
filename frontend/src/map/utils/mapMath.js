import { scaleSteps } from '../constants';

export function haversineDistanceMeters(a, b) {
  const toRadians = (value) => (value * Math.PI) / 180;
  const earthRadiusMeters = 6371000;
  const [lngA, latA] = a;
  const [lngB, latB] = b;

  const dLat = toRadians(latB - latA);
  const dLng = toRadians(lngB - lngA);
  const latARad = toRadians(latA);
  const latBRad = toRadians(latB);

  const haversine =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(latARad) * Math.cos(latBRad) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadiusMeters * Math.asin(Math.sqrt(haversine));
}

export function clampIndex(index) {
  return Math.min(scaleSteps.length - 1, Math.max(0, index));
}

export function getRadiusForScaleIndex(index) {
  const safeIndex = clampIndex(index);
  return scaleSteps[safeIndex].radius;
}

export function getDisplayRadiusMeters(point, scaleIndex, fallbackRadiusMeters) {
  if (scaleIndex === 1 && point?.sourceType === 'map-label') {
    return point?.radiusMeters || fallbackRadiusMeters;
  }

  return fallbackRadiusMeters;
}

export function metersToPixelsAtZoom(meters, latitude, zoom) {
  const earthCircumferenceMeters = 40075016.686;
  const metersPerPixel = (earthCircumferenceMeters * Math.cos((latitude * Math.PI) / 180)) / (256 * Math.pow(2, zoom));
  return Math.max(6, meters / metersPerPixel);
}
