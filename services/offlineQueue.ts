import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { DeviceEventEmitter, AppState } from 'react-native';
import { reportOutage } from './reports';
import { captureException } from '@/lib/sentry';
import { SESSION_READY_EVENT, startSessionAuthListener } from './sessionReady';

const OFFLINE_QUEUE_KEY = 'luzrd_offline_reports';
const QUEUE_MAX_AGE_MS = 12 * 60 * 60 * 1000;

/** Emitido tras sincronizar al menos un reporte con éxito. payload: { count: number } */
export const OFFLINE_QUEUE_SYNCED_EVENT = 'offline_queue_synced';
export const OFFLINE_QUEUE_READY_EVENT = 'offline_queue_ready';
export const OFFLINE_QUEUE_SYNC_SETTLED_EVENT = 'offline_queue_sync_settled';

let queuePrepared = false;
let syncSettled = false;
let syncInFlight = false;

export function isOfflineQueuePrepared(): boolean {
  return queuePrepared;
}

export function isOfflineQueueSyncSettled(): boolean {
  return syncSettled;
}

function markPrepared() {
  if (queuePrepared) return;
  queuePrepared = true;
  DeviceEventEmitter.emit(OFFLINE_QUEUE_READY_EVENT);
}

function markSyncSettled() {
  if (syncSettled) return;
  syncSettled = true;
  DeviceEventEmitter.emit(OFFLINE_QUEUE_SYNC_SETTLED_EVENT);
}

/** Vacía la cola offline (usar tras reset de pruebas o datos corruptos). */
export async function clearOfflineQueue(): Promise<void> {
  await AsyncStorage.removeItem(OFFLINE_QUEUE_KEY);
  DeviceEventEmitter.emit('offline_queue_changed');
}

export interface QueuedReport {
  id: string;
  lat: number;
  lng: number;
  status: 'SIN_LUZ' | 'CON_LUZ';
  reportType: string;
  timestamp: number;
  accuracy?: number | null;
}

