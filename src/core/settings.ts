import { isValidHours } from './officeHours';
import type { Settings } from './types';
import { MAX_OFFICE_WIFI, MAX_SSID_LENGTH, normalizeSsid } from './wifi';

export const LIMITS = {
  radiusM: { min: 100, max: 500, step: 10 },
  reminderDelayMin: { min: 1, max: 30, step: 1 },
  maxBreakMin: { min: 15, max: 480, step: 15 },
  breakMessage: { max: 100 },
  reminderTitle: { max: 60 },
  reminderBody: { max: 200 },
  portalUrl: { max: 2048 },
  officeWifi: { maxCount: MAX_OFFICE_WIFI, maxLength: MAX_SSID_LENGTH },
} as const;

export const DEFAULT_SETTINGS: Settings = {
  detection: 'wifi',
  officeWifi: [],
  office: null,
  radiusM: 150,
  reminderDelayMin: 5,
  breakMessage: "You're on a break ☕",
  reminderTitle: 'Did you clock back in?',
  reminderBody: 'Tap to open the portal and resume your clock.',
  portalUrl: '',
  maxBreakMin: 120,
  officeHours: { enabled: false, startMin: 8 * 60, endMin: 17 * 60, days: [1, 2, 3, 4, 5, 6] },
};

export type SettingsErrors = Partial<
  Record<'radiusM' | 'reminderDelayMin' | 'maxBreakMin' | 'breakMessage' | 'reminderTitle' | 'reminderBody' | 'portalUrl' | 'officeHours' | 'office' | 'officeWifi', string>
>;

/** http(s) URL with a host, or empty (= no portal). */
export function isValidPortalUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed === '') return true;
  return /^https?:\/\/[^\s/?#]+\.[^\s/?#]+([/?#]\S*)?$/i.test(trimmed) || /^https?:\/\/localhost(:\d+)?([/?#]\S*)?$/i.test(trimmed);
}

function checkRange(value: number, { min, max }: { min: number; max: number }, unit: string): string | undefined {
  if (!Number.isFinite(value) || value < min || value > max) return `Must be between ${min} and ${max} ${unit}.`;
  return undefined;
}

function checkText(value: string, max: number, what: string): string | undefined {
  const t = value.trim();
  if (t === '') return `${what} can't be empty.`;
  if (t.length > max) return `${what} must be ${max} characters or fewer.`;
  return undefined;
}

export function validateSettings(s: Settings): SettingsErrors {
  const errors: SettingsErrors = {
    radiusM: checkRange(s.radiusM, LIMITS.radiusM, 'm'),
    reminderDelayMin: checkRange(s.reminderDelayMin, LIMITS.reminderDelayMin, 'minutes'),
    maxBreakMin: checkRange(s.maxBreakMin, LIMITS.maxBreakMin, 'minutes'),
    breakMessage: checkText(s.breakMessage, LIMITS.breakMessage.max, 'Break message'),
    reminderTitle: checkText(s.reminderTitle, LIMITS.reminderTitle.max, 'Reminder title'),
    reminderBody: checkText(s.reminderBody, LIMITS.reminderBody.max, 'Reminder text'),
    portalUrl: isValidPortalUrl(s.portalUrl)
      ? s.portalUrl.trim().length > LIMITS.portalUrl.max
        ? 'That link is too long.'
        : undefined
      : 'Enter a full link starting with https:// (or leave it empty).',
    officeHours: undefined,
    office: undefined,
    officeWifi: undefined,
  };

  const h = s.officeHours;
  if (h.enabled) {
    if (h.days.length === 0) errors.officeHours = 'Pick at least one working day.';
    else if (h.startMin >= h.endMin) errors.officeHours = 'End time must be after start time.';
    else if (!isValidHours(h)) errors.officeHours = 'Office hours are not valid.';
  }

  if (s.office && !(Math.abs(s.office.lat) <= 90 && Math.abs(s.office.lng) <= 180)) {
    errors.office = 'Office location is not valid.';
  }

  const names = s.officeWifi.map((n) => normalizeSsid(n));
  if (s.detection !== 'wifi' && s.detection !== 'gps') errors.officeWifi = 'Pick how to detect the office.';
  else if (names.length > LIMITS.officeWifi.maxCount) errors.officeWifi = `Add at most ${LIMITS.officeWifi.maxCount} networks.`;
  else if (names.some((n) => n === null)) errors.officeWifi = 'A Wi-Fi name is empty.';
  else if (names.some((n) => n!.length > LIMITS.officeWifi.maxLength)) errors.officeWifi = 'A Wi-Fi name is too long.';
  else if (new Set(names).size !== names.length) errors.officeWifi = 'That Wi-Fi is already in the list.';

  // Drop empty keys so `Object.keys(errors).length === 0` means valid.
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v !== undefined)) as SettingsErrors;
}

export function isValidSettings(s: Settings): boolean {
  return Object.keys(validateSettings(s)).length === 0;
}

/** Trims text fields; used right before saving. */
export function normalizeSettings(s: Settings): Settings {
  return {
    ...s,
    breakMessage: s.breakMessage.trim(),
    reminderTitle: s.reminderTitle.trim(),
    reminderBody: s.reminderBody.trim(),
    portalUrl: s.portalUrl.trim(),
    officeWifi: s.officeWifi.map((n) => normalizeSsid(n) ?? n.trim()),
  };
}
