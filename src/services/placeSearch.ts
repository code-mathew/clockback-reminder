import { parsePhoton, type Place } from '@/core/placeSearch';
import type { LatLng } from '@/core/types';

// Photon: free OpenStreetMap search by komoot (https://photon.komoot.io), no key.
// Fair use only: callers debounce typing and cancel stale requests.
const ENDPOINT = 'https://photon.komoot.io/api/';
const USER_AGENT = 'ClockBack/1.0 (+https://github.com/code-mathew/clockback-reminder)';

/**
 * Searches places by name or address. `near` biases results towards the area
 * on screen. Only the query text and that point are sent.
 */
export async function searchPlaces(query: string, near: LatLng | null, signal?: AbortSignal): Promise<Place[]> {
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
