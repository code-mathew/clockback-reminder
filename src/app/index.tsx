import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { Link, Redirect, Stack, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/ui';
import { startBlocker } from '@/core/breakMachine';
import { blockerText, describeBreak, lastCheckText } from '@/core/breakView';
import { missingRequired, type SetupItemId } from '@/core/setup';
import { useBreakState, useLastCheck, useNow } from '@/hooks/useBreakState';
import { useSetupStatus } from '@/hooks/useSetupStatus';
import { useSettingsStore } from '@/store/settings';
import { radius, space, type, useTheme } from '@/theme';

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const clock = (t: number) => timeFormat.format(new Date(t));

const MISSING_LABEL: Record<SetupItemId, string> = {
  notifications: 'Notifications off',
  location: 'Precise location needed',
  locationServices: 'Location switched off',
  office: 'Office not set',
  battery: 'Battery limits on',
};

export default function HomeScreen() {
  const { colors } = useTheme();
  const settings = useSettingsStore((st) => st.settings);
  const setupSeen = useSettingsStore((st) => st.setupSeen);
  const { status } = useSetupStatus();
  const { state, dispatch } = useBreakState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = !!state && state.status !== 'IDLE';
  const now = useNow(active);
  const tracking = state?.status === 'WAITING_EXIT' || state?.status === 'OUTSIDE';
  const lastCheck = useLastCheck(tracking);

  // First run: walk through permissions and office setup before anything else.
  if (!setupSeen) return <Redirect href="/setup" />;

  const missing = status ? missingRequired(status) : [];
  const blocker = startBlocker(settings, now);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const startBreak = () =>
    run(async () => {
      if (missing.length > 0) {
        router.push('/setup');
        return;
      }
      try {
        await dispatch({ type: 'START_BREAK', settings });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } catch (e) {
        // The break was saved but tracking didn't start: undo it so nothing is half-running.
        await dispatch({ type: 'CANCEL_BREAK' }).catch(() => {});
        setError(`Couldn’t start break tracking. ${e instanceof Error ? e.message : ''}`.trim());
      }
    });

  const send = (type: 'CANCEL_BREAK' | 'REMINDER_DONE') =>
    run(() => dispatch({ type }).catch(() => setError('Something went wrong. Try again.')));

  const view = state ? describeBreak(state, now, clock) : null;

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/settings" asChild>
              <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={12} style={styles.headerButton}>
                <MaterialIcons name="settings" size={24} color={colors.text} />
              </Pressable>
            </Link>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.container} contentInsetAdjustmentBehavior="automatic">
        {missing.length > 0 ? (
          <Pressable
            onPress={() => router.push('/setup')}
            accessibilityRole="button"
            accessibilityHint="Opens setup"
            style={({ pressed }) => [
              styles.banner,
              { backgroundColor: colors.warningSoft, borderColor: colors.warning },
              pressed ? styles.pressed : null,
            ]}
          >
            <MaterialIcons name="error-outline" size={22} color={colors.warning} />
            <View style={styles.bannerText}>
              <Text style={[type.label, { color: colors.text }]}>Finish setup to use breaks</Text>
              <Text style={[type.caption, { color: colors.textMuted }]}>
                {missing.map((m) => MISSING_LABEL[m]).join(' · ')}
              </Text>
            </View>
            <Text style={[type.label, { color: colors.warning }]}>Fix</Text>
          </Pressable>
        ) : null}

        <View
          style={[
            styles.card,
            {
              backgroundColor: view?.tone === 'active' ? colors.accentSoft : colors.surface,
              borderColor: view?.tone === 'active' ? colors.accent : colors.border,
            },
          ]}
          accessibilityLiveRegion="polite"
        >
          {!view ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            // Re-mounts per status, so a state change fades in (180 ms; off with reduced motion).
            <Animated.View key={state?.status} entering={FadeIn.duration(180)} style={styles.cardBody}>
              <Text style={[type.caption, styles.label, { color: view.tone === 'active' ? colors.accent : colors.textSubtle }]}>
                {view.label}
              </Text>
              <Text style={[type.title, { color: colors.text }]}>{view.headline}</Text>
              <Text style={[type.body, { color: colors.textMuted }]}>{view.detail}</Text>
              {tracking && state ? (
                <Text style={[type.caption, styles.label, { color: colors.textSubtle }]}>
                  {lastCheckText(lastCheck, state.startedAt, now) ?? 'First check within 30 s…'}
                </Text>
              ) : null}
            </Animated.View>
          )}
        </View>

        {state?.status === 'IDLE' ? (
          <View style={styles.actions}>
            <Button
              label={busy ? 'Starting…' : 'I’m on a break'}
              onPress={startBreak}
              disabled={busy || !!blocker}
              accessibilityHint="Starts watching for you to leave and come back"
            />
            {blocker ? (
              <Text style={[type.caption, styles.center, { color: colors.textMuted }]}>{blockerText(blocker)}</Text>
            ) : null}
          </View>
        ) : null}

        {state?.status === 'WAITING_EXIT' || state?.status === 'OUTSIDE' ? (
          <View style={styles.actions}>
            <Button label="Cancel break" variant="secondary" onPress={() => send('CANCEL_BREAK')} disabled={busy} />
          </View>
        ) : null}

        {state?.status === 'REMINDER_SCHEDULED' ? (
          <View style={styles.actions}>
            <Button label="I’ve clocked back in" onPress={() => send('REMINDER_DONE')} disabled={busy} />
            <Button label="Cancel reminder" variant="secondary" onPress={() => send('CANCEL_BREAK')} disabled={busy} />
          </View>
        ) : null}

        {error ? (
          <Text style={[type.caption, styles.center, { color: colors.danger }]} accessibilityLiveRegion="assertive">
            {error}
          </Text>
        ) : null}

        <Text style={[type.caption, styles.center, { color: colors.textSubtle }]}>
          {settings.detection === 'wifi'
            ? `Office Wi-Fi: ${settings.officeWifi.length ? settings.officeWifi.join(', ') : 'not set'}`
            : 'Detecting by GPS zone'}
          {` · Reminder ${settings.reminderDelayMin} min after you’re back`}
        </Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: space.lg, gap: space.lg },
  headerButton: { padding: space.xs },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  bannerText: { flex: 1, gap: 2 },
  pressed: { opacity: 0.85 },
  card: {
    gap: space.sm,
    padding: space.xl,
    minHeight: 180,
    justifyContent: 'center',
    borderRadius: radius.card,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardBody: { gap: space.sm },
  label: { fontVariant: ['tabular-nums'], letterSpacing: 0.3 },
  actions: { gap: space.md },
  center: { textAlign: 'center' },
});
