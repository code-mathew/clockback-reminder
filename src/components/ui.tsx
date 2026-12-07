import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Slider from '@react-native-community/slider';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View, type TextInputProps } from 'react-native';

import { formatMinutes } from '@/core/officeHours';
import type { Weekday } from '@/core/types';
import { radius, space, type, useTheme } from '@/theme';

/** A titled group of related controls. */
export function Section({ title, footer, children }: { title: string; footer?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[type.heading, styles.sectionTitle, { color: colors.textSubtle }]}>{title}</Text>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>{children}</View>
      {footer ? <Text style={[type.caption, styles.sectionFooter, { color: colors.textSubtle }]}>{footer}</Text> : null}
    </View>
  );
}

/** Label + control + helper/error text. Error replaces the helper when present. */
export function Field({
  label,
  value,
  helper,
  error,
  children,
}: {
  label: string;
  value?: string;
  helper?: string;
  error?: string | null;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <View style={styles.fieldHeader}>
        <Text style={[type.label, { color: colors.text }]}>{label}</Text>
        {value ? <Text style={[type.label, styles.value, { color: colors.textMuted }]}>{value}</Text> : null}
      </View>
      {children}
      {error ? (
        <Text style={[type.caption, { color: colors.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helper ? (
        <Text style={[type.caption, { color: colors.textSubtle }]}>{helper}</Text>
      ) : null}
    </View>
  );
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

export function TextField({ invalid, style, ...props }: TextInputProps & { invalid?: boolean }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = invalid ? colors.danger : focused ? colors.accent : colors.border;
  return (
    <TextInput
      placeholderTextColor={colors.textSubtle}
      selectionColor={colors.accent}
      {...props}
      onFocus={(e) => {
        setFocused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      style={[
        type.body,
        styles.input,
        { color: colors.text, backgroundColor: colors.surfaceMuted, borderColor },
        style,
      ]}
    />
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step,
  format,
  helper,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  helper?: string;
  onChange: (v: number) => void;
}) {
  const { colors } = useTheme();
  return (
    <Field label={label} value={format(value)} helper={helper}>
      <Slider
        value={value}
        minimumValue={min}
        maximumValue={max}
        step={step}
        onValueChange={onChange}
        minimumTrackTintColor={colors.accent}
        maximumTrackTintColor={colors.textSubtle}
        thumbTintColor={colors.accent}
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: format(value) }}
        style={styles.slider}
      />
    </Field>
  );
}

export function SwitchRow({
  label,
  helper,
  value,
  onChange,
}: {
  label: string;
  helper?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={styles.switchRow}
    >
      <View style={styles.switchText}>
        <Text style={[type.label, { color: colors.text }]}>{label}</Text>
        {helper ? <Text style={[type.caption, { color: colors.textSubtle }]}>{helper}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.border, true: colors.accent }}
        thumbColor={colors.surface}
        importantForAccessibility="no"
      />
    </Pressable>
  );
}

const DAY_LABELS: { day: Weekday; short: string; long: string }[] = [
  { day: 1, short: 'Mon', long: 'Monday' },
  { day: 2, short: 'Tue', long: 'Tuesday' },
  { day: 3, short: 'Wed', long: 'Wednesday' },
  { day: 4, short: 'Thu', long: 'Thursday' },
  { day: 5, short: 'Fri', long: 'Friday' },
  { day: 6, short: 'Sat', long: 'Saturday' },
  { day: 0, short: 'Sun', long: 'Sunday' },
];

export function DayChips({ value, onChange }: { value: Weekday[]; onChange: (days: Weekday[]) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips}>
      {DAY_LABELS.map(({ day, short, long }) => {
        const selected = value.includes(day);
        return (
          <Pressable
            key={day}
            onPress={() => onChange(selected ? value.filter((d) => d !== day) : [...value, day].sort())}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={long}
            hitSlop={4}
            style={[
              styles.chip,
              selected
                ? { backgroundColor: colors.accent, borderColor: colors.accent }
                : { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
            ]}
          >
            <Text style={[type.caption, styles.chipText, { color: selected ? colors.onAccent : colors.textMuted }]}>
              {short}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Shows HH:MM and opens the platform time picker on tap. */
export function TimeField({
  label,
  minutes,
  invalid,
  onChange,
}: {
  label: string;
  minutes: number;
  invalid?: boolean;
  onChange: (minutes: number) => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const date = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);

  const onPicked = (event: DateTimePickerEvent, picked?: Date) => {
    setOpen(false);
    if (event.type === 'set' && picked) onChange(picked.getHours() * 60 + picked.getMinutes());
  };

  return (
    <View style={styles.timeField}>
      <Text style={[type.caption, { color: colors.textSubtle }]}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${formatMinutes(minutes)}`}
        accessibilityHint="Opens a time picker"
        style={({ pressed }) => [
          styles.input,
          styles.timeButton,
          {
            backgroundColor: pressed ? colors.border : colors.surfaceMuted,
            borderColor: invalid ? colors.danger : colors.border,
          },
        ]}
      >
        <Text style={[type.label, styles.value, { color: colors.text }]}>{formatMinutes(minutes)}</Text>
      </Pressable>
      {open ? <DateTimePicker value={date} mode="time" is24Hour onChange={onPicked} /> : null}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  accessibilityHint?: string;
}) {
  const { colors } = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [
        styles.button,
        disabled
          ? // Neutral and readable, rather than a faded accent with low-contrast text.
            { backgroundColor: colors.surfaceMuted }
          : primary
            ? { backgroundColor: pressed ? colors.accentPressed : colors.accent }
            : { backgroundColor: pressed ? colors.border : colors.surfaceMuted },
        pressed && !disabled ? styles.pressed : null,
      ]}
    >
      <Text
        style={[
          type.label,
          styles.buttonText,
          { color: disabled ? colors.textSubtle : primary ? colors.onAccent : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Pick one of a few options (2–3), shown side by side. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, { backgroundColor: colors.surfaceMuted }]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={[
              styles.segment,
              selected ? { backgroundColor: colors.accent } : null,
            ]}
          >
            <Text style={[type.label, { color: selected ? colors.onAccent : colors.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  sectionTitle: { paddingHorizontal: space.xs },
  sectionFooter: { paddingHorizontal: space.xs },
  card: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  field: { gap: space.sm, paddingVertical: space.md },
  fieldHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md },
  value: { fontVariant: ['tabular-nums'] },
  divider: { height: StyleSheet.hairlineWidth },
  input: {
    minHeight: 48,
    borderRadius: radius.input,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  slider: { height: 40, marginHorizontal: -space.sm },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: space.md,
    minHeight: 56,
  },
  switchText: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minWidth: 48,
    minHeight: 40,
    borderRadius: radius.input,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
  },
  chipText: { fontWeight: '600' },
  timeField: { flex: 1, gap: space.xs },
  timeButton: { justifyContent: 'center' },
  button: {
    minHeight: 52,
    borderRadius: radius.button,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  buttonText: { fontWeight: '600' },
  segmented: { flexDirection: 'row', borderRadius: radius.input, borderCurve: 'continuous', padding: 3, gap: 3 },
  segment: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.input - 3,
    borderCurve: 'continuous',
  },
  pressed: { transform: [{ scale: 0.98 }] },
});
