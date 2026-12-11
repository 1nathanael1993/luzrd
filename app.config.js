/**
 * Expo config dinámica: lee app.json y añade el plugin de Sentry
 * SOLO si hay SENTRY_ORG + SENTRY_PROJECT (source maps en builds nativos).
 * Sin esas vars, el build es idéntico al de antes.
 */
const appJson = require('./app.json');

module.exports = () => {
  const expo = { ...appJson.expo };
  const plugins = [...(expo.plugins ?? [])].filter((p) => {
    const name = Array.isArray(p) ? p[0] : p;
    // Evitar duplicar si expo install ya lo metió en app.json
    return name !== '@sentry/react-native' && name !== '@sentry/react-native/expo';
  });

  const org = (process.env.SENTRY_ORG ?? '').trim();
  const project = (process.env.SENTRY_PROJECT ?? '').trim();

  if (org && project) {
    plugins.push([
      '@sentry/react-native/expo',
      {
        organization: org,
        project,
        url: (process.env.SENTRY_URL ?? 'https://sentry.io/').trim(),
      },
    ]);
  }

  // Widget Android «Mi zona» (requiere native rebuild / AAB)
  const hasWidgetPlugin = plugins.some((p) => {
    const name = Array.isArray(p) ? p[0] : p;
    return name === 'react-native-android-widget';
  });
  if (!hasWidgetPlugin) {
    plugins.push([
      'react-native-android-widget',
      {
        widgets: [
          {
            name: 'MiZona',
            label: 'LuzRD · Mi zona',
            description:
              'Semáforo de tu zona y botón ¡SE FUE! / ¡VOLVIÓ! sin abrir la app.',
            minWidth: '250dp',
            minHeight: '110dp',
            targetCellWidth: 4,
            targetCellHeight: 2,
            previewImage: './assets/icon.png',
            resizeMode: 'horizontal|vertical',
            updatePeriodMillis: 1800000,
          },
        ],
      },
    ]);
  }

  for (const required of ['expo-font', 'expo-web-browser']) {
    const has = plugins.some((p) => (Array.isArray(p) ? p[0] : p) === required);
    if (!has) plugins.push(required);
  }

  let hasAdmobPkg = false;
  try {
    require.resolve('react-native-google-mobile-ads/package.json');
    hasAdmobPkg = true;
  } catch {
    hasAdmobPkg = false;
  }
  const hasAdmob = plugins.some((p) => {
    const name = Array.isArray(p) ? p[0] : p;
    return name === 'react-native-google-mobile-ads';
  });
  if (hasAdmobPkg && !hasAdmob) {
    plugins.push([
      'react-native-google-mobile-ads',
      {
        androidAppId:
          process.env.ADMOB_ANDROID_APP_ID ||
          'ca-app-pub-3940256099942544~3347511713',
        iosAppId:
          process.env.ADMOB_IOS_APP_ID ||
          'ca-app-pub-3940256099942544~1458002511',
      },
    ]);
  }

  const lightDevilEnabled =
    (process.env.EXPO_PUBLIC_LIGHT_DEVIL_ENABLED ?? 'false')
      .trim()
      .replace(/^["']|["']$/g, '')
      .toLowerCase() === 'true';

  return {
    expo: {
      ...expo,
      plugins,
      extra: {
        ...(expo.extra ?? {}),
        lightDevilEnabled,
      },
    },
  };
};
