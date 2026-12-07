import {
  addNotificationResponseReceivedListener,
  clearLastNotificationResponseAsync,
  getLastNotificationResponseAsync,
  type NotificationResponse,
} from 'expo-notifications';
import { Linking } from 'react-native';

import { breakDispatcher } from '@/background';
import { REMINDER_ID } from '@/background/constants';
import { interpretTap } from '@/core/notificationAction';

import { stopRingingReminder } from './alarm';
import { ACTION_DONE, ACTION_OPEN_PORTAL } from './notifications';

/** Guards against handling the same tap twice (listener + cold-start lookup). */
const handled = new Set<string>();

async function handle(response: NotificationResponse): Promise<void> {
  const { request, date } = response.notification;
  const key = `${request.identifier}:${date}:${response.actionIdentifier}`;
  if (handled.has(key)) return;
  handled.add(key);

  const tap = interpretTap(request.content.data, response.actionIdentifier, {
    done: ACTION_DONE,
    openPortal: ACTION_OPEN_PORTAL,
  });
  if (tap.stopAlert) await stopRingingReminder().catch(() => {});
  // Only the real reminder changes break state; the Settings test does not.
  if (tap.done && request.identifier === REMINDER_ID) {
    await breakDispatcher.dispatch({ type: 'REMINDER_DONE' }).catch(() => {});
  }
  if (tap.openUrl) await Linking.openURL(tap.openUrl).catch(() => {});
  await clearLastNotificationResponseAsync().catch(() => {});
}

/**
 * Handles reminder button taps: live ones, and the one that launched the app
 * from a fully closed state. Returns an unsubscribe function.
 */
export function listenForReminderTaps(): () => void {
  const sub = addNotificationResponseReceivedListener((r) => {
    handle(r).catch(() => {});
  });
  getLastNotificationResponseAsync()
    .then((r) => (r ? handle(r) : undefined))
    .catch(() => {});
  return () => sub.remove();
}
