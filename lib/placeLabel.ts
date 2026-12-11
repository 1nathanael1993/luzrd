import * as Location from 'expo-location';
import { getCachedSavedZones, type SavedZone } from '@/hooks/useUserSavedZones';
import { supabase } from '@/lib/supabase';

const SAVED_ZONE_MATCH_M = 1500;

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function matchSavedZoneName(
  lat: number | null | undefined,
  lng: number | null | undefined,
  zones?: SavedZone[],
): string | null {
  if (lat == null || lng == null || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return null;
  }
  const list = zones ?? getCachedSavedZones();
  let best: { name: string; d: number } | null = null;
  for (const zone of list) {
    const name = zone.name?.trim();
    if (!name || !Number.isFinite(zone.lat) || !Number.isFinite(zone.lng)) continue;
    const d = haversineMeters(Number(lat), Number(lng), zone.lat, zone.lng);
    if (d > SAVED_ZONE_MATCH_M) continue;
    if (!best || d < best.d) best = { name, d };
  }
  return best?.name ?? null;
}

export function isGenericRestoreBody(body: string | null | undefined): boolean {
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text) return true;
  return (
    text.includes('esa zona') ||
    text.includes('Marcaste un apagón hace rato. ¿Ya tienes luz?') ||
    text.includes('¿Lo confirmas?')
  );
}

/**
 * Etiqueta corta de lugar para notificaciones / diálogos.
 * Best-effort: nunca lanza.
 */
export async function resolvePlaceLabel(
  lat: number | null | undefined,
  lng: number | null | undefined,
): Promise<string | null> {
  if (lat == null || lng == null || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return null;
  }
  try {
    const [address] = await Location.reverseGeocodeAsync({
      latitude: Number(lat),
      longitude: Number(lng),
    });
    if (!address) return null;

    const district =
      address.district?.trim() ||
      address.subregion?.trim() ||
      address.city?.trim() ||
      address.name?.trim() ||
      null;
    const street = address.street?.trim() || null;

    if (street && district) return `${street}, ${district}`;
    return district || street;
  } catch {
    return null;
  }
}

/** Zona guardada > sector oficial > reverse geocode. Nunca lanza. */
export async function resolveRestorePlaceLabel(
  lat: number | null | undefined,
  lng: number | null | undefined,
): Promise<string | null> {
  const saved = matchSavedZoneName(lat, lng);
  if (saved) return saved;

  if (lat == null || lng == null || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return null;
  }

  try {
    const { data } = await (supabase.rpc as any)('resolve_outage_place_label', {
      p_lat: Number(lat),
      p_lng: Number(lng),
    });
    if (
      data &&
      typeof data === 'object' &&
      data.ok === true &&
      typeof data.place === 'string' &&
      data.place.trim()
    ) {
      return data.place.trim();
    }
  } catch {
    // best-effort
  }

  return resolvePlaceLabel(lat, lng);
}

/** Arma el cuerpo del restore-nudge con contexto de lugar. */
export function buildRestoreNudgeBody(placeLabel: string | null | undefined): string {
  const place = placeLabel?.trim();
  if (place) {
    return `Marcaste un apagón hace rato en ${place}. ¿Ya tienes luz ahí?`;
  }
  return 'Marcaste un apagón hace rato en esa zona. ¿Ya tienes luz ahí?';
}

export function buildRestoreChainBody(placeLabel: string | null | undefined): string {
  const place = placeLabel?.trim();
  if (place) {
    return `Reportaron que volvió la luz en ${place}. ¿Lo confirmas ahí?`;
  }
  return 'Reportaron que volvió la luz en esa zona. ¿Lo confirmas ahí?';
}
