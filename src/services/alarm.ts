import { dismissNotificationAsync, getPresentedNotificationsAsync } from 'expo-notifications';

import { REMINDER_ID, TEST_REMINDER_ID } from '@/background/constants';
import { scheduleAlarm } from '@/background/effects';
import { alarmStyleFor } from '@/core/alarm';

import { getRingerMode, isAlerting, startAlert, stopAlert, type RingerMode } from '../../modules/ringer-mode';

/**
 * Stops a ringing reminder. Android stops a notification's sound and vibration
 * when it is dismissed, so "open the app to stop it" = dismiss it on open.
 * Home then shows "Did you clock back in?" with the actions.
 */
export async function stopRingingReminder(): Promise<boolean> {
  stopAlert();
  const shown = await getPresentedNotificationsAsync();
  const ringing = shown
    .map((n) => n.request.identifier)
    .filter((id) => id === REMINDER_ID || id === TEST_REMINDER_ID);
  for (const id of ringing) await dismissNotificationAsync(id);
  return ringing.length > 0;
}

/** 2 s on, 1 s off (ADR 0013). */
const ALERT_ON_MS = 2000;
const ALERT_OFF_MS = 1000;

/**
 * Starts the vibration (alarm usage, works in silent mode) and, when the phone
 * is on vibrate or silent, a blinking flashlight. Idempotent: does nothing if
 * already ringing. Returns whether it is ringing.
 */
export function ringAlert(maxMs: number): boolean {
  if (isAlerting()) return true;
  const torch = alarmStyleFor(getRingerMode()) === 'vibration-only';
  return startAlert({ onMs: ALERT_ON_MS, offMs: ALERT_OFF_MS, torch, maxMs });
}

/** Rings the real alarm in a few seconds, so the user can hear and feel it. */
export async function testAlarm(title: string, body: string, portalUrl: string, inMs = 5000) {
  const mode: RingerMode = getRingerMode();
  const style = await scheduleAlarm(TEST_REMINDER_ID, Date.now() + inMs, title, body, portalUrl);
  // The test has no service keeping the app alive; JS timers keep running for
  // a short while after locking, which is enough for a 5 s test.
  setTimeout(() => ringAlert(2 * 60_000), inMs);
  return { mode, style };
}
