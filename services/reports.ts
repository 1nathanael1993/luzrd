import * as Location from 'expo-location';
import * as Network from 'expo-network';
import { supabase } from '@/lib/supabase';
import type { OutageReportType, OutageStatus } from '@/types/database';
import { getHardwareId } from '@/lib/hardwareIdentity';
import { getLastKnownCoords } from '@/lib/lastKnownLocation';
import { enqueueReport } from './offlineQueue';
import { checkAndRewardReferralOnReport } from './community';
import {
  ensureAppSession,
  getCachedSessionUserId,
} from './sessionReady';
import { notifyRecentMissionAward } from './missionAwards';

export type ReportOutageError =
  | 'no_user'
  | 'no_profile'
  | 'no_permission'
  | 'no_location'
  | 'rate_limited'
  | 'low_accuracy'
  | 'one_sin_luz_per_zone'
  | 'server';

export interface ReportOutageParams {
  reportType: OutageReportType;
  status: OutageStatus;
  /** false = reporte remoto (no estoy en el lugar del apagón). Por defecto true. */
  gpsVerified?: boolean;
  /** Coordenadas cuando es reporte remoto (pin en mapa). Si se pasa, no se usa GPS del dispositivo. */
  locationOverride?: { latitude: number; longitude: number; accuracy?: number | null };
  /** Timestamp original del reporte (para sincronización offline). */
  timestamp?: number;
  /**
   * true = no re-encolar si no hay red (usado por syncOfflineReports
   * para no duplicar items al caer la conexión a mitad de sync).
   */
  skipOfflineEnqueue?: boolean;
}

export interface ReportOutageResult {
  ok: boolean;
  error?: ReportOutageError;
  /** true cuando el backend sumó el reporte a un evento existente (Efecto Colmena). */
  confirmed?: boolean;
  /** REMOTE aceptado pero aún PENDING (no completa ACTIVE solo). */
  remotePending?: boolean;
  /** true cuando el reporte se guardó localmente por falta de internet. */
  offline?: boolean;
  /** true cuando quedó en cola (red, sesión o timeout) — no implica “sin internet”. */
  queued?: boolean;
  /** true cuando el servidor rechazó un duplicado (mismo dispositivo/hex). */
  duplicate?: boolean;
  /** Código del servidor: open_episode | max_sin_12h | one_sin_luz_per_zone */
  duplicateReason?: string;
  /** Mensaje crudo del servidor cuando error === 'server' (para diagnóstico). */
  serverMessage?: string;
  /** Segundos que debemos esperar antes de volver a intentar (por rate limit). */
  cooldownSec?: number;
  /** Estado del hex tras el reporte (ACTIVE / RESTORED / STABLE / …). */
  gridStatus?: string | null;
  /** true si este dispositivo cerró solo el episodio (1 SIN + 1 CON). */
  soloClose?: boolean;
  /** Premio de misión si era la primera confirmación del día. */
  missionAward?: import('./missionAwards').MissionAward | null;
}

const GPS_TIMEOUT_MS = 5_000;
/** Caché GPS usable en online. */
const ONLINE_CACHE_MS = 2 * 60 * 1000;
/** Sin red, aceptar última posición más vieja (apagón real). */
const OFFLINE_CACHE_MS = 24 * 60 * 60 * 1000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`[timeout] ${label} > ${ms}ms`));
    }, ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/**
 * Offline estricto: el OS dice que no hay enlace o que internet no es alcanzable.
 * `isInternetReachable === null` NO es offline (común al reinstalar / arrancar).
 */
export function isClearlyOffline(network: {
  isConnected?: boolean | null;
  isInternetReachable?: boolean | null;
}): boolean {
  if (network.isConnected === false) return true;
  if (network.isInternetReachable === false) return true;
  return false;
}

/** Alias estable: la UI y los reportes usan la misma regla estricta. */
export function isNetworkOffline(network: {
  isConnected?: boolean | null;
  isInternetReachable?: boolean | null;
}): boolean {
  return isClearlyOffline(network);
}


