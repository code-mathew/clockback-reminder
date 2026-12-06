import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Link, Redirect, Stack, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatMinutes } from '@/core/officeHours';
import { missingRequired, type SetupItemId } from '@/core/setup';
import { useSetupStatus } from '@/hooks/useSetupStatus';
import { useSettingsStore } from '@/store/settings';
import { space, type, useTheme } from '@/theme';

// Temporary Home: shows the saved settings so Phase 3 persistence can be checked.
// The real status card and break button arrive in Phase 6.
export default function HomeScreen() {
  const { colors } = useTheme();
  const s = useSettingsStore((st) => st.settings);
  const setupSeen = useSettingsStore((st) => st.setupSeen);
  const { status } = useSetupStatus();
  const missing = status ? missingRequired(status) : [];

  const rows: [string, string][] = [
    ...(s.detection === 'wifi'
      ? ([['Detect by', 'Office Wi-Fi'], ['Office Wi-Fi', s.officeWifi.length ? s.officeWifi.join(', ') : 'Not set']] as [string, string][])
      : ([
          ['Detect by', 'GPS zone'],
          ['Office', s.office ? `${s.office.lat.toFixed(5)}, ${s.office.lng.toFixed(5)}` : 'Not set'],
          ['Radius', `${s.radiusM} m`],
        ] as [string, string][])),
    ['Reminder after', `${s.reminderDelayMin} min`],
    ['Stop tracking after', `${s.maxBreakMin} min`],
    ['Portal', s.portalUrl || 'None'],
    [
      'Office hours',
      s.officeHours.enabled ? `${formatMinutes(s.officeHours.startMin)}–${formatMinutes(s.officeHours.endMin)}` : 'Off',
    ],
  ];

  // First run: walk through permissions and office setup before anything else.
  if (!setupSeen) return <Redirect href="/setup" />;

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
      <View style={styles.container}>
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
        <Text style={[type.title, { color: colors.text }]}>{s.breakMessage}</Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {rows.map(([label, value]) => (
            <View key={label} style={styles.row}>
              <Text style={[type.body, { color: colors.textMuted }]}>{label}</Text>
              <Text style={[type.body, styles.value, { color: colors.text }]} numberOfLines={1}>
                {value}
              </Text>
            </View>
          ))}
        </View>
        <Text style={[type.caption, { color: colors.textSubtle }]}>
          Preview of saved settings. The break button arrives in Phase 6.
        </Text>
      </View>
    </>
  );
}

const MISSING_LABEL: Record<SetupItemId, string> = {
  notifications: 'Notifications off',
  location: 'Precise location needed',
  locationServices: 'Location switched off',
  office: 'Office not set',
  battery: 'Battery limits on',
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  bannerText: { flex: 1, gap: 2 },
  pressed: { opacity: 0.85 },
  container: { flex: 1, padding: space.lg, gap: space.lg },
  headerButton: { padding: space.xs },
  card: { borderRadius: 16, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  value: { flexShrink: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
