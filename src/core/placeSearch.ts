import type { LatLng } from './types';

/** One search suggestion, ready to show in a list. */
export type Place = {
  id: string;
  title: string;
  subtitle: string;
  location: LatLng;
};

type PhotonProps = {
  osm_type?: string;
  osm_id?: number;
  name?: string;
  housenumber?: string;
  street?: string;
  locality?: string;
  district?: string;
  city?: string;
  county?: string;
  state?: string;
  country?: string;
};

type PhotonFeature = {
  properties?: PhotonProps;
  geometry?: { type?: string; coordinates?: unknown };
};

export const MIN_QUERY_LENGTH = 3;

/** Trimmed query, or null when it is too short to be worth a request. */
export function normalizeQuery(q: string): string | null {
  const t = q.trim().replace(/\s+/g, ' ');
  return t.length >= MIN_QUERY_LENGTH ? t : null;
}

const join = (parts: (string | null | undefined)[]) => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const v = p?.trim();
    if (v && !seen.has(v.toLowerCase())) {
      seen.add(v.toLowerCase());
      out.push(v);
    }
  }
  return out;
};

/** Turns a Photon (OpenStreetMap) GeoJSON response into display-ready places. */
export function parsePhoton(json: unknown, limit = 6): Place[] {
  const features = (json as { features?: unknown })?.features;
  if (!Array.isArray(features)) return [];
  const places: Place[] = [];
  const ids = new Set<string>();
  for (const f of features as PhotonFeature[]) {
    const c = f?.geometry?.coordinates;
    if (f?.geometry?.type !== 'Point' || !Array.isArray(c) || c.length < 2) continue;
    const [lng, lat] = c as [unknown, unknown];
    if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;

    const p = f.properties ?? {};
    const street = join([p.street && p.housenumber ? `${p.street} ${p.housenumber}` : p.street])[0];
    const title = p.name?.trim() || street || p.city || p.county || p.state;
    if (!title) continue;
    const subtitle = join([street, p.locality, p.district, p.city, p.state, p.country])
      .filter((s) => s.toLowerCase() !== title.toLowerCase())
      .join(', ');

    const id = p.osm_type && p.osm_id != null ? `${p.osm_type}${p.osm_id}` : `${lat},${lng},${title}`;
    if (ids.has(id)) continue;
    ids.add(id);
    places.push({ id, title, subtitle, location: { lat, lng } });
    if (places.length >= limit) break;
  }
  return places;
}

/** Address fields from the platform geocoder (a subset of expo-location's type). */
export type GeocodedAddress = {
  name?: string | null;
  streetNumber?: string | null;
  street?: string | null;
  district?: string | null;
  city?: string | null;
  subregion?: string | null;
  region?: string | null;
  country?: string | null;
  formattedAddress?: string | null;
};

/**
 * Builds the single "best match" place from the platform (Google) geocoder,
 * which returns a coordinate only; `address` comes from reverse geocoding it.
 * The title is what the user typed (that is what was matched); the address
 * shows where it landed.
 */
export function geocodedPlace(query: string, location: LatLng, address: GeocodedAddress | null): Place {
  const a = address ?? {};
  const title = query.trim().replace(/\s+/g, ' ');
  const street = join([a.street && a.streetNumber ? `${a.streetNumber} ${a.street}` : a.street])[0];
  const where =
    a.formattedAddress?.trim() || join([street, a.district, a.city, a.subregion, a.region, a.country]).join(', ');
  const subtitle = where ? `Best match · ${where}` : 'Best match';
  return { id: `geocoder:${location.lat.toFixed(5)},${location.lng.toFixed(5)}`, title, subtitle, location };
}

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 0);

/** True when every word of the query appears in the place's title or address. */
export function matchesAllWords(place: Place, query: string): boolean {
  const hay = new Set(words(`${place.title} ${place.subtitle}`));
  const q = words(query);
  return q.length > 0 && q.every((w) => hay.has(w));
}

/**
 * Merges OpenStreetMap results with the phone geocoder's best match. The best
 * match goes first unless an OSM result already matches every query word, and
 * is dropped when it duplicates an OSM result.
 */
export function mergeResults(osm: Place[], best: Place | null, query: string): Place[] {
  if (!best) return osm;
  const near = (a: Place, b: Place) =>
    Math.abs(a.location.lat - b.location.lat) < 0.0005 && Math.abs(a.location.lng - b.location.lng) < 0.0005;
  if (osm.some((p) => near(p, best))) return osm;
  return osm.some((p) => matchesAllWords(p, query)) ? [...osm, best] : [best, ...osm];
}
