import { AndroidImportance, AndroidNotificationVisibility, setNotificationChannelAsync } from 'expo-notifications';

export const REMINDER_CHANNEL = 'clockback-reminder';
export const TRACKING_CHANNEL = 'break-tracking';

/**
 * Creates the Android channels. Safe to call repeatedly. Android 13+ only shows
 * the notification permission prompt once a channel exists, so this runs
 * before asking. Channel settings are fixed once created (users own them after).
 */
export async function ensureChannels(): Promise<void> {
  await setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'Clock-back reminders',
    description: 'The reminder to clock back in after a break.',
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 500, 300, 500, 300, 800],
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
    enableVibrate: true,
  });
  await setNotificationChannelAsync(TRACKING_CHANNEL, {
    name: 'Break tracking',
    description: 'Shown while a break is running.',
    importance: AndroidImportance.LOW,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
}
