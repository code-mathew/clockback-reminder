# Clock-Back Reminder

An Android app that reminds you to clock back in on your office portal after a break.

Tap **I'm on a break**. When you walk out of the office zone and back in, Clock-Back waits a few minutes, then buzzes: **"Did you clock back in?"** with **Done** and **Open portal** buttons.

- Location is tracked **only during a break**: from the tap until you're back in the zone (or a safety stop).
- No backend, no accounts, no analytics. Everything is stored on the phone.
- Free and open source (MIT). Maps by [OpenFreeMap](https://openfreemap.org) using © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

> 🚧 Under construction. This README is completed in the Polish phase. See [the build plan](docs/) and the [ADRs](docs/adr/) for the design decisions.

## Development

Requirements: Node 22+, Android Studio (SDK + JDK), an emulator or device. Expo Go is **not** supported (background location and MapLibre need a development build).

On **Windows**, React Native's C++ build creates paths longer than 260 characters. One-time setup:

1. Enable long paths (admin PowerShell, then reopen terminals):
   `New-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force`
2. Install Android SDK **CMake 4.1.2** (its ninja handles long paths). The build is pinned to it.
3. In each new shell, run `. .\scripts\android-env.ps1` to set `JAVA_HOME`/`ANDROID_HOME` and check the above.

```sh
npm install
npm run android      # prebuild + build + install the dev build
npm start            # start Metro for the dev build
npm test             # unit tests
npm run typecheck
```

## License

[MIT](LICENSE)
