import { getH3CellCenter, normalizeH3Index } from '@/lib/h3-grid';
import { getPendingSinEpisode } from '@/services/pendingSinEpisode';

export function parseNotifNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function parseNotifString(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
}

export type ScopedVoteLocation = {
  latitude: number;
  longitude: number;
  h3_index?: string;
};

/**
 * Dónde debe aterrizar un voto disparado por notificación.
 * Nunca uses el GPS actual como fallback: eso pinta un hex en el sitio
 * donde estás ahora, no en el apagón que preguntaba el aviso.
 */
export async function resolveScopedVoteLocation(
  data: Record<string, unknown> | null | undefined,
  options?: { allowPendingEpisodeFallback?: boolean },
): Promise<ScopedVoteLocation | null> {
  const lat = parseNotifNumber(data?.lat);
  const lng = parseNotifNumber(data?.lng);
  const rawH3 = parseNotifString(data?.h3_index);

  if (lat != null && lng != null) {
    return {
      latitude: lat,
      longitude: lng,
      ...(rawH3 ? { h3_index: normalizeH3Index(rawH3) } : {}),
    };
  }

  if (rawH3) {
    try {
      const center = getH3CellCenter(normalizeH3Index(rawH3));
      return {
        latitude: center.latitude,
        longitude: center.longitude,
        h3_index: normalizeH3Index(rawH3),
      };
    } catch {
      /* fall through */
    }
  }

  if (options?.allowPendingEpisodeFallback) {
    const pending = await getPendingSinEpisode();
    if (pending) {
      return {
        latitude: pending.lat,
        longitude: pending.lng,
        h3_index: pending.h3_index,
      };
    }
  }

  return null;
}
