import { INITIAL_STATE, isTracking, reduce, startBlocker } from '../src/core/breakMachine';
import type { BreakEvent, BreakState, Effect, Settings, Transition } from '../src/core/types';
import { at, makeSettings, reading } from './helpers';

const T0 = at(10, 0);
const MIN = 60_000;

const start = (settings: Settings = makeSettings()): BreakEvent => ({ type: 'START_BREAK', settings });
const loc = (metres: number, accuracyM: number | null = 10): BreakEvent => ({
  type: 'LOCATION',
  reading: reading(metres, accuracyM),
});
const types = (effects: Effect[]) => effects.map((e) => e.type);

/** Feeds events one minute apart starting at `t`, returning the final transition. */
function run(state: BreakState, events: BreakEvent[], t = T0): Transition {
  let result: Transition = { state, effects: [] };
  events.forEach((event, i) => {
    result = reduce(result.state, event, t + i * MIN);
  });
  return result;
}

const started = () => reduce(INITIAL_STATE, start(), T0).state;
const outside = () => run(started(), [loc(500), loc(500)]).state;

describe('START_BREAK', () => {
  it('goes IDLE → WAITING_EXIT, starts tracking and schedules the safety stop', () => {
    const { state, effects } = reduce(INITIAL_STATE, start(), T0);
    expect(state).toMatchObject({ status: 'WAITING_EXIT', startedAt: T0, deadlineAt: T0 + 120 * MIN, streak: 0 });
    expect(effects).toEqual([
      { type: 'START_TRACKING', breakMessage: "You're on a break ☕", detection: 'gps' },
      { type: 'SCHEDULE_SAFETY_STOP', at: T0 + 120 * MIN },
    ]);
  });

  it('always starts in WAITING_EXIT, even when the user is already outside (ADR 0004)', () => {
    expect(reduce(INITIAL_STATE, start(), T0).state.status).toBe('WAITING_EXIT');
  });

  it('snapshots settings so later edits do not affect the running break (ADR 0006)', () => {
    const settings = makeSettings({ radiusM: 200, reminderDelayMin: 7, breakMessage: 'Tea' });
    const state = reduce(INITIAL_STATE, start(settings), T0).state;
    expect(state).toMatchObject({ snapshot: { radiusM: 200, reminderDelayMin: 7, breakMessage: 'Tea' } });
    settings.radiusM = 999;
    expect(state).toMatchObject({ snapshot: { radiusM: 200 } });
  });

  it('caps the deadline at office end time', () => {
    const hours = { enabled: true, startMin: 480, endMin: 1020, days: [1, 2, 3, 4, 5, 6] as Settings['officeHours']['days'] };
    const state = reduce(INITIAL_STATE, start(makeSettings({ officeHours: hours })), at(16, 55)).state;
    expect(state).toMatchObject({ deadlineAt: at(17, 0) });
  });

  it('is ignored without an office location', () => {
    const result = reduce(INITIAL_STATE, start(makeSettings({ office: null })), T0);
    expect(result).toEqual({ state: INITIAL_STATE, effects: [] });
  });

  it('is ignored outside office hours', () => {
    const hours = { enabled: true, startMin: 480, endMin: 1020, days: [1, 2, 3, 4, 5, 6] as Settings['officeHours']['days'] };
    const result = reduce(INITIAL_STATE, start(makeSettings({ officeHours: hours })), at(18, 0));
    expect(result).toEqual({ state: INITIAL_STATE, effects: [] });
  });

  it('is ignored while a break is already being tracked', () => {
    const s = started();
    expect(reduce(s, start(), T0 + MIN)).toEqual({ state: s, effects: [] });
    const o = outside();
    expect(reduce(o, start(), T0 + 5 * MIN)).toEqual({ state: o, effects: [] });
  });

  it('cancels a pending reminder and starts a fresh break (ADR 0007)', () => {
    const scheduled = run(outside(), [loc(0), loc(0)], T0 + 10 * MIN).state;
    expect(scheduled.status).toBe('REMINDER_SCHEDULED');
    const { state, effects } = reduce(scheduled, start(), T0 + 13 * MIN);
    expect(state).toMatchObject({ status: 'WAITING_EXIT', startedAt: T0 + 13 * MIN });
    expect(types(effects)).toEqual(['CANCEL_REMINDER', 'STOP_ALERT', 'START_TRACKING', 'SCHEDULE_SAFETY_STOP']);
  });
});

