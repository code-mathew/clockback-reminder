<p align="center"><img src="assets/images/icon-preview.png" width="96" alt="Clock-Back icon"></p>

# Clock-Back Reminder

An Android app that reminds you to **clock back in** on your office attendance portal after a break.

Tap **I'm on a break** when you head out. When you're back at the office, Clock-Back waits a few minutes, then rings like an alarm: **"Did you clock back in?"**, with **Open portal** and **I've clocked in** buttons.

- **Knows you're back by your office Wi-Fi** (default), or by a GPS zone around the office.
- **Rings even on silent.** Normal mode: alarm tone + vibration. Vibrate or silent: vibration + **blinking flashlight**, no sound. It keeps going until you open the app (up to 10 minutes).
- **Tracks only during a break**, from the tap until you're back (or a safety stop).
- **No backend, no account, no analytics.** Settings and break state stay on the phone.
- Free and open source ([MIT](LICENSE)).

## Install

Download the APK from the [latest release](https://github.com/code-mathew/clockback-reminder/releases) and open it on your phone (allow "Install unknown apps" for your browser or file manager when asked). Android 8 or newer; built for 64-bit ARM phones (almost every phone from the last several years).

## Set up (2 minutes)

On first launch a checklist walks you through:

| Step | Why |
|---|---|
| **Notifications** | The reminder is a notification. |
| **Precise location** ("While using the app") | Android only reveals Wi-Fi names to apps with precise location. In Wi-Fi mode no GPS is used. "Allow all the time" is **not** needed. |
| **Location switched on** | Same reason: Android hides Wi-Fi names while Location is off. |
| **Office Wi-Fi** | While connected at the office: Settings → **Add current Wi-Fi** → Save. Add up to 5 (e.g. a 5 GHz and a guest network). |
| **No battery limits** (recommended) | Stops Android from pausing break tracking. |

Then try Settings → **Ring in 5 seconds**, lock the phone, and see how the reminder feels.

## How it works

1. **I'm on a break** starts a small background service (notification: "On a break").
2. Every 30 seconds it checks the Wi-Fi name. Off your office Wi-Fi **twice in a row** (≈1 minute) = you've left. Back on it **once** = you're back.
3. The reminder is booked as an **exact alarm clock**, *Remind me after* minutes later (default 5). Android fires these on time even in deep sleep; you'll see the alarm icon in the status bar meanwhile.
4. When it rings: tone or flashlight depending on the ring mode, plus vibration. **Open the app**, tap the notification, or tap **I've clocked in** to stop it. **Open portal** opens your portal link too.
5. A **safety stop** ends the break after *Stop tracking after* (default 2 h) if you never come back.

**GPS zone** (Settings → Detect that I'm back by) works the same way with a circle around the office (search or tap the map to place it). Use it only if you take breaks well away from the office: indoors, GPS is often off by 100 m or more, so a zone can't tell your desk from the tea shop next door.

## Tips

- **Samsung:** Settings → Apps → Clock-Back → Battery → **Unrestricted**, and make sure it isn't under *Sleeping apps*. (Xiaomi/Vivo/Oppo: also allow **Autostart**.) See [dontkillmyapp.com](https://dontkillmyapp.com) for your model.
- **Keep Location on** during work hours. It's what lets Android show the app the Wi-Fi name.
- **Phone slow to rejoin Wi-Fi?** The reminder just starts a little later. If the office Wi-Fi reaches your break spot, the app can't tell you left: use a spot out of range, or GPS mode.
- The alarm tone plays at your **alarm volume**.
- **Office hours** (optional) turn the break button off outside work hours and end a break at closing time.

## Privacy

Everything stays on the phone. The app's only network traffic:

| When | Where | What is sent |
|---|---|---|
| Viewing the office map (GPS mode) | [OpenFreeMap](https://openfreemap.org) tiles | Standard map-tile requests |
| Searching a place | [Photon](https://photon.komoot.io) (komoot, OpenStreetMap data) | The search text and the rough map centre |
| Search finds no exact match | Android's built-in geocoder (Google, via the phone) | The search text |

No location history is stored or sent anywhere. The Wi-Fi name is compared on the phone and never leaves it.

## Development

Expo SDK 58 (React Native 0.88, New Architecture), TypeScript, Expo Router. Needs a **development build**: Expo Go can't run background location, MapLibre or the small native module in [`modules/ringer-mode`](modules/ringer-mode) (ringer mode, alarm vibration, flashlight).

Requirements: Node 22+, Android Studio (SDK + JDK), a device or emulator.

On **Windows**, React Native's C++ build creates paths longer than 260 characters. One-time setup:

1. Enable long paths (admin PowerShell, then reopen terminals):
   `New-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force`
2. Install Android SDK **CMake 4.1.2** (its ninja handles long paths). The build is pinned to it.
3. In each new shell, run `. .\scripts\android-env.ps1` to set `JAVA_HOME`/`ANDROID_HOME` and check the above.

```sh
npm install
npm run android      # prebuild + build + install the dev build
npm start            # Metro for the dev build
npm test             # unit tests (src/core coverage ≥ 95%)
npm run typecheck
npm run lint
python scripts/make-icons.py   # regenerate icons (Pillow)
```

### Layout

| Path | What |
|---|---|
| `src/core/` | Pure logic, fully unit-tested: break state machine, Wi-Fi/GPS zone rules, office hours, reconcile, settings validation, wording |
| `src/background/` | The single writer of break state (`dispatcher`), side effects, the 30-second task |
| `src/services/` | Android-facing helpers: permissions, notifications, Wi-Fi, place search, alarm |
| `src/app/` | Screens (Home, Settings, Office map, Setup) |
| `modules/ringer-mode/` | Local Expo module (Kotlin) |
| `docs/adr/` | Why things are the way they are: [13 decision records](docs/adr) |

### Testing on a phone

- **Ring in 5 seconds** (Settings) plays the real alert.
- End to end with your home Wi-Fi as "office": start a break, lock the phone, Wi-Fi off for ~1½ min, Wi-Fi on, don't open the app. Set *Remind me after* to 1 minute to make it quick.

### Release

The release APK is arm64-only, R8-minified and resource-shrunk ([ADR 0011](docs/adr/0011-release-build.md)). It's signed with a key kept **outside the repo**:

1. Once: create `%USERPROFILE%\.clockback\clockback-release.keystore` with `keytool` and a `keystore.properties` next to it (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`). Or point `CLOCKBACK_KEYSTORE_PROPERTIES` at another file. **Back both up**: without the key, installed copies can't be updated.
2. Build:
   ```powershell
   . .\scripts\android-env.ps1
   npx expo prebuild -p android
   cd android; .\gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a
   ```
   Output: `android/app/build/outputs/apk/release/app-release.apk`. Without the key the build stops with an error instead of signing with the debug key.

## Credits

Maps © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, tiles by [OpenFreeMap](https://openfreemap.org), rendered with [MapLibre](https://maplibre.org). Place search by [Photon](https://photon.komoot.io). Alarm tone and icons are generated by this repo's own scripts.

## License

[MIT](LICENSE)