/**
 * Obtiene ubicación con timeouts. Sin red, `getCurrentPositionAsync` en muchos
 * OEM (Xiaomi/etc.) se cuelga indefinidamente — por eso nunca se espera sin tope.
 */
export async function getCurrentPosition(options?: {
  preferOfflineCache?: boolean;
}): Promise<{
  latitude: number;
  longitude: number;
  accuracy?: number | null;
} | null> {
  const preferOffline = options?.preferOfflineCache === true;
  const maxCacheAge = preferOffline ? OFFLINE_CACHE_MS : ONLINE_CACHE_MS;

  try {
    const { status } = await withTimeout(
      Location.getForegroundPermissionsAsync(),
      2_000,
      'location_permission',
    );
    if (status !== 'granted') {
      const req = await withTimeout(
        Location.requestForegroundPermissionsAsync(),
        8_000,
        'location_permission_request',
      );
      if (req.status !== 'granted') {
        return coordsFromAppMemory();
      }
    }
  } catch {
    return coordsFromAppMemory();
  }

  try {
    const lastKnown = await withTimeout(
      Location.getLastKnownPositionAsync(),
      2_000,
      'last_known_position',
    );
    if (lastKnown && Date.now() - lastKnown.timestamp < maxCacheAge) {
      return {
        latitude: lastKnown.coords.latitude,
        longitude: lastKnown.coords.longitude,
        accuracy: lastKnown.coords.accuracy ?? null,
      };
    }
  } catch {
    // seguir
  }

  // Sin red: no pedir GPS en vivo (cuelga el hilo).
  if (preferOffline) {
    return coordsFromAppMemory();
  }

  try {
    const location = await withTimeout(
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }),
      GPS_TIMEOUT_MS,
      'current_position',
    );
    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracy: location.coords.accuracy ?? null,
    };
  } catch {
    return coordsFromAppMemory();
  }
}

function coordsFromAppMemory(): {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
} | null {
  const mem = getLastKnownCoords();
  if (!mem) return null;
  return { latitude: mem.lat, longitude: mem.lng, accuracy: null };
}

/**
 * Sesión local (sin round-trip al servidor). Usar offline / UI.
 */
export async function getLocalSessionUserId(): Promise<string | null> {
  return getCachedSessionUserId();
}

/**
 * Inserta un reporte de apagón.
 * Con red (o incierta): espera sesión y envía. Solo encola al instante si el OS
 * confirma que no hay internet.
 */
