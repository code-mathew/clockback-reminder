import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_SETTINGS } from '../src/core/settings';
import { BREAK_STATE_KEY, loadBreakState, saveBreakState } from '../src/store/breakState';
import { SETTINGS_KEY, useSettingsStore } from '../src/store/settings';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  await AsyncStorage.clear();
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS });
});

describe('settings store', () => {
  it('saves valid settings, trimmed, and persists them', async () => {
    const ok = useSettingsStore.getState().save({ ...DEFAULT_SETTINGS, reminderDelayMin: 9, breakMessage: '  Lunch  ' });
    expect(ok).toBe(true);
    expect(useSettingsStore.getState().settings).toMatchObject({ reminderDelayMin: 9, breakMessage: 'Lunch' });
    const raw = JSON.parse((await AsyncStorage.getItem(SETTINGS_KEY))!);
    expect(raw.state.settings.reminderDelayMin).toBe(9);
    expect(raw.version).toBe(1);
  });

  it('refuses invalid settings and keeps the old ones', () => {
    const ok = useSettingsStore.getState().save({ ...DEFAULT_SETTINGS, portalUrl: 'nope' });
    expect(ok).toBe(false);
    expect(useSettingsStore.getState().settings.portalUrl).toBe('');
  });

  it('sets the office and optionally the radius', () => {
    useSettingsStore.getState().setOffice({ lat: 1, lng: 2 }, 250);
    expect(useSettingsStore.getState().settings).toMatchObject({ office: { lat: 1, lng: 2 }, radiusM: 250 });
    useSettingsStore.getState().setOffice({ lat: 3, lng: 4 });
    expect(useSettingsStore.getState().settings).toMatchObject({ office: { lat: 3, lng: 4 }, radiusM: 250 });
  });

  it('fills missing fields from defaults when rehydrating older data', async () => {
    await AsyncStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ state: { settings: { radiusM: 300, officeHours: { enabled: true } } }, version: 1 }),
    );
    await useSettingsStore.persist.rehydrate();
    const s = useSettingsStore.getState();
    expect(s.hydrated).toBe(true);
    expect(s.settings).toMatchObject({ radiusM: 300, reminderDelayMin: 5, officeHours: { enabled: true, startMin: 480 } });
  });

  it('falls back to defaults when stored settings are invalid', async () => {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ state: { settings: { radiusM: 5 } }, version: 1 }));
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
  });
});

describe('break state storage', () => {
  it('reads IDLE when nothing is stored', async () => {
    expect(await loadBreakState()).toEqual({ status: 'IDLE' });
  });

  it('round-trips a tracking state', async () => {
    const state = {
      status: 'OUTSIDE' as const,
      startedAt: 1,
      deadlineAt: 2,
      streak: 1,
      snapshot: {
        detection: 'gps' as const,
        office: { lat: 1, lng: 2 },
        radiusM: 150,
        officeWifi: [],
        reminderDelayMin: 5,
        breakMessage: 'm',
        reminderTitle: 't',
        reminderBody: 'b',
        portalUrl: '',
      },
    };
    await saveBreakState(state);
    expect(await loadBreakState()).toEqual(state);
  });

  it('round-trips a Wi-Fi break', async () => {
    const state = {
      status: 'WAITING_EXIT' as const,
      startedAt: 1,
      deadlineAt: 2,
      streak: 0,
      snapshot: {
        detection: 'wifi' as const,
        office: null,
        radiusM: 150,
        officeWifi: ['Office-5G'],
        reminderDelayMin: 5,
        breakMessage: 'm',
        reminderTitle: 't',
        reminderBody: 'b',
        portalUrl: '',
      },
    };
    await saveBreakState(state);
    expect(await loadBreakState()).toEqual(state);
  });

  it.each([
    ['invalid JSON', '{nope'],
    ['unknown status', JSON.stringify({ status: 'DANCING' })],
    ['tracking without a snapshot', JSON.stringify({ status: 'OUTSIDE', startedAt: 1, deadlineAt: 2 })],
    ['reminder without reminderAt', JSON.stringify({ status: 'REMINDER_SCHEDULED', startedAt: 1, snapshot: { radiusM: 1, office: {} } })],
    ['null', 'null'],
    [
      'a pre-Wi-Fi snapshot without a detection method',
      JSON.stringify({ status: 'OUTSIDE', startedAt: 1, deadlineAt: 2, snapshot: { radiusM: 1, office: { lat: 1, lng: 2 } } }),
    ],
    [
      'a Wi-Fi snapshot without a network list',
      JSON.stringify({ status: 'OUTSIDE', startedAt: 1, deadlineAt: 2, snapshot: { detection: 'wifi' } }),
    ],
  ])('treats %s as IDLE', async (_name, raw) => {
    await AsyncStorage.setItem(BREAK_STATE_KEY, raw);
    expect(await loadBreakState()).toEqual({ status: 'IDLE' });
  });
});
