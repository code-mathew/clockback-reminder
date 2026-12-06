import { dismissNotificationAsync, getPresentedNotificationsAsync } from 'expo-notifications';

import { REMINDER_ID, TEST_REMINDER_ID } from '@/background/constants';
import { scheduleAlarm } from '@/background/effects';
import { getRingerMode, type RingerMode } from '../../modules/ringer-mode';

/**
 * Stops a ringing reminder. Android stops a notification's sound and vibration
 * when it is dismissed, so "open the app to stop it" = dismiss it on open.
 * Home then shows "Did you clock back in?" with the actions.
 */
export async function stopRingingReminder(): Promise<boolean> {
  const shown = await getPresentedNotificationsAsync();
  const ringing = shown
    .map((n) => n.request.identifier)
    .filter((id) => id === REMINDER_ID || id === TEST_REMINDER_ID);
  for (const id of ringing) await dismissNotificationAsync(id);
  return ringing.length > 0;
}

/** Rings the real alarm in a few seconds, so the user can hear and feel it. */
export async function testAlarm(title: string, body: string, portalUrl: string, inMs = 5000) {
  const mode: RingerMode = getRingerMode();
  const style = await scheduleAlarm(TEST_REMINDER_ID, Date.now() + inMs, title, body, portalUrl);
  return { mode, style };
}
