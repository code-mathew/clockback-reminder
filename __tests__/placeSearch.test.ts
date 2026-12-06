import { geocodedPlace, matchesAllWords, mergeResults, normalizeQuery, parsePhoton, type Place } from '@/core/placeSearch';

const feature = (props: Record<string, unknown>, coordinates: unknown = [76.3628, 10.0105], type = 'Point') => ({
  type: 'Feature',
  properties: props,
  geometry: { type, coordinates },
});

describe('normalizeQuery', () => {
  it('trims and collapses spaces', () => {
    expect(normalizeQuery('  info   park  ')).toBe('info park');
  });
  it('rejects short queries', () => {
    expect(normalizeQuery('ab')).toBeNull();
    expect(normalizeQuery('   ')).toBeNull();
  });
});

describe('parsePhoton', () => {
  it('builds title, subtitle and location', () => {
    const places = parsePhoton({
      features: [
        feature({
          osm_type: 'W',
          osm_id: 1,
          name: 'Infopark Kochi',
          district: 'Edachira',
          city: 'Ernakulam',
          state: 'Kerala',
          country: 'India',
        }),
      ],
    });
    expect(places).toEqual([
      {
        id: 'W1',
        title: 'Infopark Kochi',
        subtitle: 'Edachira, Ernakulam, Kerala, India',
        location: { lat: 10.0105, lng: 76.3628 },
      },
    ]);
  });

  it('uses the street (with house number) when there is no name', () => {
    const [p] = parsePhoton({ features: [feature({ street: 'MG Road', housenumber: '12', city: 'Kochi' })] });
    expect(p.title).toBe('MG Road 12');
    expect(p.subtitle).toBe('Kochi');
  });

  it('drops duplicate parts and parts equal to the title', () => {
    const [p] = parsePhoton({ features: [feature({ name: 'Kochi', city: 'Kochi', district: 'kochi', state: 'Kerala' })] });
    expect(p.subtitle).toBe('Kerala');
  });

  it('skips features without a usable point or title', () => {
    const places = parsePhoton({
      features: [
        feature({ name: 'Bad' }, [999, 10]),
        feature({ name: 'Bad' }, ['x', 'y']),
        feature({ name: 'Bad' }, [1]),
        feature({ name: 'Line' }, [1, 2], 'LineString'),
        feature({}),
        { properties: { name: 'No geometry' } },
        feature({ name: 'Good' }),
      ],
    });
    expect(places.map((p) => p.title)).toEqual(['Good']);
  });

  it('de-duplicates by OSM id and respects the limit', () => {
    const many = Array.from({ length: 10 }, (_, i) => feature({ osm_type: 'N', osm_id: i % 8, name: `P${i}` }));
    const places = parsePhoton({ features: many }, 6);
    expect(places).toHaveLength(6);
    expect(new Set(places.map((p) => p.id)).size).toBe(6);
  });

  it('returns nothing for malformed responses', () => {
    expect(parsePhoton(null)).toEqual([]);
    expect(parsePhoton({})).toEqual([]);
    expect(parsePhoton({ features: 'nope' })).toEqual([]);
  });
});

describe('geocodedPlace', () => {
  const at = { lat: 10.01, lng: 76.36 };

  it('titles the match with the query and shows the formatted address', () => {
    const p = geocodedPlace('  Centrim   global kannur ', at, { formattedAddress: '38, Thavakkara Rd, Kannur, Kerala' });
    expect(p).toEqual({
      id: 'geocoder:10.01000,76.36000',
      title: 'Centrim global kannur',
      subtitle: 'Best match · 38, Thavakkara Rd, Kannur, Kerala',
      location: at,
    });
  });

  it('builds the address from parts when there is no formatted address', () => {
    const p = geocodedPlace('acme', at, { streetNumber: '12', street: 'MG Road', city: 'Kochi', district: 'Kochi' });
    expect(p.subtitle).toBe('Best match · 12 MG Road, Kochi');
  });

  it('works without an address', () => {
    expect(geocodedPlace('Acme Labs', at, null)).toMatchObject({ title: 'Acme Labs', subtitle: 'Best match' });
  });
});

describe('matchesAllWords / mergeResults', () => {
  const place = (title: string, subtitle: string, lat = 11.9, lng = 75.37): Place => ({
    id: title,
    title,
    subtitle,
    location: { lat, lng },
  });
  const loose = place('global complex', 'Puzhathi, Kannur, Kerala');
  const exact = place('Centrim Global', 'Kannur, Kerala', 11.95, 75.4);
  const best = place('Centrim Global', 'Best match · Kannur', 11.87, 75.35);

  it('matches every query word, case- and punctuation-insensitively', () => {
    expect(matchesAllWords(exact, 'centrim global, KANNUR')).toBe(true);
    expect(matchesAllWords(loose, 'centrim global kannur')).toBe(false);
    expect(matchesAllWords(loose, '  ')).toBe(false);
  });

  it('puts the best match first when no OSM result matches all words', () => {
    expect(mergeResults([loose], best, 'centrim global kannur').map((p) => p.subtitle)).toEqual([
      best.subtitle,
      loose.subtitle,
    ]);
  });

  it('puts the best match last when an OSM result already matches', () => {
    expect(mergeResults([exact], best, 'centrim global kannur')).toEqual([exact, best]);
  });

  it('drops a best match that duplicates an OSM result, and handles none', () => {
    const dup = place('Same', 'Best match', loose.location.lat + 0.0001, loose.location.lng);
    expect(mergeResults([loose], dup, 'x y z')).toEqual([loose]);
    expect(mergeResults([loose], null, 'x')).toEqual([loose]);
  });
});
