import { supabase } from '@/lib/supabase';

export interface ZoneStatus {
  unstable: boolean;
  stability: 'estable' | 'inestable' | 'vaiven';
  message: string | null;
  sin_luz_count_24h: number;
}

/**
 * Estado de la zona (Falso Retorno + estabilidad en 24h).
 */
export async function getZoneStatus(
  lat: number,
  lng: number,
  radiusM = 300
): Promise<ZoneStatus | null> {
  const { data, error } = await (supabase.rpc as any)('get_zone_status', {
    p_lat: lat,
    p_lng: lng,
    p_radius_m: radiusM,
  });
  if (error) return null;
  const raw = data as {
    unstable: boolean;
    stability: string;
    message: string | null;
    sin_luz_count_24h: number;
  } | null;
  if (!raw) return null;
  return {
    unstable: raw.unstable,
    stability: raw.stability as ZoneStatus['stability'],
    message: raw.message,
    sin_luz_count_24h: raw.sin_luz_count_24h ?? 0,
  };
}

/**
 * Actualiza la última ubicación conocida del perfil (para notificaciones por zona).
 */
export async function updateProfileLocation(
  userId: string,
  lat: number,
  lng: number
): Promise<void> {
  await (supabase.rpc as any)('upsert_profile_location', {
    p_user_id: userId,
    p_lat: lat,
    p_lng: lng,
  });
}
