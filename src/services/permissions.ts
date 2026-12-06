import * as Battery from 'expo-battery';
import Constants from 'expo-constants';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

import type { Grant, SetupStatus } from '@/core/setup';

import { ensureChannels } from './notifications';

type PermissionLike = { granted: boolean; canAskAgain: boolean };

const grantOf = (p: PermissionLike): Grant => (p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'blocked');

async function locationGrant(): Promise<SetupStatus['location']> {
  const p = await Location.getForegroundPermissionsAsync();
  if (p.granted && p.android?.accuracy === 'coarse') return 'approximate';
  return grantOf(p);
}

async function batteryOptimized(): Promise<boolean | null> {
  try {
    return await Battery.isBatteryOptimizationEnabledAsync();
  } catch {
    return null; // module or API unavailable
  }
}

/** Reads everything the setup checklist needs. Never prompts. */
export async function readPermissionStatus(): Promise<Omit<SetupStatus, 'officeReady'>> {
  const [notifications, location, locationServices, battery] = await Promise.all([
    Notifications.getPermissionsAsync().then(grantOf),
    locationGrant(),
    Location.hasServicesEnabledAsync().catch(() => false),
    batteryOptimized(),
  ]);
  return { notifications, location, locationServices, batteryOptimized: battery };
}

/** Asks for notifications, or opens the app's settings when Android won't ask again. */
export async function requestNotifications(): Promise<void> {
  await ensureChannels();
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return;
  if (p.canAskAgain) await Notifications.requestPermissionsAsync();
  else await Linking.openSettings();
}

/**
 * Asks for precise location ("While using the app" is enough, ADR 0012). Asking
 * again after "Approximate" offers the upgrade to precise.
 */
export async function requestLocation(): Promise<void> {
  const p = await Location.getForegroundPermissionsAsync();
  if (p.canAskAgain && (!p.granted || p.android?.accuracy === 'coarse')) {
    await Location.requestForegroundPermissionsAsync();
  } else {
    await Linking.openSettings();
  }
}

/** Shows Android's "Turn on location" dialog; falls back to the system screen. */
export async function enableLocationServices(): Promise<void> {
  try {
    await Location.enableNetworkProviderAsync();
  } catch {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.LOCATION_SOURCE_SETTINGS);
  }
}

/** Asks Android to let the app run in the background without battery limits. */
export async function requestBatteryExemption(): Promise<void> {
  const pkg = Constants.expoConfig?.android?.package ?? 'com.codemathew.clockback';
  try {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, {
      data: `package:${pkg}`,
    });
  } catch {
    await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
  }
}
