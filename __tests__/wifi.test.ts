import { isOfficeWifi, normalizeSsid } from '@/core/wifi';

describe('normalizeSsid', () => {
  it.each([
    ['Office-5G', 'Office-5G'],
    ['"Office-5G"', 'Office-5G'],
    ['  Office Guest  ', 'Office Guest'],
    ['"  spaced  "', 'spaced'],
  ])('cleans %p', (raw, expected) => {
    expect(normalizeSsid(raw)).toBe(expected);
  });

  it.each([null, undefined, '', '   ', '<unknown ssid>', '"<unknown ssid>"', '0x', '""'])('treats %p as no network', (raw) => {
    expect(normalizeSsid(raw)).toBeNull();
  });
});

describe('isOfficeWifi', () => {
  const office = ['Acme-Staff', 'Acme 5G'];

  it('matches exactly, after cleaning', () => {
    expect(isOfficeWifi('Acme-Staff', office)).toBe(true);
    expect(isOfficeWifi('"Acme 5G"', office)).toBe(true);
  });

  it('is case-sensitive like Wi-Fi names', () => {
    expect(isOfficeWifi('acme-staff', office)).toBe(false);
  });

  it('is false for other networks and when not connected', () => {
    expect(isOfficeWifi('Tea-Shop', office)).toBe(false);
    expect(isOfficeWifi(null, office)).toBe(false);
    expect(isOfficeWifi('<unknown ssid>', office)).toBe(false);
  });
});
