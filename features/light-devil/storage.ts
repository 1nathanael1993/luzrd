import AsyncStorage from '@react-native-async-storage/async-storage';
import { LIGHT_DEVIL_STORAGE, TOTAL_LEVELS } from './constants';
import { resetMedals } from './medals/storage';

const MAX_LEVEL = TOTAL_LEVELS;

export interface LightDevilProgress {
  unlockedLevel: number;
  bestCompleted: number;
}

export async function loadLightDevilProgress(): Promise<LightDevilProgress> {
  try {
    const [unlockedRaw, bestRaw] = await Promise.all([
      AsyncStorage.getItem(LIGHT_DEVIL_STORAGE.unlockedLevel),
      AsyncStorage.getItem(LIGHT_DEVIL_STORAGE.bestCompleted),
    ]);
    const unlockedLevel = Math.min(
      MAX_LEVEL,
      Math.max(1, parseInt(unlockedRaw ?? '1', 10) || 1),
    );
    const bestCompleted = Math.min(
      MAX_LEVEL,
      Math.max(0, parseInt(bestRaw ?? '0', 10) || 0),
    );
    return { unlockedLevel, bestCompleted };
  } catch {
    return { unlockedLevel: 1, bestCompleted: 0 };
  }
}

export async function saveLevelCompleted(levelId: number): Promise<LightDevilProgress> {
  const current = await loadLightDevilProgress();
  const bestCompleted = Math.max(current.bestCompleted, levelId);
  const unlockedLevel = Math.min(MAX_LEVEL, Math.max(current.unlockedLevel, levelId + 1));
  await Promise.all([
    AsyncStorage.setItem(LIGHT_DEVIL_STORAGE.unlockedLevel, String(unlockedLevel)),
    AsyncStorage.setItem(LIGHT_DEVIL_STORAGE.bestCompleted, String(bestCompleted)),
  ]);
  return { unlockedLevel, bestCompleted };
}

export async function resetLightDevilProgress(): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(LIGHT_DEVIL_STORAGE.unlockedLevel, '1'),
    AsyncStorage.setItem(LIGHT_DEVIL_STORAGE.bestCompleted, '0'),
    resetMedals(),
  ]);
}
