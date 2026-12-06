import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  Camera,
  GeoJSONSource,
  Layer,
  LogManager,
  Map,
  ViewAnnotation,
  type CameraRef,
  type InitialViewState,
} from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PlaceSearch, type PlaceSearchRef } from '@/components/PlaceSearch';
import { Button, SliderField } from '@/components/ui';
import { LIMITS } from '@/core/settings';
import type { LatLng } from '@/core/types';
import { roundLatLng, zoneCircle, zoomForRadius } from '@/core/zone';
import { useSettingsStore } from '@/store/settings';
import { space, type, useTheme } from '@/theme';

// Always the colourful style, also in dark mode: the dark style renders water and
// empty land in near-identical greys, which reads as "map not loaded".
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const WORLD_VIEW: InitialViewState = { center: [78.9, 20.6], zoom: 3 };
const FIX_TIMEOUT_MS = 15_000;
const LAST_FIX_MAX_AGE_MS = 2 * 60_000;
const ZOOM_IN_BELOW = 13;

// MapLibre forwards native logs as JS warnings; cancelled tile requests during
// camera moves are routine, so only surface real errors.
LogManager.setLogLevel('error');

const metres = (v: number) => `${v} m`;

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

type LocateState = { status: 'idle' } | { status: 'locating' } | { status: 'error'; message: string; settings?: boolean };

