import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Última ubicación conocida compartida entre pestañas y persistida.
 * En web el GPS del navegador a veces suelta un punto basura al volver a la pestaña;
 * no reemplazamos un lock bueno por un salto lejano de baja precisión.
 */

const LAST_KNOWN_STORAGE_KEY = '@luzrd_last_known_gps';
const FRESH_MS = 10 * 60 * 1000;
const JITTER_M = 80;
const REJECT_JUMP_M = 2500;
const REJECT_IF_ACCURACY_WORSE_THAN_M = 200;

export type StoredCoords = {
  lat: number;
  lng: number;
  accuracyM?: number | null;
  updatedAt?: number;
};

let lastKnown: StoredCoords | null = null;

AsyncStorage.getItem(LAST_KNOWN_STORAGE_KEY)
  .then((data) => {
    if (data) {
      try {
        const parsed = JSON.parse(data) as StoredCoords;
        if (Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng)) {
          lastKnown = parsed;
        }
      } catch {}
    }
  })
  .catch(() => {});

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function getLastKnownCoords(): StoredCoords | null {
  return lastKnown;
}

export function isLastKnownFresh(maxAgeMs = FRESH_MS): boolean {
  if (!lastKnown?.updatedAt) return false;
  return Date.now() - lastKnown.updatedAt < maxAgeMs;
}

/** ¿Conviene pintar este fix, o es ruido / IP / caché del navegador? */
export function shouldAcceptGpsFix(
  current: StoredCoords | null,
  next: { lat: number; lng: number; accuracyM?: number | null },
): boolean {
  if (!Number.isFinite(next.lat) || !Number.isFinite(next.lng)) return false;
  if (!current) return true;
  const dist = distanceMeters(current, next);
  if (dist < JITTER_M) return false;
  const acc = next.accuracyM ?? 9999;
  if (dist > REJECT_JUMP_M && acc > REJECT_IF_ACCURACY_WORSE_THAN_M) {
    return false;
  }
  return true;
}

export function setLastKnownCoords(
  lat: number,
  lng: number,
  accuracyM?: number | null,
): void {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
  lastKnown = {
    lat,
    lng,
    accuracyM: accuracyM ?? lastKnown?.accuracyM ?? null,
    updatedAt: Date.now(),
  };
  AsyncStorage.setItem(LAST_KNOWN_STORAGE_KEY, JSON.stringify(lastKnown)).catch(() => {});
}
