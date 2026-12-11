const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const path = require('path');

/**
 * Metro con soporte Sentry (Debug IDs / source maps).
 * Optimizaciones para Windows: deshabilitar healthCheck y bloquear
 * exclusivamente las carpetas raíz no requeridas por el bundle,
 * sin afectar a `lib/supabase` ni a `@supabase/supabase-js`.
 */
const config = getSentryExpoConfig(__dirname);

config.watcher = {
  ...config.watcher,
  healthCheck: {
    enabled: false,
    filePrefix: '.metro-health-check',
  },
};

const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rootExclude = (folder) =>
  new RegExp(`^${escapeRegExp(path.resolve(__dirname, folder))}[/\\\\].*`);

const heavyDirs = [
  rootExclude('android'),
  rootExclude('ios'),
  rootExclude('.git'),
  rootExclude('supabase'), // Solo la carpeta backend de la raíz, no lib/supabase
  rootExclude('.cursor'),
  rootExclude('scripts'),
];

if (Array.isArray(config.resolver?.blockList)) {
  config.resolver.blockList.push(...heavyDirs);
} else if (config.resolver?.blockList) {
  config.resolver.blockList = [config.resolver.blockList, ...heavyDirs];
} else {
  config.resolver = config.resolver || {};
  config.resolver.blockList = heavyDirs;
}

module.exports = config;
