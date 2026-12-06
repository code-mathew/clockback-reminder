import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { missingRequired, setupItems, type SetupItemId, type SetupStatus } from '@/core/setup';
import type { DetectionMethod } from '@/core/types';
import { useSetupStatus } from '@/hooks/useSetupStatus';
import {
  enableLocationServices,
  requestBatteryExemption,
  requestLocation,
  requestNotifications,
} from '@/services/permissions';
import { useSettingsStore } from '@/store/settings';
import { radius, space, type, useTheme } from '@/theme';

type Copy = { title: string; body: string; action: string };

function copyFor(id: SetupItemId, status: SetupStatus, detection: DetectionMethod): Copy {
  switch (id) {
    case 'notifications':
      return {
        title: 'Notifications',
        body: 'So the clock-back reminder can reach you, even with the app closed.',
        action: status.notifications === 'blocked' ? 'Open settings' : 'Allow',
      };
    case 'location':
      return {
        title: 'Precise location',
        body:
          detection === 'wifi'
            ? 'Android only shows Wi-Fi names to apps with precise location. Clock-Back reads it only during a break. “While using the app” is enough.'
            : 'Used to see when you’re back in your office zone, only during a break. “While using the app” is enough.',
        action:
          status.location === 'blocked' ? 'Open settings' : status.location === 'approximate' ? 'Use precise' : 'Allow',
      };
    case 'locationServices':
      return {
        title: 'Location switched on',
        body:
          detection === 'wifi'
            ? 'Android needs Location on to read the Wi-Fi name. Leave it on during work hours.'
            : 'The Location switch in quick settings must be on during a break.',
        action: 'Turn on',
      };
    case 'office':
      return detection === 'wifi'
        ? { title: 'Office Wi-Fi', body: 'Add your office Wi-Fi while you’re connected to it.', action: 'Set up' }
        : { title: 'Office location', body: 'Place your office on the map.', action: 'Set up' };
    case 'battery':
      return {
        title: 'No battery limits',
        body: 'Stops Android from pausing break tracking. Recommended on Samsung, Xiaomi, Vivo and Oppo phones.',
        action: 'Allow',
      };
  }
}

export default function SetupScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const detection = useSettingsStore((s) => s.settings.detection);
  const markSetupSeen = useSettingsStore((s) => s.markSetupSeen);
  const { status, refresh } = useSetupStatus();
  const [busy, setBusy] = useState<SetupItemId | null>(null);

  const act = async (id: SetupItemId) => {
    if (id === 'office') {
      router.push(detection === 'wifi' ? '/settings' : '/office');
      return;
    }
    setBusy(id);
    try {
      if (id === 'notifications') await requestNotifications();
      else if (id === 'location') await requestLocation();
      else if (id === 'locationServices') await enableLocationServices();
      else await requestBatteryExemption();
    } catch {
      // The status below shows what actually changed.
    } finally {
      await refresh();
      setBusy(null);
    }
  };

  const finish = () => {
    markSetupSeen();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!status) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const items = setupItems(status);
  const missing = missingRequired(status);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}>
        <View style={styles.intro}>
          <Text style={[type.title, { color: colors.text }]}>A few things first</Text>
          <Text style={[type.body, { color: colors.textMuted }]}>
            So your reminder arrives on time. Each step opens Android’s own prompt.
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {items.map((item, i) => {
            const c = copyFor(item.id, status, detection);
            return (
              <View
                key={item.id}
                style={[styles.row, i > 0 ? { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth } : null]}
              >
                <MaterialIcons
                  name={item.done ? 'check-circle' : 'radio-button-unchecked'}
                  size={24}
                  color={item.done ? colors.accent : colors.textSubtle}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
                <View style={styles.rowText}>
                  <View style={styles.titleRow}>
                    <Text style={[type.label, { color: colors.text }]}>{c.title}</Text>
                    {!item.required ? (
                      <Text style={[type.caption, styles.badge, { color: colors.textMuted, backgroundColor: colors.surfaceMuted }]}>
                        Recommended
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[type.caption, { color: colors.textMuted }]}>{c.body}</Text>
                  {item.done ? (
                    <Text style={[type.caption, { color: colors.accent }]} accessibilityLabel={`${c.title}: done`}>
                      Done
                    </Text>
                  ) : (
                    <Pressable
                      onPress={() => act(item.id)}
                      disabled={busy !== null}
                      accessibilityRole="button"
                      accessibilityLabel={`${c.action}: ${c.title}`}
                      style={({ pressed }) => [
                        styles.action,
                        { backgroundColor: pressed ? colors.accentPressed : colors.accent },
                        busy !== null && busy !== item.id ? styles.dim : null,
                      ]}
                    >
                      {busy === item.id ? (
                        <ActivityIndicator size="small" color={colors.onAccent} />
                      ) : (
                        <Text style={[type.label, { color: colors.onAccent }]}>{c.action}</Text>
                      )}
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: insets.bottom + space.md, backgroundColor: colors.background, borderTopColor: colors.border },
        ]}
      >
        {missing.length > 0 ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {missing.length === 1 ? '1 step left.' : `${missing.length} steps left.`} You can finish later from Home.
          </Text>
        ) : null}
        <Button
          label={missing.length > 0 ? 'Finish later' : 'Done'}
          variant={missing.length > 0 ? 'secondary' : 'primary'}
          onPress={finish}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: space.lg, gap: space.xl },
  intro: { gap: space.sm },
  card: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
  },
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.lg },
  rowText: { flex: 1, gap: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  badge: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.input, overflow: 'hidden' },
  action: {
    alignSelf: 'flex-start',
    marginTop: space.xs,
    minHeight: 40,
    minWidth: 96,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.button,
    borderCurve: 'continuous',
  },
  dim: { opacity: 0.45 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    gap: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