async function readQueue(): Promise<QueuedReport[]> {
  try {
    const queueJson = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!queueJson) return [];
    const parsed = JSON.parse(queueJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeQueue(queue: QueuedReport[]): Promise<void> {
  if (queue.length === 0) {
    await AsyncStorage.removeItem(OFFLINE_QUEUE_KEY);
  } else {
    await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  }
  DeviceEventEmitter.emit('offline_queue_changed');
}

/** ¿Hay un SIN_LUZ aún sin enviar? (protege el voto local optimista). */
export async function hasPendingOfflineSinLuz(): Promise<boolean> {
  try {
    const queue = await readQueue();
    return queue.some((q) => q.status === 'SIN_LUZ');
  } catch {
    return false;
  }
}

/**
 * Para sincronizar: basta enlace activo.
 * No exigir isInternetReachable===true (en Android suele quedar null 1–2 min
 * y retrasa el envío aunque ya haya WiFi/datos).
 */
function canAttemptOfflineSync(state: {
  isConnected?: boolean | null;
  isInternetReachable?: boolean | null;
}): boolean {
  if (state.isConnected === false) return false;
  if (state.isInternetReachable === false) return false;
  return state.isConnected === true || state.isConnected == null;
}

/**
 * Quita items de un reinstall/backup más viejos que la ventana de episodio.
 */
export async function pruneStaleOfflineQueue(): Promise<void> {
  const queue = await readQueue();
  if (queue.length === 0) return;
  const now = Date.now();
  const fresh = queue.filter(
    (q) => typeof q.timestamp === 'number' && now - q.timestamp < QUEUE_MAX_AGE_MS,
  );
  if (fresh.length !== queue.length) {
    await writeQueue(fresh);
  }
}

export async function prepareOfflineQueue(): Promise<void> {
  await pruneStaleOfflineQueue();
  markPrepared();
}

/**
 * Agrega un reporte a la cola persistente para envío diferido.
 */
export async function enqueueReport(report: Omit<QueuedReport, 'id' | 'timestamp'>) {
  try {
    const queue = await readQueue();

    // Un solo SIN_LUZ en cola, da igual el tipo (MANUAL / REMOTE / automático).
    if (report.status === 'SIN_LUZ' && queue.some((q) => q.status === 'SIN_LUZ')) {
      return true;
    }

    const lastReport = queue[queue.length - 1];
    if (
      lastReport &&
      lastReport.reportType === report.reportType &&
      lastReport.status === report.status
    ) {
      return true;
    }

    queue.push({
      ...report,
      id: Math.random().toString(36).substring(7),
      timestamp: Date.now(),
    });
    await writeQueue(queue);
    return true;
  } catch (e) {
    console.error('[OfflineQueue] Error encolando:', e);
    return false;
  }
}

/**
 * Procesa todos los reportes pendientes de forma respetuosa (uno a uno).
 */
export async function syncOfflineReports() {
  if (syncInFlight) return;
  syncInFlight = true;

  try {
    const state = await NetInfo.fetch();
    if (!canAttemptOfflineSync(state)) {
      markSyncSettled();
      return;
    }

    const queue = await readQueue();
    if (queue.length === 0) {
      markSyncSettled();
      return;
    }

    const itemsToSync = Array.from(queue).sort((a, b) => a.timestamp - b.timestamp);
    let syncedCount = 0;
    let abortSync = false;

    for (const item of itemsToSync) {
      if (abortSync) break;

      let sending = true;
      while (sending) {
        const result = await reportOutage({
          status: item.status,
          reportType: item.reportType as any,
          timestamp: item.timestamp,
          skipOfflineEnqueue: true,
          locationOverride: {
            latitude: item.lat,
            longitude: item.lng,
            accuracy: item.accuracy,
          },
        });

        if (result.offline) {
          abortSync = true;
          sending = false;
          break;
        }

        if (result.error === 'no_user') {
          abortSync = true;
          sending = false;
          break;
        }

        if (result.ok) {
          const current = await readQueue();
          await writeQueue(current.filter((q) => q.id !== item.id));
          syncedCount += 1;
          DeviceEventEmitter.emit('refresh_hybrid_screen');
          sending = false;
        } else if (result.error === 'rate_limited') {
          const waitTimeSec = result.cooldownSec ? result.cooldownSec + 1 : 6;
          await new Promise((resolve) => setTimeout(resolve, waitTimeSec * 1000));
        } else {
          sending = false;
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    if (syncedCount > 0) {
      DeviceEventEmitter.emit(OFFLINE_QUEUE_SYNCED_EVENT, { count: syncedCount });
      setTimeout(() => {
        DeviceEventEmitter.emit('refresh_hybrid_screen');
      }, 800);
    }
  } catch (e) {
    console.error('[OfflineQueue] Error sincronizando:', e);
    captureException(e, { where: 'offlineQueue.syncOfflineReports' });
  } finally {
    markSyncSettled();
    syncInFlight = false;
  }
}

/**
 * Inicia el demonio de sincronización (Daemon).
 */
export function initOfflineSyncDaemon() {
  startSessionAuthListener();
  void prepareOfflineQueue().then(() => {
    syncOfflineReports();
  });

  const appStateSub = AppState.addEventListener('change', (nextAppState) => {
    if (nextAppState === 'active') {
      syncOfflineReports();
    }
  });

  const netInfoUnsubscribe = NetInfo.addEventListener((state) => {
    if (canAttemptOfflineSync(state)) {
      syncOfflineReports();
    }
  });

  const sessionSub = DeviceEventEmitter.addListener(SESSION_READY_EVENT, () => {
    syncOfflineReports();
  });

  return () => {
    appStateSub.remove();
    netInfoUnsubscribe();
    sessionSub.remove();
  };
}
