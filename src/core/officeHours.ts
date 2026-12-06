import type { OfficeHours, Weekday } from './types';

// All times are device-local (ADR 0010). Timestamps are epoch milliseconds.

const MINUTES_PER_DAY = 24 * 60;

export function minuteOfDay(now: number): number {
  const d = new Date(now);
  return d.getHours() * 60 + d.getMinutes();
}

/** Local timestamp of `minute` minutes past midnight on the same local day as `now`. */
export function atMinuteOfDay(now: number, minute: number): number {
  const d = new Date(now);
  d.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
  return d.getTime();
}

export function isValidHours(h: OfficeHours): boolean {
  return (
    Number.isInteger(h.startMin) &&
    Number.isInteger(h.endMin) &&
    h.startMin >= 0 &&
    h.endMin <= MINUTES_PER_DAY &&
    h.startMin < h.endMin &&
    h.days.length > 0
  );
}

/** True when a break may start now. Always true when office hours are disabled. */
export function isWithinHours(now: number, h: OfficeHours): boolean {
  if (!h.enabled) return true;
  const day = new Date(now).getDay() as Weekday;
  if (!h.days.includes(day)) return false;
  const m = minuteOfDay(now);
  return m >= h.startMin && m < h.endMin;
}

/** Today's office end time, or null when office hours are disabled. */
export function endOfToday(now: number, h: OfficeHours): number | null {
  return h.enabled ? atMinuteOfDay(now, h.endMin) : null;
}

/** When a break started at `startedAt` must stop: max duration or office end, whichever is first. */
export function computeDeadline(startedAt: number, maxBreakMin: number, h: OfficeHours): number {
  const byDuration = startedAt + maxBreakMin * 60_000;
  const end = endOfToday(startedAt, h);
  return end === null ? byDuration : Math.min(byDuration, end);
}

/** "08:05" ↔ 485. */
export function formatMinutes(minute: number): string {
  const hh = String(Math.floor(minute / 60)).padStart(2, '0');
  const mm = String(minute % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function parseMinutes(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh > 23 || mm > 59) return null;
  return hh * 60 + mm;
}
