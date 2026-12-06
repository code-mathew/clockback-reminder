import NetInfo, { NetInfoStateType } from '@react-native-community/netinfo';
import * as Location from 'expo-location';

import { normalizeSsid } from '@/core/wifi';

export type CurrentWifi =
  | { status: 'ok'; ssid: string }
  /** Connected to mobile data or nothing. */
  | { status: 'not-wifi' }
  /** Android only reveals Wi-Fi names to apps with location permission… */
  | { status: 'no-permission'; canAskAgain: boolean }
  /** …and only while Location is switched on. */
  | { status: 'location-off' }
  /** On Wi-Fi, but the name came back hidden. */
  | { status: 'unknown' };

/**
 * Reads the name of the Wi-Fi the phone is connected to right now.
 * `ask` requests location permission when it is missing (UI only; the
 * background check never prompts).
 */
export async function readCurrentWifi({ ask }: { ask: boolean }): Promise<CurrentWifi> {
  let perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted && ask && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) return { status: 'no-permission', canAskAgain: perm.canAskAgain };
  if (!(await Location.hasServicesEnabledAsync())) return { status: 'location-off' };

  const state = await NetInfo.fetch(NetInfoStateType.wifi);
  if (state.type !== NetInfoStateType.wifi || !state.isConnected) return { status: 'not-wifi' };
  const ssid = normalizeSsid(state.details?.ssid);
  return ssid ? { status: 'ok', ssid } : { status: 'unknown' };
}

/**
 * Background check during a break (never prompts). `ssid: null` means "not on
 * any Wi-Fi", which counts as away. `unreadable` means Android hid the name
 * (no permission or Location off): the tick is skipped rather than guessed.
 */
export async function readSsidForBreak(): Promise<{ readable: true; ssid: string | null } | { readable: false }> {
  const perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted || !(await Location.hasServicesEnabledAsync())) return { readable: false };
  const state = await NetInfo.refresh();
  if (state.type !== NetInfoStateType.wifi || !state.isConnected) return { readable: true, ssid: null };
  const ssid = normalizeSsid(state.details?.ssid);
  return ssid ? { readable: true, ssid } : { readable: false };
}
