// What the app needs from the phone before a break can work, and how far the
// user got. Pure: the raw statuses are read by src/services/permissions.ts.

import type { DetectionMethod } from './types';

/** granted | can still be asked | denied for good (only Settings can fix it). */
export type Grant = 'granted' | 'ask' | 'blocked';

export type SetupStatus = {
  notifications: Grant;
  /** Wi-Fi names need *precise* location; approximate counts as missing. */
  location: Grant | 'approximate';
  /** The Location quick-settings switch. */
  locationServices: boolean;
  /** true = Android may pause the app in the background; null = unknown. */
  batteryOptimized: boolean | null;
  /** Office Wi-Fi added (Wi-Fi mode) or office pin set (GPS mode). */
  officeReady: boolean;
};

export type SetupItemId = 'notifications' | 'location' | 'locationServices' | 'office' | 'battery';

export type SetupItem = {
  id: SetupItemId;
  done: boolean;
  /** Required items block breaks; the battery step is a recommendation. */
  required: boolean;
};

export function setupItems(status: SetupStatus): SetupItem[] {
  return [
    { id: 'notifications', done: status.notifications === 'granted', required: true },
    { id: 'location', done: status.location === 'granted', required: true },
    { id: 'locationServices', done: status.locationServices, required: true },
    { id: 'office', done: status.officeReady, required: true },
    // Unknown counts as done: there is nothing useful to ask for.
    { id: 'battery', done: status.batteryOptimized !== true, required: false },
  ];
}

/** Required items still missing, in the order they should be fixed. */
export function missingRequired(status: SetupStatus): SetupItemId[] {
  return setupItems(status)
    .filter((i) => i.required && !i.done)
    .map((i) => i.id);
}

export function isOfficeReady(
  detection: DetectionMethod,
  officeWifi: readonly string[],
  office: { lat: number; lng: number } | null,
): boolean {
  return detection === 'wifi' ? officeWifi.length > 0 : office !== null;
}
