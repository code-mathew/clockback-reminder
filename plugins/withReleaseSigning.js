// Signs release builds with the key kept OUTSIDE the repo (ADR 0011).
//
// Reads ~/.clockback/keystore.properties (or the file named by the
// CLOCKBACK_KEYSTORE_PROPERTIES environment variable) with storeFile,
// storePassword, keyAlias and keyPassword. A release build fails if it's
// missing, instead of silently falling back to the debug key.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// @generated withReleaseSigning';

const GRADLE = `
${MARKER}
def clockbackSigningFile = new File(
  System.getenv('CLOCKBACK_KEYSTORE_PROPERTIES') ?: (System.getProperty('user.home') + '/.clockback/keystore.properties'))
if (clockbackSigningFile.exists()) {
  def p = new Properties()
  clockbackSigningFile.withInputStream { p.load(it) }
  android.signingConfigs.create('release') {
    storeFile file(p.getProperty('storeFile'))
    storePassword p.getProperty('storePassword')
    keyAlias p.getProperty('keyAlias')
    keyPassword p.getProperty('keyPassword')
  }
  android.buildTypes.release.signingConfig android.signingConfigs.release
} else {
  gradle.taskGraph.whenReady { graph ->
    if (graph.allTasks.any { it.name.toLowerCase().contains('release') }) {
      throw new GradleException("Release signing key not found: \${clockbackSigningFile}. See README (Release).")
    }
  }
}
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) cfg.modResults.contents += GRADLE;
    return cfg;
  });
};
