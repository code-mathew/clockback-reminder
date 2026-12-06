import AsyncStorage from '@react-native-async-storage/async-storage';

import { INITIAL_STATE } from '@/core/breakMachine';
import type { BreakState } from '@/core/types';

// Raw persistence for the break state. Only src/background/dispatcher.ts may
// call saveBreakState (single writer, ADR 0001). Everything else reads.

export const BREAK_STATE_KEY = 'clockback/break-state/v1';

const STATUSES = new Set(['IDLE', 'WAITING_EXIT', 'OUTSIDE', 'REMINDER_SCHEDULED']);

function isBreakState(value: unknown): value is BreakState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  if (typeof v.status !== 'string' || !STATUSES.has(v.status)) return false;
  if (v.status === 'IDLE') return true;
  const snap = v.snapshot as Record<string, unknown> | undefined;
  return (
    typeof v.startedAt === 'number' &&
    !!snap &&
    (snap.detection === 'wifi'
      ? Array.isArray(snap.officeWifi)
      : snap.detection === 'gps' && typeof snap.radiusM === 'number' && !!snap.office) &&
    (v.status === 'REMINDER_SCHEDULED' ? typeof v.reminderAt === 'number' : typeof v.deadlineAt === 'number')
  );
}

/** Reads the persisted break state. Corrupt or missing data reads as IDLE. */
export async function loadBreakState(): Promise<BreakState> {
  try {
    const raw = await AsyncStorage.getItem(BREAK_STATE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed: unknown = JSON.parse(raw);
    return isBreakState(parsed) ? parsed : INITIAL_STATE;
  } catch {
    return INITIAL_STATE;
  }
}

export async function saveBreakState(state: BreakState): Promise<void> {
  await AsyncStorage.setItem(BREAK_STATE_KEY, JSON.stringify(state));
}
