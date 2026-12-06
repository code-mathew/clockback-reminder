import * as Location from 'expo-location';

import { geocodedPlace, matchesAllWords, mergeResults, parsePhoton, type Place } from '@/core/placeSearch';
import type { LatLng } from '@/core/types';

// Photon: free OpenStreetMap search by komoot (https://photon.komoot.io), no key.
// Fair use only: callers debounce typing and cancel stale requests.
const ENDPOINT = 'https://photon.komoot.io/api/';
const USER_AGENT = 'ClockBack/1.0 (+https://github.com/code-mathew/clockback-reminder)';

/**
 * Searches OpenStreetMap places by name or address. `near` biases results
 * towards the area on screen. Only the query text and that point are sent.
 */
export async function searchOsm(query: string, near: LatLng | null, signal?: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, limit: '8', lang: 'en' });
  if (near) {
    params.set('lat', near.lat.toFixed(3));
    params.set('lon', near.lng.toFixed(3));
  }
  const res = await fetch(`${ENDPOINT}?${params.toString()}`, {
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
    signal,
  });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  return parsePhoton(await res.json());
}

/**
 * Fallback for places missing from OpenStreetMap (e.g. many company offices):
 * the phone's own geocoder (Google data via Play services). It returns at most
 * one coordinate, so it is labelled by reverse geocoding. Needs location
 * permission; returns nothing without it.
 */
export async function searchDevice(query: string): Promise<Place[]> {
  const perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) return [];
  const [hit] = await Location.geocodeAsync(query);
  if (!hit) return [];
  const location = { lat: hit.latitude, lng: hit.longitude };
  let address: Location.LocationGeocodedAddress | null = null;
  try {
    [address = null] = await Location.reverseGeocodeAsync({ latitude: hit.latitude, longitude: hit.longitude });
  } catch {
    // The coordinate alone is still useful.
  }
  return [geocodedPlace(query, location, address)];
}

/**
 * OpenStreetMap first. When no OSM result matches every word typed (the place is
 * probably not mapped), the phone's geocoder is asked too and its match leads.
 */
export async function searchPlaces(query: string, near: LatLng | null, signal?: AbortSignal): Promise<Place[]> {
  let osm: Place[] = [];
  let osmFailed = false;
  try {
    osm = await searchOsm(query, near, signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    osmFailed = true;
  }
  if (osm.some((p) => matchesAllWords(p, query))) return osm;
  if (signal?.aborted) throw new Error('aborted');
  let best: Place | null = null;
  try {
    [best = null] = await searchDevice(query);
  } catch (e) {
    // Both sources failed: report it as an error, not as "nothing found".
    if (osmFailed) throw e;
  }
  return mergeResults(osm, best, query);
}
