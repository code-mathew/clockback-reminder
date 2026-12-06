import type { LatLng, LocationReading, Settings } from '../src/core/types';

export const OFFICE: LatLng = { lat: 12.9716, lng: 77.5946 };

const EARTH_RADIUS_M = 6_371_008.8;

/** A point `metres` due north of `from`. */
export function north(metres: number, from: LatLng = OFFICE): LatLng {
  return { lat: from.lat + (metres / EARTH_RADIUS_M) * (180 / Math.PI), lng: from.lng };
}

export function reading(metres: number, accuracyM: number | null = 10): LocationReading {
  return { ...north(metres), accuracyM };
}

/** Local time on a fixed Monday (2026-12-07), so tests don't depend on the machine's timezone. */
export function at(hh: number, mm = 0, day = 7): number {
  return new Date(2026, 11, day, hh, mm, 0, 0).getTime();
}

export function makeSettings(overrides: Partial<Settings> = {}): Settings {
  return {
    detection: 'gps',
    officeWifi: [],
    office: OFFICE,
    radiusM: 150,
    reminderDelayMin: 5,
    breakMessage: "You're on a break ☕",
    reminderTitle: 'Did you clock back in?',
    reminderBody: 'Tap to open the portal and resume your clock.',
    portalUrl: 'https://portal.example.com',
    maxBreakMin: 120,
    officeHours: { enabled: false, startMin: 8 * 60, endMin: 17 * 60, days: [1, 2, 3, 4, 5, 6] },
    ...overrides,
  };
}
