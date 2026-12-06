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
