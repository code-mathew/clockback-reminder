import AsyncStorage from '@react-native-async-storage/async-storage';

// What the most recent background check saw. Diagnostic only: shown on Home
// during a break so the user can see tracking is alive. Never drives state.

export const LAST_CHECK_KEY = 'clockback/last-check/v1';

export type LastCheck = {
  at: number;
  /** Wi-Fi mode: 'office' | 'other' | 'none' | 'unreadable'. GPS mode: 'gps' with accuracy. */
  seen: 'office' | 'other' | 'none' | 'unreadable' | 'gps';
  accuracyM?: number | null;
};

export async function saveLastCheck(check: LastCheck): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_CHECK_KEY, JSON.stringify(check));
  } catch {
    // Diagnostics must never break a tick.
  }
}

export async function loadLastCheck(): Promise<LastCheck | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_CHECK_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<LastCheck>;
    return typeof v.at === 'number' && typeof v.seen === 'string' ? (v as LastCheck) : null;
  } catch {
    return null;
  }
}
