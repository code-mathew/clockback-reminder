// Derives events from the clock and the OS instead of relying on callbacks
// that may never run (ADR 0003). Pure: the caller supplies `now` and whether
// the location service is actually running.

import { isTracking } from './breakMachine';
import type { BreakEvent, BreakState, Effect } from './types';

export type ReconcilePlan = {
  /** Event to dispatch first, if the clock says something already happened. */
  event: BreakEvent | null;
  /** Effects to re-run because the OS dropped them (e.g. after reboot or force-stop). */
  repair: Effect[];
};

export function planReconcile(state: BreakState, now: number, trackingRunning: boolean, canStartTracking: boolean): ReconcilePlan {
  if (isTracking(state)) {
    if (now >= state.deadlineAt) return { event: { type: 'TIMEOUT' }, repair: [] };
    // ADR 0010 / plan #10: the service died during a break. Restart it, but only
    // while the app is in front (Android forbids starting it from the background).
    if (!trackingRunning && canStartTracking) {
      return {
        event: null,
        repair: [
          { type: 'START_TRACKING', breakMessage: state.snapshot.breakMessage, detection: state.snapshot.detection },
          { type: 'SCHEDULE_SAFETY_STOP', at: state.deadlineAt },
        ],
      };
    }
    return { event: null, repair: [] };
  }

  if (state.status === 'REMINDER_SCHEDULED') {
    if (now >= state.reminderAt) return { event: { type: 'REMINDER_FIRED' }, repair: [] };
    // Tracking must be off once you are back; stop a leftover service.
    return { event: null, repair: trackingRunning ? [{ type: 'STOP_TRACKING' }] : [] };
  }

  // IDLE: nothing should be running.
  return { event: null, repair: trackingRunning ? [{ type: 'STOP_TRACKING' }] : [] };
}
