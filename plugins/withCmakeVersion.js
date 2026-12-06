// Pins the CMake version used for the app module's native build (React Native
// codegen for autolinked libraries is compiled there).
//
// Why: on Windows those object paths exceed 260 characters. CMake 3.22.1 (the
// AGP default) bundles ninja 1.10, which can't handle long paths. CMake 4.1.2
// bundles ninja 1.12, which can, as long as Windows long paths are enabled.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// @generated withCmakeVersion';

module.exports = function withCmakeVersion(config, { version = '4.1.2' } = {}) {
  return withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) {
      cfg.modResults.contents += `\n${MARKER}\nandroid.externalNativeBuild.cmake.version = "${version}"\n`;
    }
    return cfg;
  });
};
