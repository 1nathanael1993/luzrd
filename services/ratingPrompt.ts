import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter, Linking } from 'react-native';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.nathan.luzrd';

const STORAGE_KEYS = {
  HAS_RATED: '@luzrd_has_rated_app_v1',
  LAST_DISMISSED: '@luzrd_rating_dismissed_at_v1',
  SUCCESSFUL_REPORTS: '@luzrd_successful_reports_count_v1',
};

export const EVENT_SHOW_RATING_PROMPT = 'show_google_play_rating_prompt';

/** Cooldown de 3 días tras descartar antes de volver a preguntar */
const DISMISS_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;

export async function checkShouldShowRating(): Promise<boolean> {
  try {
    const hasRated = await AsyncStorage.getItem(STORAGE_KEYS.HAS_RATED);
    if (hasRated === 'true') return false;

    const lastDismissedStr = await AsyncStorage.getItem(STORAGE_KEYS.LAST_DISMISSED);
    if (lastDismissedStr) {
      const lastDismissedAt = Number(lastDismissedStr);
      if (Number.isFinite(lastDismissedAt) && Date.now() - lastDismissedAt < DISMISS_COOLDOWN_MS) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Llama a esto tras un reporte exitoso. Incrementa el contador y,
 * si califica, emite el evento para mostrar la tarjeta/modal de Google Play.
 */
export async function recordReportAndCheckRating(): Promise<void> {
  try {
    const countStr = (await AsyncStorage.getItem(STORAGE_KEYS.SUCCESSFUL_REPORTS)) || '0';
    const newCount = Number(countStr) + 1;
    await AsyncStorage.setItem(STORAGE_KEYS.SUCCESSFUL_REPORTS, String(newCount));

    const shouldShow = await checkShouldShowRating();
    if (shouldShow) {
      // Pequeño retardo para que la alerta de "¡Gracias!" o la celebración termine
      setTimeout(() => {
        DeviceEventEmitter.emit(EVENT_SHOW_RATING_PROMPT);
      }, 1200);
    }
  } catch (err) {
    console.warn('[ratingPrompt] recordReportAndCheckRating catch:', err);
  }
}

export async function markAppRated(): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.HAS_RATED, 'true');
    await Linking.openURL(PLAY_STORE_URL);
  } catch (err) {
    console.warn('[ratingPrompt] markAppRated catch:', err);
    try {
      await Linking.openURL(PLAY_STORE_URL);
    } catch {}
  }
}

export async function dismissRatingPrompt(): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.LAST_DISMISSED, String(Date.now()));
  } catch (err) {
    console.warn('[ratingPrompt] dismissRatingPrompt catch:', err);
  }
}