export async function reportOutage(params: ReportOutageParams): Promise<ReportOutageResult> {
  const deviceHash = await getHardwareId();

  let network: Awaited<ReturnType<typeof Network.getNetworkStateAsync>>;
  try {
    network = await withTimeout(
      Network.getNetworkStateAsync(),
      2_000,
      'network_state',
    );
  } catch {
    // Timeout del sensor de red ≠ sin internet (típico al reinstalar).
    network = { isConnected: true, isInternetReachable: null } as any;
  }
  const clearlyOffline = isClearlyOffline(network);

  let coords: { latitude: number; longitude: number; accuracy?: number | null };

  if (params.locationOverride) {
    coords = params.locationOverride;
  } else {
    let pos: { latitude: number; longitude: number; accuracy?: number | null } | null =
      null;
    try {
      pos = await getCurrentPosition({ preferOfflineCache: clearlyOffline });
    } catch {
      pos = null;
    }
    if (!pos) return { ok: false, error: 'no_location' };
    coords = pos;
  }

  // Solo encolar de inmediato si el OS confirma que no hay red.
  if (clearlyOffline) {
    if (params.skipOfflineEnqueue) {
      return { ok: false, offline: true };
    }
    await enqueueReport({
      lat: coords.latitude,
      lng: coords.longitude,
      status: params.status,
      reportType: params.reportType,
      accuracy: coords.accuracy,
    });
    return { ok: true, offline: true, queued: true, confirmed: false };
  }

  const user = await ensureAppSession();
  if (!user) {
    if (!params.skipOfflineEnqueue) {
      await enqueueReport({
        lat: coords.latitude,
        lng: coords.longitude,
        status: params.status,
        reportType: params.reportType,
        accuracy: coords.accuracy,
      });
      return { ok: true, offline: false, queued: true, confirmed: false };
    }
    return { ok: false, error: 'no_user' };
  }

  let data: any;
  let error: any;
  try {
    const invoked = await withTimeout(
      supabase.functions.invoke('process-outage', {
        body: {
          lat: coords.latitude,
          lng: coords.longitude,
          status: params.status,
          report_type: params.reportType,
          device_hash: deviceHash,
          accuracy: coords.accuracy,
          client_timestamp: params.timestamp || Date.now(),
          user_id: user.id,
        },
      }),
      8_000,
      'process-outage',
    );
    data = invoked.data;
    error = invoked.error;
  } catch (err) {
    // Red “parecía” online pero falló/timeout → encolar en vez de spinner eterno
    if (!params.skipOfflineEnqueue) {
      await enqueueReport({
        lat: coords.latitude,
        lng: coords.longitude,
        status: params.status,
        reportType: params.reportType,
        accuracy: coords.accuracy,
      });
      return { ok: true, offline: false, queued: true, confirmed: false };
    }
    return {
      ok: false,
      error: 'server',
      serverMessage: err instanceof Error ? err.message : 'invoke timeout',
    };
  }

  if (error) {
    if (__DEV__) console.warn('reportOutage Edge error:', error.message);
    if (!params.skipOfflineEnqueue) {
      await enqueueReport({
        lat: coords.latitude,
        lng: coords.longitude,
        status: params.status,
        reportType: params.reportType,
        accuracy: coords.accuracy,
      });
      return { ok: true, offline: false, queued: true, confirmed: false };
    }
    return { ok: false, error: 'server', serverMessage: error.message ?? undefined };
  }

  if (data && data.ok) {
    if (
      params.reportType !== 'REMOTE' &&
      params.reportType !== 'AUTOMATIC_PREDICTION'
    ) {
      void checkAndRewardReferralOnReport(user.id);
    }
    let missionAward = null;
    if (!data.duplicate && data.reason !== 'one_sin_luz_per_zone') {
      missionAward = await notifyRecentMissionAward();
    }

    if (data.duplicate || data.reason === 'one_sin_luz_per_zone') {
      return {
        ok: true,
        duplicate: true,
        confirmed: data.confirmed ?? false,
        duplicateReason: data.reason ?? 'one_sin_luz_per_zone',
      };
    }
    if (data.shadow) {
      console.log('[DEBUG] Report accepted (S)');
    }
    return {
      ok: true,
      confirmed: data.confirmed ?? false,
      duplicate: false,
      remotePending: data.remote_pending === true,
      gridStatus:
        typeof data.status === "string" ? data.status : null,
      soloClose: data.solo_close === true,
      missionAward,
    };
  }

  if (data && data.reason === 'rate_limited') {
    return { ok: false, error: 'rate_limited', cooldownSec: data.cooldown_sec };
  }

  return { ok: false, error: 'server' };
}

const FLICKER_WINDOW_MINUTES = 15;
const FLICKER_ALERT_THRESHOLD = 3;

/**
 * Cuenta reportes SIN_LUZ del usuario en los últimos N minutos (para alerta "Arbolitos").
 */
export async function countRecentSinLuzReports(userId: string): Promise<number> {
  const since = new Date(Date.now() - FLICKER_WINDOW_MINUTES * 60 * 1000).toISOString();
  try {
    const query = supabase
      .from('outage_reports')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'SIN_LUZ')
      .gte('created_at', since);
    const { count, error } = (await withTimeout(
      query as any,
      4_000,
      'flicker_count',
    )) as { count: number | null; error: any };
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

/**
 * True si el usuario tiene 3+ reportes SIN_LUZ en la ventana → mostrar "Protege tus equipos".
 */
export async function shouldShowFlickerAlert(userId: string): Promise<boolean> {
  const count = await countRecentSinLuzReports(userId);
  return count >= FLICKER_ALERT_THRESHOLD;
}