describe('WAITING_EXIT', () => {
  it('needs 2 consecutive outside readings to become OUTSIDE', () => {
    const one = reduce(started(), loc(500), T0 + MIN);
    expect(one.state).toMatchObject({ status: 'WAITING_EXIT', streak: 1 });
    expect(one.effects).toEqual([]);
    const two = reduce(one.state, loc(500), T0 + 2 * MIN);
    expect(two.state).toMatchObject({ status: 'OUTSIDE', streak: 0 });
    expect(two.effects).toEqual([]);
  });

  it('stays put while inside', () => {
    const { state } = run(started(), [loc(0), loc(10), loc(100)], T0 + MIN);
    expect(state).toMatchObject({ status: 'WAITING_EXIT', streak: 0 });
  });

  it('resets the streak on a band reading', () => {
    const { state } = run(started(), [loc(500), loc(160), loc(500)], T0 + MIN);
    expect(state).toMatchObject({ status: 'WAITING_EXIT', streak: 1 });
  });

  it('resets the streak on an inside reading', () => {
    const { state } = run(started(), [loc(500), loc(20), loc(500)], T0 + MIN);
    expect(state).toMatchObject({ status: 'WAITING_EXIT', streak: 1 });
  });

  it('ignores inaccurate readings without resetting the streak', () => {
    const { state } = run(started(), [loc(500), loc(10, 250), loc(500)], T0 + MIN);
    expect(state.status).toBe('OUTSIDE');
  });

  it('ignores readings without an accuracy value', () => {
    const { state } = run(started(), [loc(500, null), loc(500, null)], T0 + MIN);
    expect(state).toMatchObject({ status: 'WAITING_EXIT', streak: 0 });
  });
});

describe('OUTSIDE', () => {
  it('needs 2 consecutive inside readings, then stops tracking and schedules the reminder', () => {
    const o = outside();
    const one = reduce(o, loc(0), T0 + 20 * MIN);
    expect(one.state).toMatchObject({ status: 'OUTSIDE', streak: 1 });
    const t = T0 + 21 * MIN;
    const { state, effects } = reduce(one.state, loc(0), t);
    expect(state).toEqual({
      status: 'REMINDER_SCHEDULED',
      startedAt: T0,
      returnedAt: t,
      reminderAt: t + 5 * MIN,
      snapshot: (o as { snapshot: unknown }).snapshot,
    });
    expect(effects).toEqual([
      { type: 'CANCEL_SAFETY_STOP' },
      {
        type: 'SCHEDULE_REMINDER',
        at: t + 5 * MIN,
        title: 'Did you clock back in?',
        body: 'Tap to open the portal and resume your clock.',
        portalUrl: 'https://portal.example.com',
      },
      // The service stays on (no checks) so the alert can ring on time (ADR 0013).
      { type: 'START_TRACKING', breakMessage: "You're on a break ☕", detection: 'gps', waitingUntil: t + 5 * MIN },
    ]);
  });

  it('does not count jitter at the zone edge as a return', () => {
    // Readings bouncing around the 150 m edge: 140 / 160 are in the band, never "inside".
    const { state } = run(outside(), [loc(140), loc(160), loc(140), loc(160), loc(130)], T0 + 10 * MIN);
    expect(state).toMatchObject({ status: 'OUTSIDE', streak: 0 });
  });

  it('resets the streak when a reading is outside again', () => {
    const { state } = run(outside(), [loc(0), loc(500), loc(0)], T0 + 10 * MIN);
    expect(state).toMatchObject({ status: 'OUTSIDE', streak: 1 });
  });

  it('ignores inaccurate readings', () => {
    const { state } = run(outside(), [loc(0, 150), loc(0, 150)], T0 + 10 * MIN);
    expect(state).toMatchObject({ status: 'OUTSIDE', streak: 0 });
  });
});

describe('timeouts', () => {
  it('a location update at/after max duration ends the break with a safety stop', () => {
    const { state, effects } = reduce(outside(), loc(500), T0 + 120 * MIN);
    expect(state).toEqual({ status: 'IDLE', last: { outcome: 'timeout', at: T0 + 120 * MIN } });
    expect(effects).toEqual([{ type: 'STOP_TRACKING' }, { type: 'NOTIFY_SAFETY_STOP' }]);
  });

  it('a location update after office end time ends the break', () => {
    const hours = { enabled: true, startMin: 480, endMin: 1020, days: [1, 2, 3, 4, 5, 6] as Settings['officeHours']['days'] };
    const s = reduce(INITIAL_STATE, start(makeSettings({ officeHours: hours })), at(16, 30)).state;
    const { state } = reduce(s, loc(0), at(17, 0));
    expect(state).toMatchObject({ status: 'IDLE', last: { outcome: 'timeout' } });
  });

  it('even an inside reading after the deadline is a timeout, not a return', () => {
    const { state, effects } = run(outside(), [loc(0), loc(0)], T0 + 119 * MIN);
    expect(state).toMatchObject({ status: 'IDLE', last: { outcome: 'timeout' } });
    expect(types(effects)).toEqual(['STOP_TRACKING', 'NOTIFY_SAFETY_STOP']);
  });

  it('TIMEOUT ends WAITING_EXIT and OUTSIDE', () => {
    for (const s of [started(), outside()]) {
      const { state, effects } = reduce(s, { type: 'TIMEOUT' }, T0 + 120 * MIN);
      expect(state.status).toBe('IDLE');
      expect(types(effects)).toEqual(['STOP_TRACKING', 'NOTIFY_SAFETY_STOP']);
    }
  });

  it('TIMEOUT is ignored when not tracking', () => {
    const scheduled = run(outside(), [loc(0), loc(0)], T0 + 10 * MIN).state;
    expect(reduce(scheduled, { type: 'TIMEOUT' }, T0 + 200 * MIN).effects).toEqual([]);
    expect(reduce(INITIAL_STATE, { type: 'TIMEOUT' }, T0)).toEqual({ state: INITIAL_STATE, effects: [] });
  });
});

