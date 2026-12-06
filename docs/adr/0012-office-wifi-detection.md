# 12. Detect "back at the office" by office Wi-Fi (default), GPS zone optional

**Status:** Accepted (deviates from the original spec, which used a GPS zone only)

**Context:** On a real phone indoors, a fix was only accurate to ±137 m. The zone must be ≥100 m to ride out that jitter, so a break spot near the office (tea shop, canteen) sits *inside* the zone and the app never sees the user leave. The user's phone joins the company Wi-Fi automatically, and Wi-Fi range is roughly the building, which is a much tighter, unambiguous signal.

**Decision:**
- Settings gain `detection: 'wifi' | 'gps'` (default `'wifi'`) and `officeWifi: string[]` (up to 5 SSIDs, added with "Add current Wi-Fi"). GPS zone stays available.
- The snapshot (ADR 0006) records the method and the networks. A Wi-Fi break needs no office location; a GPS break still does (`startBlocker`: `no-wifi` / `no-office`).
- New event `WIFI { ssid | null }` (null = not on Wi-Fi). Leaving = off the office Wi-Fi on **2** checks in a row (rides out roaming between access points); returning = on it **once** (association is unambiguous). The other method's readings are ignored.
- During a break the existing foreground service keeps ticking every 30 s (ADR 0002); each tick reads the current SSID with `@react-native-community/netinfo`. GPS accuracy can drop to Balanced in Wi-Fi mode (decided in Phase 6).
- SSIDs are compared exactly (they are case-sensitive) after stripping Android's quotes; `<unknown ssid>` counts as "not on Wi-Fi".

**Consequences:**
- Android reveals Wi-Fi names only to apps with location permission and only while Location is on, so the permission is still needed (it is not used for GPS in Wi-Fi mode). It must be *precise* location: with approximate only, Android hides the SSID. "Allow all the time" is **not** needed in either mode: expo-location (SDK 58) only requires background permission when updates run *without* a foreground service, and ours always runs with one, started from the app while it is open (`startLocationUpdatesAsync` throws if started from the background).
- If the office Wi-Fi still reaches the break spot, leaving is not detected. A signal-strength threshold (NetInfo reports `strength`) can be added later.
- A slow auto-join only delays the reminder; a phone that never auto-joins never triggers it (the safety stop still ends the break).
