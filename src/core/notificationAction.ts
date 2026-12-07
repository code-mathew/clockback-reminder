// What a tap on the reminder notification means. Pure (tested); the caller
// carries it out.

export type ReminderTap = {
  /** Stop vibration/flashlight/tone and dismiss the notification. */
  stopAlert: boolean;
  /** End the reminder (REMINDER_DONE) — "I've clocked in". */
  done: boolean;
  /** Link to open, if any. */
  openUrl: string | null;
};

export const DEFAULT_ACTION = 'expo.modules.notifications.actions.DEFAULT';

/**
 * `data` is the notification payload; `action` the button id (or the default
 * tap). Non-reminder notifications (safety stop, tracking) need nothing.
 */
export function interpretTap(data: unknown, action: string, actions: { done: string; openPortal: string }): ReminderTap {
  const d = (data ?? {}) as { kind?: unknown; portalUrl?: unknown };
  const none = { stopAlert: false, done: false, openUrl: null };
  if (d.kind !== 'reminder') return none;
  const portal = typeof d.portalUrl === 'string' && /^https?:\/\//i.test(d.portalUrl) ? d.portalUrl : null;
  if (action === actions.done) return { stopAlert: true, done: true, openUrl: null };
  if (action === actions.openPortal) return { stopAlert: true, done: true, openUrl: portal };
  // A plain tap opens the app, which stops the alert; Home asks what to do.
  return { stopAlert: true, done: false, openUrl: null };
}
