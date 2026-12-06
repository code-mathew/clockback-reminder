// Derives events from the clock and the OS instead of relying on callbacks
// that may never run (ADR 0003). Pure: the caller supplies `now` and whether
// the location service is actually running.

import { isTracking } from './breakMachine';
import type { BreakEvent, BreakState, Effect } from './types';

/** The alert rings at most this long when nobody opens the app (ADR 0013). */
export const ALERT_MAX_MS = 10 * 60_000;

export type ReconcilePlan = {
  /** Event to dispatch first, if the clock says something already happened. */
  event: BreakEvent | null;
  /** Effects to re-run because the OS dropped them (e.g. after reboot or force-stop). */
  repair: Effect[];
  /** The reminder is due and should be ringing now (background only). */
  ring: boolean;
};

const none = (): ReconcilePlan => ({ event: null, repair: [], ring: false });

export function planReconcile(state: BreakState, now: number, trackingRunning: boolean, foreground: boolean): ReconcilePlan {
  if (isTracking(state)) {
    if (now >= state.deadlineAt) return { ...none(), event: { type: 'TIMEOUT' } };
    // The service died during a break. Restart it, but only while the app is
    // in front (Android forbids starting it from the background).
    if (!trackingRunning && foreground) {
      return {
        ...none(),
        repair: [
          { type: 'START_TRACKING', breakMessage: state.snapshot.breakMessage, detection: state.snapshot.detection },
          { type: 'SCHEDULE_SAFETY_STOP', at: state.deadlineAt },
        ],
      };
    }
    return none();
  }

  if (state.status === 'REMINDER_SCHEDULED') {
    const due = now >= state.reminderAt;
    // Opening the app ends it (that is how the alert is stopped), and so does the cap.
    if (due && (foreground || now >= state.reminderAt + ALERT_MAX_MS)) {
      return { ...none(), event: { type: 'REMINDER_FIRED' } };
    }
    if (due) return { ...none(), ring: true };
    // Waiting for the reminder: keep the service alive so the alert can start on time.
    if (!trackingRunning && foreground) {
      return {
        ...none(),
        repair: [
          {
            type: 'START_TRACKING',
            breakMessage: state.snapshot.breakMessage,
            detection: state.snapshot.detection,
            waitingUntil: state.reminderAt,
          },
        ],
      };
    }
    return none();
  }

  // IDLE: nothing should be running.
  return { ...none(), repair: trackingRunning ? [{ type: 'STOP_TRACKING' }] : [] };
}
