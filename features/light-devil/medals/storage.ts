import AsyncStorage from '@react-native-async-storage/async-storage';
import { LIGHT_DEVIL_STORAGE, TOTAL_LEVELS } from '../constants';
import { LIGHT_DEVIL_MEDALS, type MedalId } from './catalog';

export type MedalUnlocks = Partial<Record<MedalId, string>>;

export async function loadMedals(): Promise<MedalUnlocks> {
  try {
    const raw = await AsyncStorage.getItem(LIGHT_DEVIL_STORAGE.medals);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as MedalUnlocks;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function unlockMedals(ids: MedalId[]): Promise<MedalId[]> {
  if (ids.length === 0) return [];
  const current = await loadMedals();
  const now = new Date().toISOString();
  const fresh: MedalId[] = [];
  for (const id of ids) {
    if (!current[id] && LIGHT_DEVIL_MEDALS.some((m) => m.id === id)) {
      current[id] = now;
      fresh.push(id);
    }
  }
  if (fresh.length > 0) {
    await AsyncStorage.setItem(LIGHT_DEVIL_STORAGE.medals, JSON.stringify(current));
  }
  return fresh;
}

export async function resetMedals(): Promise<void> {
  await AsyncStorage.removeItem(LIGHT_DEVIL_STORAGE.medals);
}

export function medalsForLevelClear(opts: {
  levelId: number;
  usedSwitch: boolean;
  diedToFakeExit: boolean;
  deaths: number;
  bestCompleted: number;
}): MedalId[] {
  const out: MedalId[] = [];
  if (opts.levelId >= 1) out.push('primer-paso');
  if (opts.levelId >= 2) out.push('chispas');
  if (opts.levelId >= 3) out.push('puerta-timida');
  if (opts.levelId >= 4) out.push('apagon-los-mina');
  if (opts.levelId === 5 && !opts.usedSwitch) out.push('no-toque-interruptor');
  if (opts.levelId >= 6) out.push('breaker-sensible');
  if (opts.levelId === 7 && !opts.diedToFakeExit) out.push('no-salida-falsa');
  if (opts.levelId >= 8) out.push('inversor-loco');
  if (opts.levelId >= 16) out.push('super-bateria');
  if (opts.levelId >= 25) {
    out.push('cazador-fusibles');
    out.push('mitad-camino');
  }
  if (opts.levelId >= 31) out.push('maestro-vaiven');
  if (opts.levelId >= 36) out.push('contra-viento');
  if (opts.bestCompleted >= TOTAL_LEVELS || opts.levelId >= TOTAL_LEVELS) out.push('volvio-la-luz');
  if (opts.deaths === 0) out.push('intactas');
  return out;
}
