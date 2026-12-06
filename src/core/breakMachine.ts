// Pure break state machine. No I/O: it returns the next state plus a list of
// effects, which src/background/effects.ts carries out. See docs/adr/.

import { classify, haversineM, isAccurate, REQUIRED_STREAK } from './geo';
import { computeDeadline, isWithinHours } from './officeHours';
import { isOfficeWifi, WIFI_EXIT_STREAK, WIFI_RETURN_STREAK } from './wifi';
import type {
  BreakEvent,
  BreakOutcome,
  BreakSnapshot,
  BreakState,
  Effect,
  IdleState,
  ReminderState,
  Settings,
  TrackingState,
  Transition,
} from './types';

export const INITIAL_STATE: BreakState = { status: 'IDLE' };

export type StartBlocker = 'no-office' | 'no-wifi' | 'outside-hours';

/** Why a break can't start right now, or null when it can. Shared with the UI. */
export function startBlocker(settings: Settings, now: number): StartBlocker | null {
  if (settings.detection === 'gps' && !settings.office) return 'no-office';
  if (settings.detection === 'wifi' && settings.officeWifi.length === 0) return 'no-wifi';
  if (!isWithinHours(now, settings.officeHours)) return 'outside-hours';
  return null;
}

export function isTracking(state: BreakState): state is TrackingState {
  return state.status === 'WAITING_EXIT' || state.status === 'OUTSIDE';
}

const unchanged = (state: BreakState): Transition => ({ state, effects: [] });

const idle = (outcome: BreakOutcome, now: number): IdleState => ({
  status: 'IDLE',
  last: { outcome, at: now },
});

function snapshotOf(settings: Settings): BreakSnapshot {
  return {
    detection: settings.detection,
    office: settings.detection === 'gps' ? settings.office : null,
    radiusM: settings.radiusM,
    officeWifi: settings.detection === 'wifi' ? [...settings.officeWifi] : [],
    reminderDelayMin: settings.reminderDelayMin,
    breakMessage: settings.breakMessage,
    reminderTitle: settings.reminderTitle,
    reminderBody: settings.reminderBody,
    portalUrl: settings.portalUrl,
  };
}

function startBreak(state: BreakState, settings: Settings, now: number): Transition {
  if (isTracking(state)) return unchanged(state); // already on a break
  if (startBlocker(settings, now)) return unchanged(state);
  const snapshot = snapshotOf(settings);

  const deadlineAt = computeDeadline(now, settings.maxBreakMin, settings.officeHours);
  const effects: Effect[] = [];
  if (state.status === 'REMINDER_SCHEDULED') effects.push({ type: 'CANCEL_REMINDER' }, { type: 'STOP_ALERT' }); // ADR 0007
  effects.push(
    { type: 'START_TRACKING', breakMessage: snapshot.breakMessage, detection: snapshot.detection },
    { type: 'SCHEDULE_SAFETY_STOP', at: deadlineAt },
  );

  // ADR 0004: always wait to see the user leave first.
  return {
    state: { status: 'WAITING_EXIT', startedAt: now, deadlineAt, snapshot, streak: 0 },
    effects,
  };
}

function timeout(now: number): Transition {
  return {
    state: idle('timeout', now),
    effects: [{ type: 'STOP_TRACKING' }, { type: 'NOTIFY_SAFETY_STOP' }],
  };
}

type Zone = 'inside' | 'outside' | 'band';

/**
 * Moves a tracking state towards its target zone. `required` consecutive
 * readings in the target zone are needed; any other reading resets the streak.
 */
