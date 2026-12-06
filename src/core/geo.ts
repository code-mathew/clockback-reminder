import type { LatLng } from './types';

/** Mean Earth radius (IUGG), metres. */
const EARTH_RADIUS_M = 6_371_008.8;

/** Width of the no-change band on each side of the radius. */
export const HYSTERESIS_M = 25;
/** The inside threshold never shrinks below this. */
export const MIN_INSIDE_M = 50;
/** Readings less accurate than this are ignored. */
export const MAX_ACCURACY_M = 100;
/** Consecutive qualifying readings needed to change state. */
export const REQUIRED_STREAK = 2;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance between two points in metres (haversine). */
export function haversineM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type Thresholds = { insideM: number; outsideM: number };

export function thresholds(radiusM: number): Thresholds {
  return {
    insideM: Math.max(radiusM - HYSTERESIS_M, MIN_INSIDE_M),
    outsideM: radiusM + HYSTERESIS_M,
  };
}

export type Zone = 'inside' | 'outside' | 'band';

/** Where a distance falls relative to the zone, with hysteresis. */
export function classify(distanceM: number, radiusM: number): Zone {
  const { insideM, outsideM } = thresholds(radiusM);
  if (distanceM <= insideM) return 'inside';
  if (distanceM >= outsideM) return 'outside';
  return 'band';
}

/** True when a reading is accurate enough to count. */
export function isAccurate(accuracyM: number | null): boolean {
  return accuracyM !== null && Number.isFinite(accuracyM) && accuracyM >= 0 && accuracyM <= MAX_ACCURACY_M;
}
