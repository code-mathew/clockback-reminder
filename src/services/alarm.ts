import { dismissNotificationAsync, getPresentedNotificationsAsync } from 'expo-notifications';

import { REMINDER_ID } from '@/background/constants';

/**
 * Stops a ringing reminder. Android stops a notification's sound and vibration
 * when it is dismissed, so "open the app to stop it" = dismiss it on open.
 * Home then shows "Did you clock back in?" with the actions.
 */
export async function stopRingingReminder(): Promise<boolean> {
  const shown = await getPresentedNotificationsAsync();
  if (!shown.some((n) => n.request.identifier === REMINDER_ID)) return false;
  await dismissNotificationAsync(REMINDER_ID);
  return true;
}
