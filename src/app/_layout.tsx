import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { addNotificationReceivedListener } from 'expo-notifications';
import { AppState } from 'react-native';

// Defines the break heartbeat task; must load before Android can run it with the app closed.
import '@/background/locationTask';
import { ringAlert, stopRingingReminder } from '@/services/alarm';
import { listenForReminderTaps } from '@/services/notificationResponses';
import { ensureCategories, ensureChannels, installForegroundHandler } from '@/services/notifications';
import { useSettingsStore } from '@/store/settings';
import { useTheme } from '@/theme';

/** How long the alarm rings when it fires while the app is already open. */
const IN_APP_RING_MS = 4000;

SplashScreen.preventAutoHideAsync().catch(() => {});
installForegroundHandler();
// Module scope, not an effect: a button tap can arrive while no screen is mounted.
listenForReminderTaps();

export default function RootLayout() {
  const { colors, dark } = useTheme();
  const hydrated = useSettingsStore((s) => s.hydrated);

  // Keep the splash up until settings are loaded, so no screen ever edits defaults
  // and then saves them over the user's real settings.
  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);

  // Channels must exist before any reminder is scheduled.
  useEffect(() => {
    ensureChannels().catch(() => {});
    ensureCategories().catch(() => {});
  }, []);

  // Opening the app (or tapping the reminder, which opens it) stops the alarm.
  useEffect(() => {
    stopRingingReminder().catch(() => {});
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') stopRingingReminder().catch(() => {});
    });
    // Already open when it fires: ring briefly so it's noticed, then stop (Home shows it).
    const received = addNotificationReceivedListener((n) => {
      if (n.request.content.data?.kind !== 'reminder') return;
      ringAlert(IN_APP_RING_MS);
      setTimeout(() => stopRingingReminder().catch(() => {}), IN_APP_RING_MS);
    });
    return () => {
      sub.remove();
      received.remove();
    };
  }, []);

  if (!hydrated) return null;

  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Clock-Back' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="office" options={{ title: 'Office location' }} />
        <Stack.Screen name="setup" options={{ title: 'Setup' }} />
      </Stack>
    </ThemeProvider>
  );
}
