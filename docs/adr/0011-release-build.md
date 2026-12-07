# 11. Local, arm64-only, minified release APK

**Status:** Accepted (implemented in Phase 9)

**Decision:**
- Build the release locally with Gradle (`assembleRelease`), configured through `expo-build-properties`: R8 minify (`enableMinifyInReleaseBuilds`), resource shrinking (`enableShrinkResourcesInReleaseBuilds`), `buildArchs: ["arm64-v8a"]`.
- Sign with a key stored **outside the repo** (`~/.clockback/clockback-release.keystore` + `keystore.properties`, or `CLOCKBACK_KEYSTORE_PROPERTIES`). `plugins/withReleaseSigning.js` adds the signing config to the generated `app/build.gradle`, so `prebuild` stays reproducible. A release build fails if the key is missing (the template would otherwise sign with the debug key).
- Distribute via GitHub Releases.
- The emulator smoke test was replaced by testing on the user's real phone (Samsung Galaxy M34, Android 14, arm64).

**Consequences:** Smallest APK. It won't install on 32-bit-only phones (very rare today). The release key must be backed up; losing it means users can only install a newer version after uninstalling (which clears their settings). A debug build and the release can't be installed side by side (same package, different signatures).
