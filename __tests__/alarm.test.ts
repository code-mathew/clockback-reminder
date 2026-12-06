import { alarmStyleFor } from '@/core/alarm';

describe('alarmStyleFor', () => {
  it.each([
    ['normal', 'sound-and-vibration'],
    ['vibrate', 'vibration-only'],
    ['silent', 'vibration-only'],
    ['unknown', 'sound-and-vibration'],
  ] as const)('%s → %s', (mode, style) => expect(alarmStyleFor(mode)).toBe(style));
});