describe('CANCEL_BREAK', () => {
  const cleanup = ['STOP_TRACKING', 'CANCEL_SAFETY_STOP', 'CANCEL_REMINDER', 'STOP_ALERT'];

  it.each([
    ['WAITING_EXIT', () => started()],
    ['OUTSIDE', () => outside()],
    ['REMINDER_SCHEDULED', () => run(outside(), [loc(0), loc(0)], T0 + 10 * MIN).state],
  ])('from %s → IDLE and cleans everything up', (_name, make) => {
    const { state, effects } = reduce(make(), { type: 'CANCEL_BREAK' }, T0 + 30 * MIN);
    expect(state).toEqual({ status: 'IDLE', last: { outcome: 'cancelled', at: T0 + 30 * MIN } });
    expect(types(effects)).toEqual(cleanup);
  });

  it('is a no-op when IDLE', () => {
    expect(reduce(INITIAL_STATE, { type: 'CANCEL_BREAK' }, T0)).toEqual({ state: INITIAL_STATE, effects: [] });
  });
});

describe('reminder', () => {
  const scheduled = () => run(outside(), [loc(0), loc(0)], T0 + 10 * MIN); // returned at T0+11, reminder at T0+16

  it('REMINDER_DONE → IDLE and dismisses the reminder', () => {
    const { state, effects } = reduce(scheduled().state, { type: 'REMINDER_DONE' }, T0 + 17 * MIN);
    expect(state).toEqual({ status: 'IDLE', last: { outcome: 'returned', at: T0 + 17 * MIN } });
    expect(effects).toEqual([{ type: 'CANCEL_REMINDER' }, { type: 'STOP_ALERT' }, { type: 'STOP_TRACKING' }]);
  });

  it('REMINDER_FIRED → IDLE once the reminder time has passed', () => {
    const { state, effects } = reduce(scheduled().state, { type: 'REMINDER_FIRED' }, T0 + 16 * MIN);
    expect(state).toMatchObject({ status: 'IDLE', last: { outcome: 'returned' } });
    expect(effects).toEqual([{ type: 'STOP_ALERT' }, { type: 'STOP_TRACKING' }]);
  });

  it('REMINDER_FIRED before the reminder time is ignored', () => {
    const s = scheduled().state;
    expect(reduce(s, { type: 'REMINDER_FIRED' }, T0 + 15 * MIN)).toEqual({ state: s, effects: [] });
  });

  it('location updates are ignored once tracking has stopped', () => {
    const s = scheduled().state;
    expect(reduce(s, loc(500), T0 + 12 * MIN)).toEqual({ state: s, effects: [] });
  });

  it('reminder events are ignored when no reminder is pending', () => {
    for (const type of ['REMINDER_DONE', 'REMINDER_FIRED'] as const) {
      expect(reduce(started(), { type }, T0 + MIN).effects).toEqual([]);
      expect(reduce(INITIAL_STATE, { type }, T0)).toEqual({ state: INITIAL_STATE, effects: [] });
    }
  });
});

describe('full scenarios', () => {
  it('started inside: no reminder until the user leaves and comes back', () => {
    // Sitting at the desk for a while does nothing.
    let r = run(started(), [loc(5), loc(8), loc(3), loc(6)], T0 + MIN);
    expect(r.state.status).toBe('WAITING_EXIT');
    // Walk out, then back in.
    r = run(r.state, [loc(300), loc(400), loc(350), loc(60), loc(20)], T0 + 10 * MIN);
    expect(r.state.status).toBe('REMINDER_SCHEDULED');
  });

  it('started outside: reminder X minutes after re-entering', () => {
    const r = run(started(), [loc(800), loc(800), loc(700), loc(100), loc(40)], T0 + MIN);
    expect(r.state).toMatchObject({ status: 'REMINDER_SCHEDULED', reminderAt: T0 + 5 * MIN + 5 * MIN });
  });
});

