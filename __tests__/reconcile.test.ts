import { INITIAL_STATE, reduce } from '../src/core/breakMachine';
import { ALERT_MAX_MS, planReconcile } from '../src/core/reconcile';
import type { BreakState } from '../src/core/types';
import { at, makeSettings } from './helpers';

const T = at(10, 0);
const tracking = reduce(INITIAL_STATE, { type: 'START_BREAK', settings: makeSettings() }, T).state;
const reminderAt = T + 6 * 60_000;
const reminder: BreakState = {
  status: 'REMINDER_SCHEDULED',
  startedAt: T,
  returnedAt: T + 60_000,
  reminderAt,
  snapshot: (tracking as Extract<BreakState, { snapshot: unknown }>).snapshot,
};
const none = { event: null, repair: [], ring: false };

describe('planReconcile: during a break', () => {
  it('derives TIMEOUT once the deadline has passed', () => {
    expect(planReconcile(tracking, T + 120 * 60_000, true, true)).toEqual({ ...none, event: { type: 'TIMEOUT' } });
  });

  it('does nothing while a break runs normally', () => {
    expect(planReconcile(tracking, T + 60_000, true, true)).toEqual(none);
  });

  it('restarts a tracking service the OS killed, only when the app is in front', () => {
    expect(planReconcile(tracking, T + 60_000, false, true).repair).toEqual([
      { type: 'START_TRACKING', breakMessage: "You're on a break ☕", detection: 'gps' },
      { type: 'SCHEDULE_SAFETY_STOP', at: T + 120 * 60_000 },
    ]);
    expect(planReconcile(tracking, T + 60_000, false, false)).toEqual(none);
  });
});

describe('planReconcile: back at the office (ADR 0013)', () => {
  it('waits quietly before the reminder time', () => {
    expect(planReconcile(reminder, reminderAt - 1, true, false)).toEqual(none);
    expect(planReconcile(reminder, reminderAt - 1, true, true)).toEqual(none);
  });

  it('restarts the waiting service if it died, only in front', () => {
    expect(planReconcile(reminder, reminderAt - 1, false, true).repair).toEqual([
      { type: 'START_TRACKING', breakMessage: "You're on a break ☕", detection: 'gps', waitingUntil: reminderAt },
    ]);
    expect(planReconcile(reminder, reminderAt - 1, false, false)).toEqual(none);
  });

  it('rings in the background once due', () => {
    expect(planReconcile(reminder, reminderAt, true, false)).toEqual({ ...none, ring: true });
  });

  it('opening the app when due ends it (that stops the alert)', () => {
    expect(planReconcile(reminder, reminderAt, true, true).event).toEqual({ type: 'REMINDER_FIRED' });
  });

  it('ends by itself after the alert cap', () => {
    expect(planReconcile(reminder, reminderAt + ALERT_MAX_MS, true, false).event).toEqual({ type: 'REMINDER_FIRED' });
  });
});

describe('planReconcile: idle', () => {
  it('stops a leftover service', () => {
    expect(planReconcile(INITIAL_STATE, T, true, true).repair).toEqual([{ type: 'STOP_TRACKING' }]);
    expect(planReconcile(INITIAL_STATE, T, false, true)).toEqual(none);
  });
});
