import {
  atMinuteOfDay,
  computeDeadline,
  endOfToday,
  formatMinutes,
  isValidHours,
  isWithinHours,
  minuteOfDay,
  parseMinutes,
} from '../src/core/officeHours';
import type { OfficeHours } from '../src/core/types';
import { at } from './helpers';

const HOURS: OfficeHours = { enabled: true, startMin: 8 * 60, endMin: 17 * 60, days: [1, 2, 3, 4, 5, 6] };
const MONDAY = 7; // 2026-12-07
const SUNDAY = 6; // 2026-12-06

describe('minuteOfDay / atMinuteOfDay', () => {
  it('reads local minutes since midnight', () => {
    expect(minuteOfDay(at(9, 30))).toBe(570);
  });

  it('builds a timestamp on the same local day', () => {
    expect(atMinuteOfDay(at(9, 30), 17 * 60)).toBe(at(17, 0));
  });
});

describe('isWithinHours', () => {
  it('is always true when disabled', () => {
    expect(isWithinHours(at(23, 0, SUNDAY), { ...HOURS, enabled: false })).toBe(true);
  });

  it.each([
    [7, 59, MONDAY, false],
    [8, 0, MONDAY, true],
    [12, 0, MONDAY, true],
    [16, 59, MONDAY, true],
    [17, 0, MONDAY, false],
    [12, 0, SUNDAY, false],
  ])('%p:%p on day %p → %p', (hh, mm, day, expected) => {
    expect(isWithinHours(at(hh, mm, day), HOURS)).toBe(expected);
  });
});

describe('endOfToday', () => {
  it('is today at the end time', () => {
    expect(endOfToday(at(10, 15), HOURS)).toBe(at(17, 0));
  });

  it('is null when disabled', () => {
    expect(endOfToday(at(10, 15), { ...HOURS, enabled: false })).toBeNull();
  });
});

describe('computeDeadline', () => {
  it('uses the max break duration when hours are disabled', () => {
    expect(computeDeadline(at(10, 0), 120, { ...HOURS, enabled: false })).toBe(at(12, 0));
  });

  it('uses the max break duration when it ends before office end', () => {
    expect(computeDeadline(at(10, 0), 120, HOURS)).toBe(at(12, 0));
  });

  it('caps at office end time (break started 16:55)', () => {
    expect(computeDeadline(at(16, 55), 120, HOURS)).toBe(at(17, 0));
  });
});

describe('isValidHours', () => {
  it('accepts a normal day', () => {
    expect(isValidHours(HOURS)).toBe(true);
  });

  it.each([
    ['end before start', { startMin: 600, endMin: 500 }],
    ['equal start and end', { startMin: 600, endMin: 600 }],
    ['no days', { days: [] }],
    ['end past midnight', { endMin: 24 * 60 + 1 }],
    ['negative start', { startMin: -1 }],
    ['fractional minutes', { startMin: 480.5 }],
  ] as const)('rejects %s', (_name, patch) => {
    expect(isValidHours({ ...HOURS, ...patch } as OfficeHours)).toBe(false);
  });
});

describe('formatMinutes / parseMinutes', () => {
  it('formats with leading zeros', () => {
    expect(formatMinutes(485)).toBe('08:05');
  });

  it.each([
    ['08:05', 485],
    ['8:05', 485],
    [' 17:00 ', 1020],
    ['23:59', 1439],
    ['24:00', null],
    ['12:60', null],
    ['noon', null],
    ['', null],
  ])('parses %p → %p', (text, minutes) => {
    expect(parseMinutes(text)).toBe(minutes);
  });
});
