// Learn more https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const escape = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fromRoot = (dir) => new RegExp(`^${escape(path.resolve(__dirname, dir))}[\\\\/].*`);

// Keep Metro's file watcher away from generated native build output (hundreds of
// thousands of Gradle/CMake files) and local tooling folders. On a slow machine,
// crawling them makes watch mode time out. Only *top-level* native folders are
// excluded: some packages ship JS in nested folders named "android".
const ignored = [
  fromRoot('android'),
  fromRoot('ios'),
  fromRoot('.agents'),
  fromRoot('.claude'),
  fromRoot('coverage'),
  // Native build output of local modules (modules/<name>/android/build, .cxx)
  /[\\/]modules[\\/][^\\/]+[\\/]android[\\/](build|\.cxx)[\\/].*/,
  // <pkg>/android/build and <pkg>/android/.cxx inside node_modules (native build output only)
  /[\\/]node_modules[\\/](@[^\\/]+[\\/])?[^\\/]+[\\/]android[\\/](build|\.cxx)[\\/].*/,
];

const existing = config.resolver.blockList;
config.resolver.blockList = [...(Array.isArray(existing) ? existing : existing ? [existing] : []), ...ignored];

module.exports = config;
