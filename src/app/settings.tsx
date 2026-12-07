import { Stack, router, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Button, DayChips, Divider, Field, Section, Segmented, SliderField, SwitchRow, TextField, TimeField } from '@/components/ui';
import { LIMITS, validateSettings, type SettingsErrors } from '@/core/settings';
import type { DetectionMethod, Settings } from '@/core/types';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { testAlarm } from '@/services/alarm';
import { readCurrentWifi } from '@/services/wifi';
import { useSettingsStore } from '@/store/settings';
import { radius, space, type, useTheme } from '@/theme';

const minutes = (v: number) => `${v} min`;
const metres = (v: number) => `${v} m`;
const duration = (v: number) => {
  const h = Math.floor(v / 60);
  const m = v % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
};

type TextKey = 'breakMessage' | 'reminderTitle' | 'reminderBody' | 'portalUrl';

export default function SettingsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const saved = useSettingsStore((s) => s.settings);
  const save = useSettingsStore((s) => s.save);

  // Editing keeps only the fields changed here, layered over the saved settings.
  // The Office screen saves the pin directly, so it always shows through here and
  // saving never writes back a stale office. Nothing is stored until Save (if valid).
  const [edits, setEdits] = useState<Partial<Settings>>({});
  const draft: Settings = { ...saved, ...edits };

  // Errors are shown per field after it was left (blur) or after a Save attempt.
  const [touched, setTouched] = useState<Partial<Record<keyof SettingsErrors, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  // Result of the last "Add current Wi-Fi" attempt, shown under the list.
  const [wifiNote, setWifiNote] = useState<{ text: string; tone: 'info' | 'error'; settings?: boolean } | null>(null);
  const [readingWifi, setReadingWifi] = useState(false);
  const [testNote, setTestNote] = useState<string | null>(null);

  const runTest = async () => {
    try {
      const { mode, style } = await testAlarm(draft.reminderTitle, draft.reminderBody, draft.portalUrl);
      setTestNote(
        style === 'vibration-only'
          ? `Rings in 5 s: vibration + flashlight (phone is on ${mode}). Open the app to stop.`
          : 'Rings in 5 s with tone + vibration. Open the app to stop.',
      );
    } catch {
      setTestNote('Couldn’t schedule the test. Are notifications allowed?');
    }
  };

  const errors = validateSettings(draft);
  const shown = (key: keyof SettingsErrors) => (submitted || touched[key] ? errors[key] : undefined);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const hasErrors = Object.keys(errors).length > 0;

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setEdits((e) => ({ ...e, [key]: value }));
  const setHours = (patch: Partial<Settings['officeHours']>) =>
    setEdits((e) => ({ ...e, officeHours: { ...(e.officeHours ?? saved.officeHours), ...patch } }));
  const touch = (key: keyof SettingsErrors) => setTouched((t) => (t[key] ? t : { ...t, [key]: true }));

  const addCurrentWifi = async () => {
    setReadingWifi(true);
    setWifiNote(null);
    try {
      const r = await readCurrentWifi({ ask: true });
      switch (r.status) {
        case 'ok':
          if (draft.officeWifi.includes(r.ssid)) {
            setWifiNote({ text: `“${r.ssid}” is already in the list.`, tone: 'info' });
          } else if (draft.officeWifi.length >= LIMITS.officeWifi.maxCount) {
            setWifiNote({ text: `You can add up to ${LIMITS.officeWifi.maxCount} networks.`, tone: 'error' });
          } else {
            set('officeWifi', [...draft.officeWifi, r.ssid]);
            setWifiNote({ text: `Added “${r.ssid}”. Tap Save to keep it.`, tone: 'info' });
          }
          break;
        case 'not-wifi':
          setWifiNote({ text: 'You’re not connected to Wi-Fi. Connect to the office Wi-Fi and try again.', tone: 'error' });
          break;
        case 'no-permission':
          setWifiNote({
            text: 'Android only shows Wi-Fi names to apps with location permission. Allow location to add your office Wi-Fi.',
            tone: 'error',
            settings: !r.canAskAgain,
          });
          break;
        case 'location-off':
          setWifiNote({ text: 'Turn on Location in quick settings. Android needs it to read the Wi-Fi name.', tone: 'error' });
          break;
        case 'unknown':
          setWifiNote({ text: 'Couldn’t read the Wi-Fi name. Try again in a moment.', tone: 'error' });
          break;
      }
    } catch {
      setWifiNote({ text: 'Couldn’t read the Wi-Fi name. Try again in a moment.', tone: 'error' });
    } finally {
      setReadingWifi(false);
    }
  };

  const removeWifi = (ssid: string) => {
    set(
      'officeWifi',
      draft.officeWifi.filter((n) => n !== ssid),
    );
    setWifiNote(null);
  };

  // Set once saved or discarded, so leaving isn't blocked by the guard below.
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (leaving) router.back();
  }, [leaving]);

  const onSave = () => {
    setSubmitted(true);
    if (save(draft)) setLeaving(true);
  };

  // Leaving with unsaved changes asks first instead of silently dropping them.
  usePreventRemove(dirty && !leaving, ({ repeat }) => {
    Alert.alert('Discard changes?', 'Your changes in Settings haven’t been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => repeat() },
    ]);
  });

  const keyboard = useKeyboardHeight();

  const textField = (key: TextKey, label: string, opts: { helper?: string; max: number; multiline?: boolean; url?: boolean }) => (
    <Field label={label} helper={opts.helper} error={shown(key)}>
      <TextField
        value={draft[key]}
        onChangeText={(v) => set(key, v)}
        onBlur={() => touch(key)}
        invalid={!!shown(key)}
        maxLength={opts.max + 20}
        multiline={opts.multiline}
        autoCapitalize={opts.url ? 'none' : 'sentences'}
        autoCorrect={!opts.url}
        keyboardType={opts.url ? 'url' : 'default'}
        placeholder={opts.url ? 'https://portal.example.com' : undefined}
        accessibilityLabel={label}
      />
    </Field>
  );

  return (
    <>
      <Stack.Screen options={{ title: 'Settings' }} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 + keyboard }]}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
      >
        <Section
          title="Office"
          footer={
            draft.detection === 'wifi'
              ? 'Your phone must join this Wi-Fi by itself. You’re “out” after about a minute off it, and “back” as soon as it reconnects.'
              : 'Best when you take breaks well away from the office (GPS is rough indoors).'
          }
        >
          <Field label="Detect that I’m back by">
            <Segmented<DetectionMethod>
              label="Detect that I’m back by"
              value={draft.detection}
              onChange={(v) => {
                set('detection', v);
                setWifiNote(null);
              }}
              options={[
                { value: 'wifi', label: 'Office Wi-Fi' },
                { value: 'gps', label: 'GPS zone' },
              ]}
            />
          </Field>
          <Divider />
          {draft.detection === 'wifi' ? (
            <Field label="Office Wi-Fi" error={shown('officeWifi')}>
              {draft.officeWifi.length === 0 ? (
                <Text style={[type.caption, { color: colors.warning }]}>
                  None yet. Needed before you can start a break.
                </Text>
              ) : (
                <View style={styles.wifiList}>
                  {draft.officeWifi.map((ssid) => (
                    <View key={ssid} style={[styles.wifiRow, { backgroundColor: colors.surfaceMuted }]}>
                      <MaterialIcons name="wifi" size={20} color={colors.accent} />
                      <Text style={[type.body, styles.flex, { color: colors.text }]} numberOfLines={1}>
                        {ssid}
                      </Text>
                      <Pressable
                        onPress={() => removeWifi(ssid)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${ssid}`}
                      >
                        <MaterialIcons name="close" size={20} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
              <Button
                label={readingWifi ? 'Reading Wi-Fi…' : 'Add current Wi-Fi'}
                variant="secondary"
                onPress={addCurrentWifi}
                disabled={readingWifi || draft.officeWifi.length >= LIMITS.officeWifi.maxCount}
                accessibilityHint="Adds the Wi-Fi network you are connected to now"
              />
              {wifiNote ? (
                <View style={styles.noteRow}>
                  <Text
                    style={[type.caption, styles.flex, { color: wifiNote.tone === 'error' ? colors.danger : colors.textMuted }]}
                    accessibilityLiveRegion="polite"
                  >
                    {wifiNote.text}
                  </Text>
                  {wifiNote.settings ? (
                    <Pressable accessibilityRole="button" onPress={() => Linking.openSettings()} hitSlop={8}>
                      <Text style={[type.label, { color: colors.accent }]}>Open settings</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </Field>
          ) : (
            <>
          <Pressable
              onPress={() => {
                // The map edits pin and radius together and saves them itself, so hand
                // over any unsaved radius and stop overriding the saved one here.
                const radius = String(draft.radiusM);
                setEdits(({ radiusM: _r, ...rest }) => rest);
                router.push({ pathname: '/office', params: { radius } });
              }}
              accessibilityRole="button"
              accessibilityHint="Opens the map to set your office location"
              style={({ pressed }) => [styles.linkRow, pressed ? { backgroundColor: colors.surfaceMuted } : null]}
            >
              <View style={styles.linkText}>
                <Text style={[type.label, { color: colors.text }]}>Office location</Text>
                <Text style={[type.caption, { color: draft.office ? colors.textSubtle : colors.warning }]}>
                  {draft.office
                    ? `${draft.office.lat.toFixed(5)}, ${draft.office.lng.toFixed(5)}`
                    : 'Not set. Needed before you can start a break.'}
                </Text>
              </View>
              <Text style={[type.label, { color: colors.accent }]}>{draft.office ? 'Change' : 'Set'}</Text>
            </Pressable>
            <Divider />
            <SliderField
              label="Zone radius"
              value={draft.radiusM}
              {...LIMITS.radiusM}
              format={metres}
              helper="How far from the office pin still counts as 'at the office'."
              onChange={(v) => set('radiusM', v)}
            />
            </>
          )}
        </Section>

        <Section title="Reminder">
          <SliderField
            label="Remind me after"
            value={draft.reminderDelayMin}
            {...LIMITS.reminderDelayMin}
            format={minutes}
            helper="Time after you're back at the office."
            onChange={(v) => set('reminderDelayMin', v)}
          />
          <Divider />
          {textField('reminderTitle', 'Reminder title', { max: LIMITS.reminderTitle.max })}
          <Divider />
          {textField('reminderBody', 'Reminder text', { max: LIMITS.reminderBody.max, multiline: true })}
          <Divider />
          <Field
            label="Test the reminder"
            helper={
              testNote ??
              'Rings like the real one. Normal mode: tone + vibration. Vibrate or silent: vibration + blinking flashlight. Lock the phone to try it; open the app to stop.'
            }
          >
            <Button label="Ring in 5 seconds" variant="secondary" onPress={runTest} />
          </Field>
          <Divider />
          {textField('portalUrl', 'Portal link', {
            max: LIMITS.portalUrl.max,
            url: true,
            helper: 'Optional. Adds an "Open portal" button to the reminder.',
          })}
        </Section>

        <Section title="Break">
          {textField('breakMessage', 'Break message', {
            max: LIMITS.breakMessage.max,
            helper: 'Shown while a break is running.',
          })}
          <Divider />
          <SliderField
            label="Stop tracking after"
            value={draft.maxBreakMin}
            {...LIMITS.maxBreakMin}
            format={duration}
            helper="Safety stop if you don't come back. Tracking ends and you get a notification."
            onChange={(v) => set('maxBreakMin', v)}
          />
        </Section>

        <Section
          title="Office hours"
          footer={
            draft.officeHours.enabled
              ? 'Outside these hours the break button is off, and a running break stops at the end time.'
              : undefined
          }
        >
          <SwitchRow
            label="Limit to office hours"
            helper="Only allow breaks during your working hours."
            value={draft.officeHours.enabled}
            onChange={(enabled) => setHours({ enabled })}
          />
          {draft.officeHours.enabled ? (
            <>
              <Divider />
              {/* Pickers can't produce half-typed values, so show problems immediately. */}
              <Field label="Hours" error={errors.officeHours}>
                <View style={styles.timeRow}>
                  <TimeField
                    label="Start"
                    minutes={draft.officeHours.startMin}
                    invalid={!!errors.officeHours}
                    onChange={(startMin) => setHours({ startMin })}
                  />
                  <TimeField
                    label="End"
                    minutes={draft.officeHours.endMin}
                    invalid={!!errors.officeHours}
                    onChange={(endMin) => setHours({ endMin })}
                  />
                </View>
              </Field>
              <Divider />
              <Field label="Working days">
                <DayChips value={draft.officeHours.days} onChange={(days) => setHours({ days })} />
              </Field>
            </>
          ) : null}
        </Section>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            // Above the keyboard when it's open (edge-to-edge doesn't resize the window).
            bottom: keyboard,
            paddingBottom: keyboard > 0 ? space.md : insets.bottom + space.md,
            backgroundColor: colors.background,
            borderTopColor: colors.border,
          },
        ]}
      >
        {submitted && hasErrors ? (
          <Text style={[type.caption, { color: colors.danger }]} accessibilityLiveRegion="polite">
            Fix the highlighted fields to save.
          </Text>
        ) : null}
        <Button label={dirty ? 'Save' : 'Saved'} onPress={onSave} disabled={!dirty} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.xl },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    minHeight: 56,
    marginHorizontal: -space.lg,
    paddingHorizontal: space.lg,
  },
  linkText: { flex: 1, gap: 2 },
  flex: { flex: 1 },
  wifiList: { gap: space.sm },
  wifiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.input,
    borderCurve: 'continuous',
  },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  timeRow: { flexDirection: 'row', gap: space.md },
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
