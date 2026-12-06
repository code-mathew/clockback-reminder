import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Link, Stack } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatMinutes } from '@/core/officeHours';
import { useSettingsStore } from '@/store/settings';
import { space, type, useTheme } from '@/theme';

// Temporary Home: shows the saved settings so Phase 3 persistence can be checked.
// The real status card and break button arrive in Phase 6.
export default function HomeScreen() {
  const { colors } = useTheme();
  const s = useSettingsStore((st) => st.settings);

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

const styles = StyleSheet.create({
  container: { flex: 1, padding: space.lg, gap: space.lg },
  headerButton: { padding: space.xs },
  card: { borderRadius: 16, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.lg },
  value: { flexShrink: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
