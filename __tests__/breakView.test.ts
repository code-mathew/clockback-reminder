import { INITIAL_STATE, reduce } from '../src/core/breakMachine';
import { blockerText, describeBreak, formatDuration, lastCheckText } from '../src/core/breakView';
import type { BreakState } from '../src/core/types';
import { at, makeSettings } from './helpers';

const clock = (t: number) => `@${new Date(t).getHours()}:${String(new Date(t).getMinutes()).padStart(2, '0')}`;
const T = at(10, 0);

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [-5000, '0:00'],
    [75_000, '1:15'],
    [3_725_000, '1:02:05'],
    [59_999, '0:59'],
  ])('%p ms → %p', (ms, text) => expect(formatDuration(ms)).toBe(text));
});

describe('describeBreak', () => {
  it('idle, with and without a previous break', () => {
    expect(describeBreak(INITIAL_STATE, T, clock)).toMatchObject({ headline: 'Ready when you are', tone: 'idle' });
    const done = (outcome: 'returned' | 'cancelled' | 'timeout'): BreakState => ({ status: 'IDLE', last: { outcome, at: at(10, 30) } });
    expect(describeBreak(done('returned'), T, clock).detail).toBe('Last break ended at @10:30.');
    expect(describeBreak(done('cancelled'), T, clock).detail).toBe('Last break was cancelled.');
    expect(describeBreak(done('timeout'), T, clock).detail).toBe('Last break hit the time limit at @10:30.');
  });

  it('a Wi-Fi break shows the timer and the Wi-Fi wording', () => {
    const settings = makeSettings({ detection: 'wifi', officeWifi: ['Acme'], breakMessage: 'Tea time' });
    let s = reduce(INITIAL_STATE, { type: 'START_BREAK', settings }, T).state;
    expect(describeBreak(s, T + 75_000, clock)).toEqual({
      label: 'On a break · 1:15',
      headline: 'Tea time',
      detail: 'Waiting for you to leave the office Wi-Fi…',
      tone: 'active',
    });
    s = reduce(s, { type: 'WIFI', ssid: null }, T + 30_000).state;
    s = reduce(s, { type: 'WIFI', ssid: null }, T + 60_000).state;
    expect(describeBreak(s, T + 90_000, clock).detail).toBe(
      'You’re out. When your phone rejoins the office Wi-Fi, you’ll be reminded 5 min later.',
    );
  });

  it('a GPS break uses zone wording', () => {
    const s = reduce(INITIAL_STATE, { type: 'START_BREAK', settings: makeSettings() }, T).state;
    expect(describeBreak(s, T, clock).detail).toBe('Waiting for you to leave the office zone…');
    const out = { ...s, status: 'OUTSIDE' } as BreakState;
    expect(describeBreak(out, T, clock).detail).toBe('You’re out. When you’re back in the office zone, you’ll be reminded 5 min later.');
  });

  it('a scheduled reminder counts down, then reads as sent', () => {
    const s: BreakState = {
      status: 'REMINDER_SCHEDULED',
      startedAt: T,
      returnedAt: at(10, 20),
      reminderAt: at(10, 25),
      snapshot: (reduce(INITIAL_STATE, { type: 'START_BREAK', settings: makeSettings() }, T).state as Extract<BreakState, { snapshot: unknown }>).snapshot,
    };
    expect(describeBreak(s, at(10, 21), clock)).toMatchObject({ label: 'Back at the office', headline: 'Reminder in 4:00' });
    expect(describeBreak(s, at(10, 21), clock).detail).toContain('At @10:25.');
    expect(describeBreak(s, at(10, 26), clock)).toMatchObject({ headline: 'Reminder sent', detail: 'Did you clock back in?' });
  });
});

describe('blockerText', () => {
  it('explains each blocker', () => {
    expect(blockerText('no-wifi')).toMatch(/office Wi-Fi/);
    expect(blockerText('no-office')).toMatch(/office location/);
    expect(blockerText('outside-hours')).toMatch(/office hours/);
  });
});

describe('lastCheckText', () => {
  const start = at(10, 0);
  it('describes the latest check', () => {
    expect(lastCheckText({ at: start + 10_000, seen: 'office' }, start, start + 22_000)).toBe('Last check 12 s ago · on office Wi-Fi');
    expect(lastCheckText({ at: start, seen: 'none' }, start, start + 125_000)).toBe('Last check 2 min ago · not on Wi-Fi');
    expect(lastCheckText({ at: start, seen: 'other' }, start, start)).toBe('Last check 0 s ago · on another Wi-Fi');
    expect(lastCheckText({ at: start, seen: 'unreadable' }, start, start)).toMatch(/hidden/);
    expect(lastCheckText({ at: start, seen: 'gps', accuracyM: 12.4 }, start, start)).toMatch(/GPS ±12 m/);
    expect(lastCheckText({ at: start, seen: 'gps', accuracyM: null }, start, start)).toMatch(/GPS fix/);
  });
  it('ignores checks from before this break', () => {
    expect(lastCheckText({ at: start - 1, seen: 'office' }, start, start)).toBeNull();
    expect(lastCheckText(null, start, start)).toBeNull();
  });
});
