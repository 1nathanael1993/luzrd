import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';

export const LOCAL_VOTE_TTL_MS = 12 * 60 * 60 * 1000;

/** La UI escucha esto para actualizar botones sin reiniciar la app. */
export const LOCAL_VOTE_UPDATED_EVENT = 'local_vote_updated';

export type LocalVoteStatus = 'SIN_LUZ' | 'CON_LUZ';

export interface LocalVote {
  status: LocalVoteStatus;
  created_at: number;
}

export function voteStorageKey(userId: string): string {
  return `luzrd_last_vote_${userId}`;
}

export async function readLocalVote(userId: string): Promise<LocalVote | null> {
  try {
    const raw = await AsyncStorage.getItem(voteStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalVote;
    if (Date.now() - parsed.created_at >= LOCAL_VOTE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function writeLocalVote(
  userId: string,
  status: LocalVoteStatus,
  createdAt = Date.now(),
): Promise<void> {
  await AsyncStorage.setItem(
    voteStorageKey(userId),
    JSON.stringify({ status, created_at: createdAt }),
  );
}

/** Persiste voto y notifica a SeFueButton / pantalla principal. */
export async function recordLocalVote(
  userId: string,
  status: LocalVoteStatus,
  createdAt = Date.now(),
): Promise<void> {
  await writeLocalVote(userId, status, createdAt);
  DeviceEventEmitter.emit(LOCAL_VOTE_UPDATED_EVENT, {
    status,
    created_at: createdAt,
  } satisfies LocalVote);
}

export async function clearLocalVote(userId: string): Promise<void> {
  await AsyncStorage.removeItem(voteStorageKey(userId));
}
