import { normalizeQuery, parsePhoton } from '@/core/placeSearch';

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
