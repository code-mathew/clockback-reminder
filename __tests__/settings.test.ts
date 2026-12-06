import {
  DEFAULT_SETTINGS,
  isValidPortalUrl,
  isValidSettings,
  normalizeSettings,
  validateSettings,
} from '../src/core/settings';
import type { Settings } from '../src/core/types';

const withPatch = (patch: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...patch });

describe('DEFAULT_SETTINGS', () => {
  it('match the spec defaults and are valid', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      office: null,
      radiusM: 150,
      reminderDelayMin: 5,
      reminderTitle: 'Did you clock back in?',
      portalUrl: '',
      maxBreakMin: 120,
      officeHours: { enabled: false, startMin: 480, endMin: 1020, days: [1, 2, 3, 4, 5, 6] },
    });
    expect(validateSettings(DEFAULT_SETTINGS)).toEqual({});
    expect(isValidSettings(DEFAULT_SETTINGS)).toBe(true);
  });
});

describe('isValidPortalUrl', () => {
  it.each([
    ['', true],
    ['   ', true],
    ['https://portal.example.com', true],
    ['http://hr.company.co.in/attendance?x=1#now', true],
    ['https://localhost:3000/clock', true],
    ['portal.example.com', false],
    ['ftp://portal.example.com', false],
    ['https://', false],
    ['https://nodot', false],
    ['https://exa mple.com', false],
    ['javascript:alert(1)', false],
  ])('%p → %p', (url, ok) => {
    expect(isValidPortalUrl(url)).toBe(ok);
  });
});

describe('validateSettings', () => {
  it.each([
    ['radiusM', { radiusM: 90 }],
    ['radiusM', { radiusM: 510 }],
    ['radiusM', { radiusM: Number.NaN }],
    ['reminderDelayMin', { reminderDelayMin: 0 }],
    ['reminderDelayMin', { reminderDelayMin: 31 }],
    ['maxBreakMin', { maxBreakMin: 10 }],
    ['maxBreakMin', { maxBreakMin: 481 }],
    ['breakMessage', { breakMessage: '   ' }],
    ['breakMessage', { breakMessage: 'x'.repeat(101) }],
    ['reminderTitle', { reminderTitle: '' }],
    ['reminderBody', { reminderBody: 'y'.repeat(201) }],
    ['portalUrl', { portalUrl: 'not a url' }],
    ['portalUrl', { portalUrl: `https://a.com/${'p'.repeat(2050)}` }],
    ['office', { office: { lat: 95, lng: 10 } }],
  ] as const)('flags %s for %p', (key, patch) => {
    const errors = validateSettings(withPatch(patch as Partial<Settings>));
    expect(Object.keys(errors)).toEqual([key]);
    expect(isValidSettings(withPatch(patch as Partial<Settings>))).toBe(false);
  });

  it('accepts the range boundaries', () => {
    expect(validateSettings(withPatch({ radiusM: 100, reminderDelayMin: 30, maxBreakMin: 15 }))).toEqual({});
    expect(validateSettings(withPatch({ radiusM: 500, reminderDelayMin: 1, maxBreakMin: 480 }))).toEqual({});
  });

  it('accepts a valid office', () => {
    expect(validateSettings(withPatch({ office: { lat: 12.97, lng: 77.59 } }))).toEqual({});
  });

  it('ignores office hours while they are switched off', () => {
    const off = { ...DEFAULT_SETTINGS.officeHours, enabled: false, days: [] };
    expect(validateSettings(withPatch({ officeHours: off }))).toEqual({});
  });

  it('explains office hour problems', () => {
    const base = { ...DEFAULT_SETTINGS.officeHours, enabled: true };
    expect(validateSettings(withPatch({ officeHours: { ...base, days: [] } })).officeHours).toBe('Pick at least one working day.');
    expect(validateSettings(withPatch({ officeHours: { ...base, startMin: 600, endMin: 540 } })).officeHours).toBe(
      'End time must be after start time.',
    );
    expect(validateSettings(withPatch({ officeHours: { ...base, endMin: 2000 } })).officeHours).toBe('Office hours are not valid.');
  });
});

describe('normalizeSettings', () => {
  it('trims text fields only', () => {
    const s = normalizeSettings(withPatch({ breakMessage: '  Tea  ', reminderTitle: ' T ', reminderBody: ' B ', portalUrl: ' https://a.com ' }));
    expect(s).toMatchObject({ breakMessage: 'Tea', reminderTitle: 'T', reminderBody: 'B', portalUrl: 'https://a.com', radiusM: 150 });
  });
});