describe('helpers', () => {
  it('isTracking is true only while waiting or outside', () => {
    expect(isTracking(INITIAL_STATE)).toBe(false);
    expect(isTracking(started())).toBe(true);
    expect(isTracking(outside())).toBe(true);
  });

  it('startBlocker explains why a break cannot start', () => {
    const hours = { enabled: true, startMin: 480, endMin: 1020, days: [1, 2, 3, 4, 5, 6] as Settings['officeHours']['days'] };
    expect(startBlocker(makeSettings(), T0)).toBeNull();
    expect(startBlocker(makeSettings({ office: null }), T0)).toBe('no-office');
    expect(startBlocker(makeSettings({ officeHours: hours }), at(7, 0))).toBe('outside-hours');
  });
});

describe('office Wi-Fi detection (ADR 0012)', () => {
  const T = at(10, 0);
  const wifiSettings = makeSettings({ detection: 'wifi', officeWifi: ['Acme-Staff'], office: null });
  const wifi = (ssid: string | null): BreakEvent => ({ type: 'WIFI', ssid });
  const run = (events: BreakEvent[], from = reduce(INITIAL_STATE, start(wifiSettings), T).state) => {
    let state = from;
    let effects: Effect[] = [];
    events.forEach((e, i) => {
      const r = reduce(state, e, T + (i + 1) * 30_000);
      state = r.state;
      effects = r.effects;
    });
    return { state, effects };
  };

  it('starts without an office location and snapshots the networks', () => {
    const { state } = reduce(INITIAL_STATE, start(wifiSettings), T);
    expect(state).toMatchObject({
      status: 'WAITING_EXIT',
      snapshot: { detection: 'wifi', officeWifi: ['Acme-Staff'], office: null },
    });
  });

  it('cannot start without an office Wi-Fi', () => {
    const s = makeSettings({ detection: 'wifi', officeWifi: [] });
    expect(startBlocker(s, T)).toBe('no-wifi');
    expect(reduce(INITIAL_STATE, start(s), T).state).toEqual(INITIAL_STATE);
  });

  it('a GPS break still needs an office, a Wi-Fi break does not', () => {
    expect(startBlocker(makeSettings({ detection: 'gps', office: null }), T)).toBe('no-office');
    expect(startBlocker(wifiSettings, T)).toBeNull();
  });

  it('needs two off-Wi-Fi checks in a row to count as left', () => {
    expect(run([wifi(null)]).state).toMatchObject({ status: 'WAITING_EXIT', streak: 1 });
    expect(run([wifi(null), wifi('Acme-Staff')]).state).toMatchObject({ status: 'WAITING_EXIT', streak: 0 });
    expect(run([wifi(null), wifi('Tea-Shop')]).state).toMatchObject({ status: 'OUTSIDE', streak: 0 });
  });

  it('one check back on the office Wi-Fi schedules the reminder', () => {
    const { state, effects } = run([wifi(null), wifi(null), wifi('Acme-Staff')]);
    expect(state).toMatchObject({ status: 'REMINDER_SCHEDULED', returnedAt: T + 90_000, reminderAt: T + 90_000 + 5 * 60_000 });
    expect(effects.map((e) => e.type)).toEqual(['CANCEL_SAFETY_STOP', 'SCHEDULE_REMINDER', 'START_TRACKING']);
  });

  it('other networks and no Wi-Fi keep you outside', () => {
    expect(run([wifi(null), wifi(null), wifi('Tea-Shop'), wifi(null)]).state).toMatchObject({ status: 'OUTSIDE' });
  });

  it('ignores GPS fixes during a Wi-Fi break', () => {
    const r = run([{ type: 'LOCATION', reading: reading(5000) }, { type: 'LOCATION', reading: reading(5000) }]);
    expect(r.state).toMatchObject({ status: 'WAITING_EXIT', streak: 0 });
  });

  it('ignores Wi-Fi readings during a GPS break', () => {
    const gps = reduce(INITIAL_STATE, start(makeSettings()), T).state;
    expect(run([wifi(null), wifi(null)], gps).state).toMatchObject({ status: 'WAITING_EXIT', streak: 0 });
  });

  it('a Wi-Fi reading past the deadline ends the break', () => {
    const s = reduce(INITIAL_STATE, start(wifiSettings), T).state;
    const r = reduce(s, wifi(null), T + 121 * 60_000);
    expect(r.state).toMatchObject({ status: 'IDLE', last: { outcome: 'timeout' } });
  });

  it('Wi-Fi readings do nothing when idle', () => {
    expect(reduce(INITIAL_STATE, wifi('Acme-Staff'), T)).toEqual({ state: INITIAL_STATE, effects: [] });
  });
});
