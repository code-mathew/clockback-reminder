import { classify, haversineM, isAccurate, thresholds } from '../src/core/geo';
import { north, OFFICE } from './helpers';

describe('haversineM', () => {
  it('is zero for the same point', () => {
    expect(haversineM(OFFICE, OFFICE)).toBe(0);
  });

  it('matches a known distance (London → Paris ≈ 343.6 km)', () => {
    const london = { lat: 51.5074, lng: -0.1278 };
    const paris = { lat: 48.8566, lng: 2.3522 };
    expect(haversineM(london, paris) / 1000).toBeCloseTo(343.6, 0);
  });

  it('matches one degree of latitude ≈ 111.2 km', () => {
    expect(haversineM({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111_195, -1);
  });

  it('is symmetric', () => {
    const a = { lat: 51.5, lng: -0.12 };
    const b = { lat: 48.85, lng: 2.35 };
    expect(haversineM(a, b)).toBeCloseTo(haversineM(b, a), 6);
  });

  it('round-trips the test helper offset', () => {
    expect(haversineM(OFFICE, north(150))).toBeCloseTo(150, 3);
  });
});

describe('thresholds', () => {
  it('puts a 25 m band on each side of the radius', () => {
    expect(thresholds(150)).toEqual({ insideM: 125, outsideM: 175 });
  });

  it('never lets the inside threshold drop below 50 m', () => {
    expect(thresholds(60)).toEqual({ insideM: 50, outsideM: 85 });
  });
});

describe('classify', () => {
  it.each([
    [0, 'inside'],
    [125, 'inside'],
    [125.01, 'band'],
    [150, 'band'],
    [174.99, 'band'],
    [175, 'outside'],
    [1000, 'outside'],
  ] as const)('%p m with radius 150 → %s', (d, zone) => {
    expect(classify(d, 150)).toBe(zone);
  });
});

describe('isAccurate', () => {
  it.each([
    [5, true],
    [100, true],
    [100.1, false],
    [null, false],
    [Number.NaN, false],
    [-1, false],
  ] as const)('%p → %p', (acc, ok) => {
    expect(isAccurate(acc)).toBe(ok);
  });
});