function advance(state: TrackingState, zone: Zone, required: number, now: number): Transition {
  const target = state.status === 'WAITING_EXIT' ? 'outside' : 'inside';

  if (zone !== target) {
    return state.streak === 0 ? unchanged(state) : { state: { ...state, streak: 0 }, effects: [] };
  }

  const streak = state.streak + 1;
  if (streak < required) return { state: { ...state, streak }, effects: [] };

  if (state.status === 'WAITING_EXIT') {
    return { state: { ...state, status: 'OUTSIDE', streak: 0 }, effects: [] };
  }

  // Back inside: stop tracking immediately and schedule the reminder.
  const { snapshot } = state;
  const reminderAt = now + snapshot.reminderDelayMin * 60_000;
  const next: ReminderState = {
    status: 'REMINDER_SCHEDULED',
    startedAt: state.startedAt,
    returnedAt: now,
    reminderAt,
    snapshot,
  };
  return {
    state: next,
    effects: [
      { type: 'CANCEL_SAFETY_STOP' },
      {
        type: 'SCHEDULE_REMINDER',
        at: reminderAt,
        title: snapshot.reminderTitle,
        body: snapshot.reminderBody,
        portalUrl: snapshot.portalUrl,
      },
      // Keep the service (no more checks) until the alert has rung (ADR 0013).
      { type: 'START_TRACKING', breakMessage: snapshot.breakMessage, detection: snapshot.detection, waitingUntil: reminderAt },
    ],
  };
}

function onLocation(state: TrackingState, event: Extract<BreakEvent, { type: 'LOCATION' }>, now: number): Transition {
  if (now >= state.deadlineAt) return timeout(now);
  const { office, radiusM, detection } = state.snapshot;
  if (detection !== 'gps' || !office) return unchanged(state); // Wi-Fi break: GPS fixes are not used
  if (!isAccurate(event.reading.accuracyM)) return unchanged(state); // ignored, streak kept
  return advance(state, classify(haversineM(event.reading, office), radiusM), REQUIRED_STREAK, now);
}

function onWifi(state: TrackingState, event: Extract<BreakEvent, { type: 'WIFI' }>, now: number): Transition {
  if (now >= state.deadlineAt) return timeout(now);
  if (state.snapshot.detection !== 'wifi') return unchanged(state);
  const zone: Zone = isOfficeWifi(event.ssid, state.snapshot.officeWifi) ? 'inside' : 'outside';
  const required = state.status === 'WAITING_EXIT' ? WIFI_EXIT_STREAK : WIFI_RETURN_STREAK;
  return advance(state, zone, required, now);
}

export function reduce(state: BreakState, event: BreakEvent, now: number): Transition {
  switch (event.type) {
    case 'START_BREAK':
      return startBreak(state, event.settings, now);

    case 'LOCATION':
      return isTracking(state) ? onLocation(state, event, now) : unchanged(state);

    case 'WIFI':
      return isTracking(state) ? onWifi(state, event, now) : unchanged(state);

    case 'TIMEOUT':
      return isTracking(state) ? timeout(now) : unchanged(state);

    case 'CANCEL_BREAK':
      if (state.status === 'IDLE') return unchanged(state);
      // Clean up everything; effects are idempotent.
      return {
        state: idle('cancelled', now),
        effects: [{ type: 'STOP_TRACKING' }, { type: 'CANCEL_SAFETY_STOP' }, { type: 'CANCEL_REMINDER' }, { type: 'STOP_ALERT' }],
      };

    case 'REMINDER_DONE':
      return state.status === 'REMINDER_SCHEDULED'
        ? {
            state: idle('returned', now),
            effects: [{ type: 'CANCEL_REMINDER' }, { type: 'STOP_ALERT' }, { type: 'STOP_TRACKING' }],
          }
        : unchanged(state);

    case 'REMINDER_FIRED':
      // Only once the reminder time has really passed (it's derived by reconcile from the clock).
      return state.status === 'REMINDER_SCHEDULED' && now >= state.reminderAt
        ? // The notification stays in the shade; the alert and the service end.
          { state: idle('returned', now), effects: [{ type: 'STOP_ALERT' }, { type: 'STOP_TRACKING' }] }
        : unchanged(state);
  }
}
