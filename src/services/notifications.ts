import {
  AndroidAudioContentType,
  AndroidAudioUsage,
  AndroidImportance,
  AndroidNotificationVisibility,
  deleteNotificationChannelAsync,
  setNotificationCategoryAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';

/**
 * The reminder rings like an alarm (ADR 0013): alarm audio usage, so it sounds
 * and vibrates even in silent mode, with a 2-minute tone and vibration. Android
 * channel settings are frozen once created, so a change means a new channel id.
 */
export const REMINDER_CHANNEL = 'clockback-alarm-v1';
/** Same alarm, no sound: used when the phone is on vibrate or silent. */
export const REMINDER_VIBRATE_CHANNEL = 'clockback-alarm-vibrate-v1';
export const TRACKING_CHANNEL = 'break-tracking';
/** Created in the first builds; replaced by REMINDER_CHANNEL. */
const RETIRED_CHANNELS = ['clockback-reminder'];

/** Reminder buttons (ADR 0013). Two categories: Open portal is hidden without a link. */
export const ACTION_DONE = 'DONE';
export const ACTION_OPEN_PORTAL = 'OPEN_PORTAL';
export const CATEGORY_WITH_PORTAL = 'clockback-reminder';
export const CATEGORY_NO_PORTAL = 'clockback-reminder-no-portal';

/** Bundled by the expo-notifications plugin (app.json → sounds). */
export const ALARM_SOUND = 'clockback_alarm.ogg';
/** How long the alarm rings unless stopped first (matches the sound file). */
export const ALARM_RING_MS = 120_000;

/** 2 s on, 1 s off, for the whole ring time. */
export const ALARM_VIBRATION: number[] = (() => {
  const pattern = [0];
  for (let t = 0; t + 2000 <= ALARM_RING_MS; t += 3000) pattern.push(2000, 1000);
  return pattern;
})();

/**
 * Creates the Android channels. Safe to call repeatedly. Android 13+ only shows
 * the notification permission prompt once a channel exists, so this runs
 * before asking.
 */
export async function ensureChannels(): Promise<void> {
  await setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'Clock-back alarm',
    description: 'Rings and vibrates (also in silent mode) until you open the app or tap it.',
    importance: AndroidImportance.MAX,
    sound: ALARM_SOUND,
    audioAttributes: { usage: AndroidAudioUsage.ALARM, contentType: AndroidAudioContentType.SONIFICATION },
    vibrationPattern: ALARM_VIBRATION,
    enableVibrate: true,
    // Only takes effect if the user grants Do Not Disturb access; alarms usually pass DND anyway.
    bypassDnd: true,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  await setNotificationChannelAsync(REMINDER_VIBRATE_CHANNEL, {
    name: 'Clock-back alarm (vibrate only)',
    description: 'Used when the phone is on vibrate or silent: vibrates until you open the app or tap it.',
    importance: AndroidImportance.MAX,
    sound: null,
    // Alarm usage lets the vibration through even in silent mode.
    audioAttributes: { usage: AndroidAudioUsage.ALARM, contentType: AndroidAudioContentType.SONIFICATION },
    vibrationPattern: ALARM_VIBRATION,
    enableVibrate: true,
    bypassDnd: true,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  await setNotificationChannelAsync(TRACKING_CHANNEL, {
    name: 'Break tracking',
    description: 'Shown while a break is running.',
    importance: AndroidImportance.LOW,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  for (const id of RETIRED_CHANNELS) await deleteNotificationChannelAsync(id).catch(() => {});
}

/**
 * The reminder's buttons. "I've clocked in" runs in the background (the
 * service keeps the app alive while it rings); "Open portal" opens the app,
 * which then opens the link.
 */
export async function ensureCategories(): Promise<void> {
  const done = { identifier: ACTION_DONE, buttonTitle: 'I’ve clocked in', options: { opensAppToForeground: false } };
  const portal = { identifier: ACTION_OPEN_PORTAL, buttonTitle: 'Open portal', options: { opensAppToForeground: true } };
  await setNotificationCategoryAsync(CATEGORY_WITH_PORTAL, [portal, done]);
  await setNotificationCategoryAsync(CATEGORY_NO_PORTAL, [done]);
}

/** Show (and ring) notifications even while the app is open. */
export function installForegroundHandler(): void {
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}
