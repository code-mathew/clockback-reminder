import { haversineM } from '@/core/geo';
import { roundLatLng, zoneCircle, zoomForRadius } from '@/core/zone';

import { OFFICE } from './helpers';

describe('zoneCircle', () => {
  it.each([100, 150, 500])('puts every vertex %i m from the centre', (r) => {
    const ring = zoneCircle(OFFICE, r).geometry.coordinates[0];
    expect(ring.length).toBe(65); // 64 steps + closing point
    for (const [lng, lat] of ring) {
      expect(haversineM(OFFICE, { lat, lng })).toBeCloseTo(r, -1); // within ~5 m
    }
  });

  it('is a closed ring', () => {
    const ring = zoneCircle(OFFICE, 150, 16).geometry.coordinates[0];
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });
});

describe('zoomForRadius', () => {
  it('zooms out as the zone grows', () => {
    expect(zoomForRadius(100)).toBe(16);
    expect(zoomForRadius(150)).toBe(16);
    expect(zoomForRadius(250)).toBe(15.5);
    expect(zoomForRadius(500)).toBe(15);
  });
});

describe('roundLatLng', () => {
  it('keeps 5 decimals', () => {
    expect(roundLatLng({ lat: 12.9716123456, lng: 77.5946987654 })).toEqual({ lat: 12.97161, lng: 77.5947 });
  });
});
