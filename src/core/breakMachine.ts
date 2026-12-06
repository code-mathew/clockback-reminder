// Pure break state machine. No I/O: it returns the next state plus a list of
// effects, which src/background/effects.ts carries out. See docs/adr/.

import { classify, haversineM, isAccurate, REQUIRED_STREAK } from './geo';
import { computeDeadline, isWithinHours } from './officeHours';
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

export type StartBlocker = 'no-office' | 'outside-hours';

/** Why a break can't start right now, or null when it can. Shared with the UI. */
export function startBlocker(settings: Settings, now: number): StartBlocker | null {
  if (!settings.office) return 'no-office';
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

function snapshotOf(settings: Settings): BreakSnapshot | null {
  if (!settings.office) return null;
  return {
    office: settings.office,
    radiusM: settings.radiusM,
    reminderDelayMin: settings.reminderDelayMin,
    breakMessage: settings.breakMessage,
    reminderTitle: settings.reminderTitle,
    reminderBody: settings.reminderBody,
    portalUrl: settings.portalUrl,
  };
}

function startBreak(state: BreakState, settings: Settings, now: number): Transition {
  if (isTracking(state)) return unchanged(state); // already on a break
  const snapshot = snapshotOf(settings);
  if (!snapshot || startBlocker(settings, now)) return unchanged(state);

  const deadlineAt = computeDeadline(now, settings.maxBreakMin, settings.officeHours);
  const effects: Effect[] = [];
  if (state.status === 'REMINDER_SCHEDULED') effects.push({ type: 'CANCEL_REMINDER' }); // ADR 0007
  effects.push(
    { type: 'START_TRACKING', breakMessage: snapshot.breakMessage },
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

function onLocation(state: TrackingState, event: Extract<BreakEvent, { type: 'LOCATION' }>, now: number): Transition {
  if (now >= state.deadlineAt) return timeout(now);

  const { reading } = event;
  if (!isAccurate(reading.accuracyM)) return unchanged(state); // ignored, streak kept

  const zone = classify(haversineM(reading, state.snapshot.office), state.snapshot.radiusM);
  const target = state.status === 'WAITING_EXIT' ? 'outside' : 'inside';

  if (zone !== target) {
    return state.streak === 0 ? unchanged(state) : { state: { ...state, streak: 0 }, effects: [] };
  }

  const streak = state.streak + 1;
  if (streak < REQUIRED_STREAK) return { state: { ...state, streak }, effects: [] };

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
      { type: 'STOP_TRACKING' },
      { type: 'CANCEL_SAFETY_STOP' },
      {
        type: 'SCHEDULE_REMINDER',
        at: reminderAt,
        title: snapshot.reminderTitle,
        body: snapshot.reminderBody,
        portalUrl: snapshot.portalUrl,
      },
    ],
  };
}

export function reduce(state: BreakState, event: BreakEvent, now: number): Transition {
  switch (event.type) {
    case 'START_BREAK':
      return startBreak(state, event.settings, now);

    case 'LOCATION':
      return isTracking(state) ? onLocation(state, event, now) : unchanged(state);

    case 'TIMEOUT':
      return isTracking(state) ? timeout(now) : unchanged(state);

    case 'CANCEL_BREAK':
      if (state.status === 'IDLE') return unchanged(state);
      // Clean up everything; effects are idempotent.
      return {
        state: idle('cancelled', now),
        effects: [{ type: 'STOP_TRACKING' }, { type: 'CANCEL_SAFETY_STOP' }, { type: 'CANCEL_REMINDER' }],
      };

    case 'REMINDER_DONE':
      return state.status === 'REMINDER_SCHEDULED'
        ? { state: idle('returned', now), effects: [{ type: 'CANCEL_REMINDER' }] }
        : unchanged(state);

    case 'REMINDER_FIRED':
      // Only once the reminder time has really passed (it's derived by reconcile from the clock).
      return state.status === 'REMINDER_SCHEDULED' && now >= state.reminderAt
        ? { state: idle('returned', now), effects: [] }
        : unchanged(state);
  }
}
