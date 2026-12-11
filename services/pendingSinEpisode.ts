import AsyncStorage from '@react-native-async-storage/async-storage';

const PENDING_EPISODE_KEY = 'luzrd_pending_sin_episode';
const RESTORE_NUDGE_SENT_PREFIX = 'luzrd_restore_nudge_sent_';

export interface PendingSinEpisode {
  h3_index: string;
  lat: number;
  lng: number;
  created_at: number;
  /**
   * Voto a distancia sobre una zona guardada. Un episodio remoto NO es el
   * apagón del usuario: no debe encender la tarjeta de su ubicación. Se guarda
   * igual para que al llegar a esa zona el botón salga como «Volvió».
   */
  remote?: boolean;
}

export async function setPendingSinEpisode(episode: PendingSinEpisode): Promise<void> {
  await AsyncStorage.setItem(PENDING_EPISODE_KEY, JSON.stringify(episode));
}

/** Mientras el reporte va en cola / red lenta, no borrar el voto local. */
export const PENDING_SIN_SYNC_GRACE_MS = 15 * 60 * 1000;

export function isPendingSinAwaitingSync(
  episode: PendingSinEpisode | null | undefined,
): boolean {
  if (!episode || !Number.isFinite(episode.created_at)) return false;
  return Date.now() - episode.created_at < PENDING_SIN_SYNC_GRACE_MS;
}

export async function getPendingSinEpisode(): Promise<PendingSinEpisode | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_EPISODE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingSinEpisode;
    if (Date.now() - parsed.created_at > 12 * 60 * 60 * 1000) {
      await clearPendingSinEpisode();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearPendingSinEpisode(): Promise<void> {
  await AsyncStorage.removeItem(PENDING_EPISODE_KEY);
}

export async function markPassiveRestoreNudgeSent(h3Index: string): Promise<void> {
  await AsyncStorage.setItem(
    `${RESTORE_NUDGE_SENT_PREFIX}${h3Index.toLowerCase()}`,
    String(Date.now()),
  );
}

export async function wasPassiveRestoreNudgeSent(h3Index: string): Promise<boolean> {
  const raw = await AsyncStorage.getItem(
    `${RESTORE_NUDGE_SENT_PREFIX}${h3Index.toLowerCase()}`,
  );
  if (!raw) return false;
  const at = Number(raw);
  if (!Number.isFinite(at) || Date.now() - at > 12 * 60 * 60 * 1000) {
    await AsyncStorage.removeItem(`${RESTORE_NUDGE_SENT_PREFIX}${h3Index.toLowerCase()}`);
    return false;
  }
  return true;
}

export async function clearPassiveRestoreNudgeSent(h3Index: string): Promise<void> {
  await AsyncStorage.removeItem(`${RESTORE_NUDGE_SENT_PREFIX}${h3Index.toLowerCase()}`);
}
