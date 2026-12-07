// Carries out the reducer's effects. Each one is idempotent, so reconcile can
// safely run it again after the OS dropped it.

import * as Location from 'expo-location';
import {
  AndroidNotificationPriority,
  cancelScheduledNotificationAsync,
  dismissNotificationAsync,
  scheduleNotificationAsync,
  SchedulableTriggerInputTypes,
} from 'expo-notifications';

import type { Effect } from '@/core/types';
import { alarmStyleFor } from '@/core/alarm';
import {
  ALARM_SOUND,
  ALARM_VIBRATION,
  CATEGORY_NO_PORTAL,
  CATEGORY_WITH_PORTAL,
  REMINDER_CHANNEL,
  REMINDER_VIBRATE_CHANNEL,
  TRACKING_CHANNEL,
} from '@/services/notifications';

import { getRingerMode, stopAlert } from '../../modules/ringer-mode';

import { LOCATION_TASK, REMINDER_ID, SAFETY_STOP_ID, TICK_MS } from './constants';

/** Brand teal, same as app.json's notification colour. */
const NOTIFICATION_COLOR = '#0F766E';

export async function isTrackingRunning(): Promise<boolean> {
  try {
    return await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
  } catch {
    return false;
  }
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

async function startTracking(e: Extract<Effect, { type: 'START_TRACKING' }>) {
  const running = await isTrackingRunning();
  if (e.waitingUntil !== undefined) {
    // Back at the office. If the break's service is still running, keep it: the
    // return is usually seen in the background, and Android refuses to start a
    // location service from the background, so stopping it to change its text
    // would leave nothing running to start the alert (ADR 0013).
    if (running) return;
    // Back at the office: no more checks, just keep the app alive so the alert
    // starts on time (ADR 0013). Low accuracy, every 10 s.
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.Low,
      timeInterval: 10_000,
      distanceInterval: 0,
      deferredUpdatesInterval: 0,
      pausesUpdatesAutomatically: false,
      foregroundService: {
        notificationTitle: 'Back at the office',
        notificationBody: `Clock-back reminder at ${timeFormat.format(new Date(e.waitingUntil))}`,
        notificationColor: NOTIFICATION_COLOR,
        killServiceOnDestroy: false,
      },
    });
    return;
  }
  // A new break: restart so the notification text and accuracy match it.
  if (running) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    // Wi-Fi mode only needs the service's heartbeat; Balanced (Wi-Fi/cell) is
    // enough and much cheaper than GPS. GPS mode needs real fixes (ADR 0002).
    accuracy: e.detection === 'gps' ? Location.Accuracy.High : Location.Accuracy.Balanced,
    timeInterval: TICK_MS,
    distanceInterval: 0,
    deferredUpdatesInterval: 0,
    pausesUpdatesAutomatically: false,
    foregroundService: {
      notificationTitle: 'On a break',
      notificationBody: e.breakMessage,
      notificationColor: NOTIFICATION_COLOR,
      killServiceOnDestroy: false,
    },
  });
}

async function stopTracking() {
  if (await isTrackingRunning()) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
}

/** A time slightly in the future: Android rejects or drops triggers in the past. */
const notBeforeNow = (at: number) => Math.max(at, Date.now() + 1000);

async function cancelReminder() {
  await cancelScheduledNotificationAsync(REMINDER_ID);
  await dismissNotificationAsync(REMINDER_ID);
}

/**
 * Schedules the alarm-style reminder (ADR 0013). Sound or vibration-only is
 * decided now from the ringer mode, since no code runs when it fires.
 */
export async function scheduleAlarm(id: string, at: number, title: string, body: string, portalUrl: string) {
  const vibrationOnly = alarmStyleFor(getRingerMode()) === 'vibration-only';
  await scheduleNotificationAsync({
    identifier: id,
    content: {
      title,
      body,
      data: { kind: 'reminder', portalUrl },
      categoryIdentifier: portalUrl ? CATEGORY_WITH_PORTAL : CATEGORY_NO_PORTAL,
      sound: vibrationOnly ? false : ALARM_SOUND,
      vibrate: ALARM_VIBRATION,
      priority: AndroidNotificationPriority.MAX,
    },
    trigger: {
      type: SchedulableTriggerInputTypes.DATE,
      date: notBeforeNow(at),
      channelId: vibrationOnly ? REMINDER_VIBRATE_CHANNEL : REMINDER_CHANNEL,
      // AlarmManager.setAlarmClock: exact, never deferred by Doze or OEM battery
      // savers, and wakes the phone so the alert can start (ADR 0008).
      delivery: 'alarmClock',
    },
  });
  return vibrationOnly ? 'vibration-only' : 'sound-and-vibration';
}

const SAFETY_CONTENT = {
  title: 'Break tracking stopped',
  body: 'You weren’t back by the time limit, so tracking ended. Remember to clock back in.',
  data: { kind: 'safety-stop' },
};

async function runOne(e: Effect): Promise<void> {
  switch (e.type) {
    case 'START_TRACKING':
      return startTracking(e);
    case 'STOP_TRACKING':
      return stopTracking();
    case 'SCHEDULE_REMINDER':
      await cancelReminder();
      await scheduleAlarm(REMINDER_ID, e.at, e.title, e.body, e.portalUrl);
      return;
    case 'CANCEL_REMINDER':
      return cancelReminder();
    case 'SCHEDULE_SAFETY_STOP':
      await cancelScheduledNotificationAsync(SAFETY_STOP_ID);
      await scheduleNotificationAsync({
        identifier: SAFETY_STOP_ID,
        content: SAFETY_CONTENT,
        trigger: { type: SchedulableTriggerInputTypes.DATE, date: notBeforeNow(e.at), channelId: TRACKING_CHANNEL },
      });
      return;
    case 'CANCEL_SAFETY_STOP':
      return cancelScheduledNotificationAsync(SAFETY_STOP_ID);
    case 'STOP_ALERT':
      stopAlert();
      return;
    case 'NOTIFY_SAFETY_STOP':
      // Replaces the scheduled one (same id) whether or not it already fired.
      await cancelScheduledNotificationAsync(SAFETY_STOP_ID);
      await scheduleNotificationAsync({ identifier: SAFETY_STOP_ID, content: SAFETY_CONTENT, trigger: null });
      return;
  }
}

/** Runs every effect in order; one failure doesn't skip the rest. Rethrows the first error. */
export async function runEffects(effects: Effect[]): Promise<void> {
  let first: unknown = null;
  for (const e of effects) {
    try {
      await runOne(e);
    } catch (err) {
      if (first === null) first = err;
      console.warn(`[clockback] effect ${e.type} failed`, err);
    }
  }
  if (first !== null) throw first;
}
