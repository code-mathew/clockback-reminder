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

const join = (parts: (string | undefined)[]) => {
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
