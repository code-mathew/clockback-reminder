# 11. Local, arm64-only, minified release APK

**Status:** Accepted

**Decision:** Build the release locally with Gradle (`assembleRelease`): R8 minify and resource shrinking on, `reactNativeArchitectures=arm64-v8a`, signed with a keystore stored outside the repo. Distributed via GitHub Releases. A temporary x86_64 release is built only to smoke-test on the emulator.

**Consequences:** Smallest APK. It won't install on 32-bit-only phones (very rare today).
