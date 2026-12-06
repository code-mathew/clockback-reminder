import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { normalizeQuery, type Place } from '@/core/placeSearch';
import type { LatLng } from '@/core/types';
import { searchPlaces } from '@/services/placeSearch';
import { radius, space, type, useTheme } from '@/theme';

const DEBOUNCE_MS = 400;

type Status = 'idle' | 'searching' | 'done' | 'error';

export type PlaceSearchRef = { close: () => void };

/**
 * Floating search box with type-ahead suggestions. Typing is debounced and stale
 * requests are cancelled, so only the latest query hits the network.
 */
export function PlaceSearch({
  near,
  onSelect,
  ref,
}: {
  /** Area to rank results around (usually the map centre). */
  near: () => LatLng | null;
  onSelect: (place: Place) => void;
  ref?: Ref<PlaceSearchRef>;
}) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [open, setOpen] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const request = useRef<AbortController | null>(null);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    request.current?.abort();
    request.current = null;
  };

  // Drop any pending request when the screen goes away.
  useEffect(() => cancel, []);

  const close = () => {
    setOpen(false);
    input.current?.blur();
    Keyboard.dismiss();
  };
  useImperativeHandle(ref, () => ({ close }));

  const run = async (q: string) => {
    const controller = new AbortController();
    request.current = controller;
    try {
      const places = await searchPlaces(q, near(), controller.signal);
      if (controller.signal.aborted) return;
      setResults(places);
      setStatus('done');
    } catch {
      if (controller.signal.aborted) return;
      setResults([]);
      setStatus('error');
    }
  };

  const onChangeText = (text: string) => {
    setQuery(text);
    setOpen(true);
    cancel();
    const q = normalizeQuery(text);
    if (!q) {
      setResults([]);
      setStatus('idle');
      return;
    }
    setStatus('searching');
    timer.current = setTimeout(() => run(q), DEBOUNCE_MS);
  };

  const clear = () => {
    cancel();
    setQuery('');
    setResults([]);
    setStatus('idle');
    input.current?.focus();
  };

  const pick = (place: Place) => {
    cancel();
    setQuery(place.title);
    close();
    onSelect(place);
  };

  const showList = open && status !== 'idle';

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <MaterialIcons name="search" size={22} color={colors.textMuted} />
        <TextInput
          ref={input}
          value={query}
          onChangeText={onChangeText}
          onFocus={() => setOpen(true)}
          onSubmitEditing={() => {
            const q = normalizeQuery(query);
            if (!q) return;
            cancel();
            setStatus('searching');
            run(q);
          }}
          placeholder="Search for your office or address"
          placeholderTextColor={colors.textSubtle}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search places"
          style={[type.body, styles.input, { color: colors.text }]}
        />
        {status === 'searching' ? <ActivityIndicator size="small" color={colors.accent} /> : null}
        {query.length > 0 ? (
          <Pressable onPress={clear} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
            <MaterialIcons name="close" size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {showList ? (
        <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {status === 'error' ? (
            <Text style={[type.caption, styles.message, { color: colors.danger }]}>
              Search isn’t available right now. Check your internet connection, or move the map by hand.
            </Text>
          ) : null}
          {status === 'done' && results.length === 0 ? (
            <Text style={[type.caption, styles.message, { color: colors.textMuted }]}>
              No places found. Try a building name, street or area.
            </Text>
          ) : null}
          {status === 'searching' && results.length === 0 ? (
            <Text style={[type.caption, styles.message, { color: colors.textMuted }]}>Searching…</Text>
          ) : null}
          {results.map((place, i) => (
            <Pressable
              key={place.id}
              onPress={() => pick(place)}
              accessibilityRole="button"
              accessibilityLabel={`${place.title}, ${place.subtitle}`}
              style={({ pressed }) => [
                styles.row,
                i > 0 ? { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth } : null,
                pressed ? { backgroundColor: colors.surfaceMuted } : null,
              ]}
            >
              <MaterialIcons name="place" size={20} color={colors.textMuted} />
              <View style={styles.rowText}>
                <Text style={[type.label, { color: colors.text }]} numberOfLines={1}>
                  {place.title}
                </Text>
                {place.subtitle ? (
                  <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
                    {place.subtitle}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: space.md, left: space.md, right: space.md, gap: space.sm },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.input,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.18)',
  },
  input: { flex: 1, paddingVertical: space.sm },
  list: {
    borderRadius: radius.card,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2)',
  },
  message: { padding: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  rowText: { flex: 1, gap: 2 },
});
