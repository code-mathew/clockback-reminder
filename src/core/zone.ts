import { circle } from '@turf/circle';

import type { LatLng } from './types';

/** GeoJSON polygon approximating the office zone, for drawing on the map. */
export function zoneCircle(center: LatLng, radiusM: number, steps = 64): GeoJSON.Feature<GeoJSON.Polygon> {
  return circle([center.lng, center.lat], radiusM / 1000, { steps, units: 'kilometers' });
}

/** A zoom level that keeps the whole zone comfortably on screen. */
export function zoomForRadius(radiusM: number): number {
  if (radiusM <= 150) return 16;
  if (radiusM <= 300) return 15.5;
  return 15;
}

/** Rounds coordinates to ~1 m (5 decimals); more precision is noise from GPS. */
export function roundLatLng(p: LatLng): LatLng {
  return { lat: Math.round(p.lat * 1e5) / 1e5, lng: Math.round(p.lng * 1e5) / 1e5 };
}