export default function OfficeScreen() {
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const saved = useSettingsStore((s) => s.settings);
  const setOffice = useSettingsStore((s) => s.setOffice);
  const params = useLocalSearchParams<{ radius?: string }>();

  // Settings may hand over an unsaved radius; otherwise start from the saved one.
  const startRadius = clampRadius(Number(params.radius) || saved.radiusM);
  const [pin, setPin] = useState<LatLng | null>(saved.office);
  const [radiusM, setRadiusM] = useState(startRadius);
  const [initialView, setInitialView] = useState<InitialViewState | null>(
    saved.office ? { center: [saved.office.lng, saved.office.lat], zoom: zoomForRadius(startRadius) } : null,
  );
  const [locate, setLocate] = useState<LocateState>({ status: 'idle' });
  // Accuracy of the fix that placed the pin; cleared when the pin is moved by hand.
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const camera = useRef<CameraRef>(null);
  // Latest map zoom (not state: it only steers what a tap does, never renders).
  const zoom = useRef(initialView?.zoom ?? WORLD_VIEW.zoom ?? 3);
  // Latest map centre, used to rank search results near what is on screen.
  const center = useRef<LatLng | null>(saved.office);
  const search = useRef<PlaceSearchRef>(null);

  // No office yet: open at the user's current location with the pin already
  // there (they can search or tap to change it). The last known position shows
  // at once; a fresh Wi-Fi / cell / GPS fix then refines it.
  useEffect(() => {
    if (initialView) return;
    let cancelled = false;
    (async () => {
      let view = WORLD_VIEW;
      let shown = false;
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) throw new Error('denied');
        const last = await Location.getLastKnownPositionAsync();
        if (cancelled) return;
        if (last) {
          const p = roundLatLng({ lat: last.coords.latitude, lng: last.coords.longitude });
          setPin(p);
          setInitialView({ center: [p.lng, p.lat], zoom: zoomForRadius(startRadius) });
          shown = true;
        }
        const fresh = await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          FIX_TIMEOUT_MS,
        );
        if (cancelled) return;
        const p = roundLatLng({ lat: fresh.coords.latitude, lng: fresh.coords.longitude });
        setPin(p);
        setAccuracyM(fresh.coords.accuracy == null ? null : Math.round(fresh.coords.accuracy));
        if (shown) {
          try {
            camera.current?.flyTo({ center: [p.lng, p.lat], zoom: zoomForRadius(startRadius), duration: 800 });
          } catch {
            // Map not ready yet; the pin still moved.
          }
        }
        else view = { center: [p.lng, p.lat], zoom: zoomForRadius(startRadius) };
      } catch {
        // Permission denied, location off or no fix: start from the region view.
      }
      if (!cancelled && !shown) setInitialView(view);
    })();
    return () => {
      cancelled = true;
    };
    // Runs once on open; later changes are made by the user on the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moveTo = (p: LatLng) => {
    try {
      camera.current?.flyTo({ center: [p.lng, p.lat], zoom: zoomForRadius(radiusM), duration: 800 });
    } catch {
      // Map not ready yet; the pin still moves.
    }
  };

  const placeFromFix = (pos: Location.LocationObject) => {
    const p = roundLatLng({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    setPin(p);
    setAccuracyM(pos.coords.accuracy == null ? null : Math.round(pos.coords.accuracy));
    moveTo(p);
  };

  // Like map apps: show the last known position at once, then refine with a
  // Wi-Fi / cell / GPS fix. Balanced accuracy works indoors, where a GPS-only
  // (High) fix often never arrives.
  const useMyLocation = async () => {
    setLocate({ status: 'locating' });
    let placed = false;
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setLocate({
          status: 'error',
          message: perm.canAskAgain
            ? 'Location permission is needed to find you. You can still tap the map.'
            : 'Location permission is off for Clock-Back.',
          settings: !perm.canAskAgain,
        });
        return;
      }
      const last = await Location.getLastKnownPositionAsync({ maxAge: LAST_FIX_MAX_AGE_MS, requiredAccuracy: 200 });
      if (last) {
        placeFromFix(last);
        placed = true;
      }
      const fresh = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        FIX_TIMEOUT_MS,
      );
      placeFromFix(fresh);
      setLocate({ status: 'idle' });
    } catch {
      setLocate(
        placed
          ? { status: 'idle' }
          : {
              status: 'error',
              message: 'Couldn’t find your location. Check that location is on, or tap the map instead.',
            },
      );
    }
  };

  const onSave = () => {
    if (!pin) return;
    setOffice(roundLatLng(pin), radiusM);
    router.back();
  };

  const dirty =
    !pin || !saved.office || pin.lat !== saved.office.lat || pin.lng !== saved.office.lng || radiusM !== saved.radiusM;
  const locating = locate.status === 'locating';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.mapWrap}>
        {initialView ? (
          <Map
            style={styles.map}
            mapStyle={MAP_STYLE}
            logo={false}
            attribution={false}
            compass
            onRegionDidChange={(e) => {
              zoom.current = e.nativeEvent.zoom;
              const [lng, lat] = e.nativeEvent.center;
              center.current = { lat, lng };
            }}
            onPress={(e) => {
              search.current?.close();
              const [lng, lat] = e.nativeEvent.lngLat;
              const p = roundLatLng({ lat, lng });
              setPin(p);
              setAccuracyM(null);
              setLocate({ status: 'idle' });
              // A pin dropped from far out is a rough guess: zoom in so it can be refined.
              if (zoom.current < ZOOM_IN_BELOW) moveTo(p);
            }}
          >
            <Camera ref={camera} initialViewState={initialView} minZoom={2} maxZoom={19} />
            {pin ? (
              <GeoJSONSource id="zone" data={zoneCircle(pin, radiusM)}>
                <Layer id="zone-fill" type="fill" paint={{ 'fill-color': colors.accent, 'fill-opacity': 0.16 }} />
                <Layer id="zone-line" type="line" paint={{ 'line-color': colors.accent, 'line-width': 2 }} />
              </GeoJSONSource>
            ) : null}
            {pin ? (
              <ViewAnnotation
                id="office-pin"
                lngLat={[pin.lng, pin.lat]}
                anchor="bottom"
                draggable
                onDragEnd={(e) => {
                  const [lng, lat] = e.nativeEvent.lngLat;
                  setPin(roundLatLng({ lat, lng }));
                  setAccuracyM(null);
                }}
              >
                <View collapsable={false} style={styles.pin}>
                  <MaterialIcons name="place" size={44} color={colors.accent} />
                </View>
              </ViewAnnotation>
            ) : null}
          </Map>
        ) : (
          <View style={[styles.map, styles.center]}>
            <ActivityIndicator color={colors.accent} />
          </View>
        )}
        {initialView ? (
          <PlaceSearch
            ref={search}
            near={() => center.current}
            onSelect={(place) => {
              const p = roundLatLng(place.location);
              setPin(p);
              setAccuracyM(null);
              setLocate({ status: 'idle' });
              moveTo(p);
            }}
          />
        ) : null}
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Opens the OpenStreetMap copyright page"
          onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}
          style={[styles.attribution, { backgroundColor: dark ? 'rgba(11,16,22,0.75)' : 'rgba(255,255,255,0.8)' }]}
        >
          <Text style={[type.caption, styles.attributionText, { color: colors.textMuted }]}>
            © OpenFreeMap © OpenMapTiles © OpenStreetMap contributors
          </Text>
        </Pressable>
      </View>

      <View
        style={[
          styles.panel,
          { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {pin
            ? `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}${accuracyM != null ? ` (±${accuracyM} m)` : ''} · Tap the map to move the pin, or long-press it and drag.`
            : 'Search, tap the map where your office is, or use your current location.'}
        </Text>
        {locate.status === 'error' ? (
          <View style={styles.errorRow}>
            <Text style={[type.caption, styles.flex, { color: colors.danger }]}>{locate.message}</Text>
            {locate.settings ? (
              <Pressable accessibilityRole="button" onPress={() => Linking.openSettings()} hitSlop={8}>
                <Text style={[type.label, { color: colors.accent }]}>Open settings</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <SliderField label="Zone radius" value={radiusM} {...LIMITS.radiusM} format={metres} onChange={setRadiusM} />
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button
              label={locating ? 'Locating…' : 'Use my location'}
              variant="secondary"
              onPress={useMyLocation}
              disabled={locating}
              accessibilityHint="Places the pin at your current GPS position"
            />
          </View>
          <View style={styles.flex}>
            <Button label={saved.office && !dirty ? 'Saved' : 'Save office'} onPress={onSave} disabled={!pin || !dirty} />
          </View>
        </View>
      </View>
    </View>
  );
}

function clampRadius(r: number) {
  const { min, max, step } = LIMITS.radiusM;
  const snapped = Math.round(r / step) * step;
  return Math.min(max, Math.max(min, snapped));
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  mapWrap: { flex: 1 },
  map: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  pin: { width: 44, height: 44, alignItems: 'center', justifyContent: 'flex-end' },
  attribution: {
    position: 'absolute',
    left: space.sm,
    bottom: space.sm,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: space.sm,
    paddingVertical: 2,
  },
  attributionText: { fontSize: 11 },
  panel: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  actions: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
