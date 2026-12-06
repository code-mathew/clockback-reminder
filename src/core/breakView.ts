// What Home shows for each break state. Pure, so the wording is tested.

import type { StartBlocker } from './breakMachine';
import type { BreakState } from './types';

/** 75 s → "1:15"; 3725 s → "1:02:05". Negative durations show as 0:00. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export type BreakView = {
  /** Small label above the headline. */
  label: string;
  headline: string;
  detail: string;
  /** "active" while a break or reminder is running. */
  tone: 'idle' | 'active';
};

export function describeBreak(state: BreakState, now: number, clock: (t: number) => string): BreakView {
  switch (state.status) {
    case 'IDLE': {
      const last = state.last;
      const detail = !last
        ? 'Tap when you head out. When you’re back, Clock-Back reminds you to clock back in.'
        : last.outcome === 'returned'
          ? `Last break ended at ${clock(last.at)}.`
          : last.outcome === 'cancelled'
            ? 'Last break was cancelled.'
            : `Last break hit the time limit at ${clock(last.at)}.`;
      return { label: 'Not on a break', headline: 'Ready when you are', detail, tone: 'idle' };
    }
    case 'WAITING_EXIT':
    case 'OUTSIDE': {
      const wifi = state.snapshot.detection === 'wifi';
      const where = wifi ? 'office Wi-Fi' : 'office zone';
      const detail =
        state.status === 'WAITING_EXIT'
          ? `Waiting for you to leave the ${where}…`
          : wifi
            ? `You’re out. When your phone rejoins the office Wi-Fi, you’ll be reminded ${state.snapshot.reminderDelayMin} min later.`
            : `You’re out. When you’re back in the office zone, you’ll be reminded ${state.snapshot.reminderDelayMin} min later.`;
      return {
        label: `On a break · ${formatDuration(now - state.startedAt)}`,
        headline: state.snapshot.breakMessage,
        detail,
        tone: 'active',
      };
    }
    case 'REMINDER_SCHEDULED': {
      const left = state.reminderAt - now;
      return {
        label: 'Back at the office',
        headline: left > 0 ? `Reminder in ${formatDuration(left)}` : 'Reminder sent',
        detail:
          left > 0
            ? `At ${clock(state.reminderAt)}. Clocked in already? Tap below and it won’t ring.`
            : 'Did you clock back in?',
        tone: 'active',
      };
    }
  }
}

export function blockerText(blocker: StartBlocker): string {
  switch (blocker) {
    case 'no-wifi':
      return 'Add your office Wi-Fi in Settings to start a break.';
    case 'no-office':
      return 'Set your office location in Settings to start a break.';
    case 'outside-hours':
      return 'Breaks are off outside your office hours.';
  }
}

/** "Last check 12 s ago · on office Wi-Fi". Null when the check predates the break. */
export function lastCheckText(
  check: { at: number; seen: 'office' | 'other' | 'none' | 'unreadable' | 'gps'; accuracyM?: number | null } | null,
  startedAt: number,
  now: number,
): string | null {
  if (!check || check.at < startedAt) return null;
  const ago = Math.max(0, Math.round((now - check.at) / 1000));
  const when = ago < 60 ? `${ago} s ago` : `${Math.floor(ago / 60)} min ago`;
  const what = {
    office: 'on office Wi-Fi',
    other: 'on another Wi-Fi',
    none: 'not on Wi-Fi',
    unreadable: 'Wi-Fi name hidden (is Location on?)',
    gps: check.accuracyM != null ? `GPS ±${Math.round(check.accuracyM)} m` : 'GPS fix',
  }[check.seen];
  return `Last check ${when} · ${what}`;
}
