import * as Location from 'expo-location';
import { supabase } from '@/lib/supabase';
import { isSameH3Cell, latLngToUserHex, normalizeH3Index } from '@/lib/h3-grid';
import { recordLocalVote, type LocalVoteStatus } from '@/services/localVoteState';
import { fetchDeviceHexVoteState } from '@/services/deviceVoteState';
import {
  clearPassiveRestoreNudgeSent,
  clearPendingSinEpisode,
  getPendingSinEpisode,
} from '@/services/pendingSinEpisode';

type ScopedNotifData = {
  h3_index?: string | null;
  lat?: number | string | null;
  lng?: number | string | null;
};

async function resolveCurrentHex(): Promise<string | null> {
  try {
    const loc =
      (await Location.getLastKnownPositionAsync()) ||
      (await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }));
    if (!loc) return null;
    return latLngToUserHex(loc.coords.latitude, loc.coords.longitude);
  } catch {
    return null;
  }
}

function resolveTargetHex(data: ScopedNotifData): string | null {
  if (data?.h3_index) {
    try {
      return normalizeH3Index(String(data.h3_index));
    } catch {
      /* fall through */
    }
  }
  const lat = data?.lat != null ? Number(data.lat) : NaN;
  const lng = data?.lng != null ? Number(data.lng) : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  try {
    return latLngToUserHex(lat, lng);
  } catch {
    return null;
  }
}

/**
 * Tras votar desde una notificación atada a un hex/coords:
 * - Si el aviso es de TU ubicación actual → actualiza el voto local (botón).
 * - Si es de OTRO sitio (casa de mamá vs tu casa) → NO pisa el botón;
 *   reafirma SIN_LUZ si aún tienes episodio abierto donde estás.
 */
export async function syncLocalVoteAfterScopedReport(
  status: LocalVoteStatus,
  data: ScopedNotifData,
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.id) return;

  const targetH3 = resolveTargetHex(data);
  const currentH3 = await resolveCurrentHex();
  const aboutCurrent =
    !targetH3 || !currentH3 || isSameH3Cell(targetH3, currentH3);

  if (aboutCurrent) {
    await recordLocalVote(user.id, status);
    if (status === 'CON_LUZ') {
      await clearPendingSinEpisode();
    }
  } else {
    const pending = await getPendingSinEpisode();
    if (
      status === 'CON_LUZ' &&
      pending &&
      targetH3 &&
      isSameH3Cell(pending.h3_index, targetH3)
    ) {
      await clearPendingSinEpisode();
    }

    if (currentH3) {
      const state = await fetchDeviceHexVoteState(currentH3);
      if (state?.open_sin_luz) {
        await recordLocalVote(user.id, 'SIN_LUZ');
      }
    }
  }

  if (status === 'CON_LUZ' && data?.h3_index) {
    await clearPassiveRestoreNudgeSent(String(data.h3_index));
  }
}
