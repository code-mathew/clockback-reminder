import { isOfficeReady, missingRequired, setupItems, type SetupStatus } from '@/core/setup';

const allGood: SetupStatus = {
  notifications: 'granted',
  location: 'granted',
  locationServices: true,
  batteryOptimized: false,
  officeReady: true,
};

describe('setupItems / missingRequired', () => {
  it('reports nothing missing when everything is in place', () => {
    expect(missingRequired(allGood)).toEqual([]);
    expect(setupItems(allGood).every((i) => i.done)).toBe(true);
  });

  it('lists missing required items in fix order', () => {
    const s: SetupStatus = {
      notifications: 'ask',
      location: 'blocked',
      locationServices: false,
      batteryOptimized: true,
      officeReady: false,
    };
    expect(missingRequired(s)).toEqual(['notifications', 'location', 'locationServices', 'office']);
  });

  it('treats approximate location as missing (Wi-Fi names need precise)', () => {
    expect(missingRequired({ ...allGood, location: 'approximate' })).toEqual(['location']);
  });

  it('only recommends the battery step', () => {
    const items = setupItems({ ...allGood, batteryOptimized: true });
    expect(items.find((i) => i.id === 'battery')).toEqual({ id: 'battery', done: false, required: false });
    expect(missingRequired({ ...allGood, batteryOptimized: true })).toEqual([]);
  });

  it('counts an unknown battery state as done', () => {
    expect(setupItems({ ...allGood, batteryOptimized: null }).find((i) => i.id === 'battery')?.done).toBe(true);
  });
});

describe('isOfficeReady', () => {
  it('needs a Wi-Fi in Wi-Fi mode and a pin in GPS mode', () => {
    expect(isOfficeReady('wifi', ['Acme'], null)).toBe(true);
    expect(isOfficeReady('wifi', [], { lat: 1, lng: 2 })).toBe(false);
    expect(isOfficeReady('gps', [], { lat: 1, lng: 2 })).toBe(true);
    expect(isOfficeReady('gps', ['Acme'], null)).toBe(false);
  });
});
