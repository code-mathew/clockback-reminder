// How the reminder should ring for the phone's ringer mode (ADR 0013).

export type RingerMode = 'normal' | 'vibrate' | 'silent' | 'unknown';
export type AlarmStyle = 'sound-and-vibration' | 'vibration-only';

/**
 * Sound only when the phone is set to ring. Vibrate and silent get vibration
 * only (alarm vibration still works in silent mode). Unknown errs on the side
 * of being noticed.
 */
export function alarmStyleFor(mode: RingerMode): AlarmStyle {
  return mode === 'vibrate' || mode === 'silent' ? 'vibration-only' : 'sound-and-vibration';
}
