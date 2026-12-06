// Office Wi-Fi detection (ADR 0012). Pure helpers, no I/O.

/** Off the office Wi-Fi this many checks in a row = left (rides out roaming blips). */
export const WIFI_EXIT_STREAK = 2;
/** Back on the office Wi-Fi once = returned (association is unambiguous). */
export const WIFI_RETURN_STREAK = 1;
/** 802.11 SSIDs are at most 32 bytes. */
export const MAX_SSID_LENGTH = 32;
export const MAX_OFFICE_WIFI = 5;

/**
 * Cleans an SSID as reported by Android: strips surrounding quotes and spaces.
 * Returns null for "not connected" / hidden values ("<unknown ssid>", empty).
 */
export function normalizeSsid(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  let s = raw.trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) s = s.slice(1, -1).trim();
  if (s === '' || s.toLowerCase() === '<unknown ssid>' || s === '0x') return null;
  return s;
}

/** SSIDs are case-sensitive, so the match is exact (after cleaning). */
export function isOfficeWifi(ssid: string | null, officeWifi: readonly string[]): boolean {
  const s = normalizeSsid(ssid);
  return s !== null && officeWifi.includes(s);
}
