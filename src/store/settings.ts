import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_SETTINGS, isValidSettings, normalizeSettings } from '@/core/settings';
import type { LatLng, Settings } from '@/core/types';

// Settings live in AsyncStorage (on-device). Only the UI reads them; a running
// break uses the snapshot taken at START_BREAK (ADR 0001, 0006).

export const SETTINGS_KEY = 'clockback/settings';
const VERSION = 1;

type SettingsStore = {
  settings: Settings;
  hydrated: boolean;
  /** Saves a full settings object. Returns false (and saves nothing) when invalid. */
  save: (next: Settings) => boolean;
  setOffice: (office: LatLng, radiusM?: number) => void;
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,
      hydrated: false,
      save: (next) => {
        const normalized = normalizeSettings(next);
        if (!isValidSettings(normalized)) return false;
        set({ settings: normalized });
        return true;
      },
      setOffice: (office, radiusM) => {
        const current = get().settings;
        set({ settings: { ...current, office, radiusM: radiusM ?? current.radiusM } });
      },
    }),
    {
      name: SETTINGS_KEY,
      version: VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ settings: s.settings }),
      // New fields added in later versions fall back to their defaults.
      merge: (persisted, current) => {
        const saved = (persisted as { settings?: Partial<Settings> } | undefined)?.settings ?? {};
        const merged: Settings = {
          ...DEFAULT_SETTINGS,
          ...saved,
          officeHours: { ...DEFAULT_SETTINGS.officeHours, ...(saved.officeHours ?? {}) },
        };
        return { ...current, settings: isValidSettings(merged) ? merged : DEFAULT_SETTINGS };
      },
      onRehydrateStorage: () => () => {
        useSettingsStore.setState({ hydrated: true });
      },
    },
  ),
);

/** Non-hook access, e.g. from the root layout or tests. */
export const getSettings = () => useSettingsStore.getState().settings;
