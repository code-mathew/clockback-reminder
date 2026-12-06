import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, DayChips, Divider, Field, Section, SliderField, SwitchRow, TextField, TimeField } from '@/components/ui';
import { LIMITS, validateSettings, type SettingsErrors } from '@/core/settings';
import type { Settings } from '@/core/types';
import { useSettingsStore } from '@/store/settings';
import { space, type, useTheme } from '@/theme';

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

  const errors = validateSettings(draft);
  const shown = (key: keyof SettingsErrors) => (submitted || touched[key] ? errors[key] : undefined);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const hasErrors = Object.keys(errors).length > 0;

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setEdits((e) => ({ ...e, [key]: value }));
  const setHours = (patch: Partial<Settings['officeHours']>) =>
    setEdits((e) => ({ ...e, officeHours: { ...(e.officeHours ?? saved.officeHours), ...patch } }));
  const touch = (key: keyof SettingsErrors) => setTouched((t) => (t[key] ? t : { ...t, [key]: true }));

  const onSave = () => {
    setSubmitted(true);
    if (save(draft)) router.back();
  };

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
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
      >
        <Section title="Office">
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
        </Section>

        <Section title="Reminder">
          <SliderField
            label="Remind me after"
            value={draft.reminderDelayMin}
            {...LIMITS.reminderDelayMin}
            format={minutes}
            helper="Time after you're back in the zone."
            onChange={(v) => set('reminderDelayMin', v)}
          />
          <Divider />
          {textField('reminderTitle', 'Reminder title', { max: LIMITS.reminderTitle.max })}
          <Divider />
          {textField('reminderBody', 'Reminder text', { max: LIMITS.reminderBody.max, multiline: true })}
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
          { paddingBottom: insets.bottom + space.md, backgroundColor: colors.background, borderTopColor: colors.border },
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
