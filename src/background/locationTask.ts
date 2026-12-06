// The break heartbeat. Defined at module top level (imported from the root
// layout) so Android can run it with the app closed. Every ~30 s it turns the
// OS's location delivery into one break event (ADR 0002, 0012).

import type { LocationObject } from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { isTracking } from '@/core/breakMachine';
import { ALERT_MAX_MS } from '@/core/reconcile';
import { isOfficeWifi } from '@/core/wifi';
import { ringAlert } from '@/services/alarm';
import { readSsidForBreak } from '@/services/wifi';
import { saveLastCheck } from '@/store/lastCheck';

import { LOCATION_TASK } from './constants';
import { breakDispatcher, reconcileNow } from './index';

type LocationData = { locations?: LocationObject[] };

export async function onTick(locations: LocationObject[]): Promise<void> {
  // Ends an overdue break and stops a stray service (never restarts from background).
  const { state, ring } = await reconcileNow(false);
  if (state.status === 'REMINDER_SCHEDULED') {
    // The reminder is due: ring until the app is opened or the cap (ADR 0013).
    if (ring) ringAlert(Math.max(1000, state.reminderAt + ALERT_MAX_MS - Date.now()));
    return;
  }
  if (!isTracking(state)) return;

  if (state.snapshot.detection === 'wifi') {
    const wifi = await readSsidForBreak();
    await saveLastCheck({
      at: Date.now(),
      seen: !wifi.readable
        ? 'unreadable'
        : wifi.ssid === null
          ? 'none'
          : isOfficeWifi(wifi.ssid, state.snapshot.officeWifi)
            ? 'office'
            : 'other',
    });
    if (wifi.readable) await breakDispatcher.dispatch({ type: 'WIFI', ssid: wifi.ssid });
    return;
  }

  // GPS: newest fix only; older batched ones would just repeat the decision.
  const latest = locations.reduce<LocationObject | null>((a, b) => (!a || b.timestamp > a.timestamp ? b : a), null);
  if (!latest) return;
  await saveLastCheck({ at: Date.now(), seen: 'gps', accuracyM: latest.coords.accuracy });
  await breakDispatcher.dispatch({
    type: 'LOCATION',
    reading: { lat: latest.coords.latitude, lng: latest.coords.longitude, accuracyM: latest.coords.accuracy },
  });
}

// Always (re)define: defineTask replaces the executor, so a reloaded bundle never
// keeps running an old version.
TaskManager.defineTask<LocationData>(LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.warn('[clockback] location task error', error.message);
    return;
  }
  try {
    await onTick(data?.locations ?? []);
  } catch (e) {
    console.warn('[clockback] tick failed', e);
  }
});
