// Puts every module's C++ build folder (.cxx) under a short path on Windows.
//
// Why: React Native libraries compile C++ into
//   node_modules/<lib>/android/.cxx/<buildType>/<hash>/<abi>/CMakeFiles/<target>.dir/<absolute source path>.o
// which nests the whole source path inside the build path. Release builds use
// the "RelWithDebInfo" type (9 characters longer than "Debug"), which pushed
// react-native-reanimated past what ninja can mkdir, even with Windows long
// paths enabled. Moving .cxx to <drive>:/cx/<8-char id> saves ~60 characters.
// Non-Windows builds are unchanged.
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// @generated withShortCxxPath';

const GRADLE = `
${MARKER}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  def cxxRoot = new File(rootDir.toPath().getRoot().toFile(), 'cx')
  subprojects { sub ->
    ['com.android.library', 'com.android.application'].each { id ->
      // Runs as soon as the Android plugin is applied (or now, if it already is).
      sub.plugins.withId(id) {
        try {
          sub.android.externalNativeBuild.cmake.buildStagingDirectory =
            new File(cxxRoot, Integer.toHexString(sub.path.hashCode()))
        } catch (Exception e) {
          // Modules configured before the root script (Expo's own) keep their
          // default folder; their paths are short enough.
          logger.info("withShortCxxPath: kept default .cxx for \${sub.path}")
        }
      }
    }
  }
}
`;

module.exports = function withShortCxxPath(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) cfg.modResults.contents += GRADLE;
    return cfg;
  });
};
