import { INITIAL_STATE, reduce } from '../src/core/breakMachine';
import { planReconcile } from '../src/core/reconcile';
import type { BreakState } from '../src/core/types';
import { at, makeSettings } from './helpers';

const T = at(10, 0);
const tracking = reduce(INITIAL_STATE, { type: 'START_BREAK', settings: makeSettings() }, T).state;
const reminder: BreakState = {
  status: 'REMINDER_SCHEDULED',
  startedAt: T,
  returnedAt: T + 60_000,
  reminderAt: T + 6 * 60_000,
  snapshot: (tracking as Extract<BreakState, { snapshot: unknown }>).snapshot,
};

describe('planReconcile', () => {
  it('derives TIMEOUT once the deadline has passed', () => {
    expect(planReconcile(tracking, T + 120 * 60_000, true, true)).toEqual({ event: { type: 'TIMEOUT' }, repair: [] });
  });

  it('does nothing while a break runs normally', () => {
    expect(planReconcile(tracking, T + 60_000, true, true)).toEqual({ event: null, repair: [] });
  });

  it('restarts a tracking service the OS killed, only when the app is in front', () => {
    expect(planReconcile(tracking, T + 60_000, false, true).repair).toEqual([
      { type: 'START_TRACKING', breakMessage: "You're on a break ☕", detection: 'gps' },
      { type: 'SCHEDULE_SAFETY_STOP', at: T + 120 * 60_000 },
    ]);
    expect(planReconcile(tracking, T + 60_000, false, false)).toEqual({ event: null, repair: [] });
  });

  it('derives REMINDER_FIRED once the reminder time has passed', () => {
    expect(planReconcile(reminder, T + 6 * 60_000, false, true).event).toEqual({ type: 'REMINDER_FIRED' });
    expect(planReconcile(reminder, T + 5 * 60_000, false, true)).toEqual({ event: null, repair: [] });
  });

  it('stops a leftover service when no break is tracking', () => {
    expect(planReconcile(reminder, T + 2 * 60_000, true, true).repair).toEqual([{ type: 'STOP_TRACKING' }]);
    expect(planReconcile(INITIAL_STATE, T, true, true).repair).toEqual([{ type: 'STOP_TRACKING' }]);
    expect(planReconcile(INITIAL_STATE, T, false, true)).toEqual({ event: null, repair: [] });
  });
});
