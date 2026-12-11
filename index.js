/**
 * Entry point: registra el task handler del widget Android
 * antes de montar Expo Router.
 */
const { Platform } = require('react-native');

let isExpoGo = false;
try {
  const Constants = require('expo-constants').default || require('expo-constants');
  isExpoGo =
    Constants?.appOwnership === 'expo' ||
    Constants?.executionEnvironment === 'storeClient';
} catch {}

if (Platform.OS === 'android' && !isExpoGo) {
  try {
    const {
      registerWidgetTaskHandler,
    } = require('react-native-android-widget');
    const {
      widgetTaskHandler,
    } = require('./widgets/android/widget-task-handler');
    registerWidgetTaskHandler(widgetTaskHandler);
  } catch (e) {
    console.warn('[LuzRD] Widget handler no registrado:', e);
  }
}

require('expo-router/entry');
