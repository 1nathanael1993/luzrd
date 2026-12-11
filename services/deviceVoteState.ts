import { getHardwareId } from '@/lib/hardwareIdentity';
import { supabase } from '@/lib/supabase';

export interface DeviceHexVoteState {
  open_sin_luz: boolean;
  last_status: 'SIN_LUZ' | 'CON_LUZ' | null;
  last_at: string | null;
}

const DEFAULT_TIMEOUT_MS = 8000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * null = red/timeout/error (estado DESCONOCIDO).
 * Objeto = respuesta real del servidor (open_sin_luz true|false).
 * Nunca interpretar null como "no hay SIN abierto".
 */
export async function fetchDeviceHexVoteState(
  h3Index: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<DeviceHexVoteState | null> {
  if (!h3Index) return null;

  try {
    const deviceHash = await getHardwareId();
    const rpcPromise = (supabase.rpc as any)('get_device_hex_vote_state', {
      p_device_hash: deviceHash,
      p_h3_index: h3Index,
    });
    const { data, error } = await Promise.race([
      rpcPromise,
      new Promise<{ data: null; error: Error }>((resolve) =>
        setTimeout(
          () => resolve({ data: null, error: new Error('vote_state_timeout') }),
          timeoutMs,
        ),
      ),
    ]);

    if (error || !data) return null;

    const row = data as {
      open_sin_luz?: boolean;
      last_status?: string | null;
      last_at?: string | null;
    };

    return {
      open_sin_luz: row.open_sin_luz === true,
      last_status:
        row.last_status === 'SIN_LUZ' || row.last_status === 'CON_LUZ'
          ? row.last_status
          : null,
      last_at: row.last_at ?? null,
    };
  } catch {
    return null;
  }
}

/** Reintentos para redes débiles (H+/WiFi flojo). */
export async function fetchDeviceHexVoteStateWithRetry(
  h3Index: string,
  attempts = 3,
): Promise<DeviceHexVoteState | null> {
  for (let i = 0; i < attempts; i++) {
    const state = await fetchDeviceHexVoteState(h3Index);
    if (state) return state;
    if (i < attempts - 1) await sleep(700 * (i + 1));
  }
  return null;
}
