import { requireOptionalNativeModule } from 'expo';

export type RingerMode = 'normal' | 'vibrate' | 'silent' | 'unknown';

const Native = requireOptionalNativeModule<{ getRingerMode(): RingerMode }>('RingerMode');

/** The phone's ringer mode right now; "unknown" if the native module is missing. */
export function getRingerMode(): RingerMode {
  try {
    return Native?.getRingerMode() ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

export type VibrationUsage = 'alarm' | 'notification';

const Alert = requireOptionalNativeModule<{
  startAlert(onMs: number, offMs: number, torch: boolean, usage: VibrationUsage, maxMs: number, delayMs: number): boolean;
  stopAlert(): void;
  isAlerting(): boolean;
}>('AlarmVibration');

/**
 * Starts the clock-back alert: vibration `onMs` on / `offMs` off, repeating,
 * plus a blinking flashlight when `torch`. Stops itself after `maxMs`.
 * Returns false when nothing could start (no vibrator/flash, module missing).
 */
export function startAlert(opts: {
  onMs: number;
  offMs: number;
  torch: boolean;
  usage?: VibrationUsage;
  maxMs: number;
  /** Start later, natively (survives a locked phone). stopAlert() cancels it. */
  delayMs?: number;
}): boolean {
  if (!Alert) return false;
  try {
    return Alert.startAlert(opts.onMs, opts.offMs, opts.torch, opts.usage ?? 'alarm', opts.maxMs, opts.delayMs ?? 0);
  } catch {
    return false;
  }
}

export function stopAlert(): void {
  try {
    Alert?.stopAlert();
  } catch {
    // Nothing to stop.
  }
}

export function isAlerting(): boolean {
  try {
    return Alert?.isAlerting() ?? false;
  } catch {
    return false;
  }
}
