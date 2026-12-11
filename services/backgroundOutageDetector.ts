import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import * as Battery from 'expo-battery';
import * as Network from 'expo-network';
import * as Notifications from 'expo-notifications';
import * as BackgroundFetch from 'expo-background-fetch';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { resolveRestorePlaceLabel } from '@/lib/placeLabel';
import NetInfo from '@react-native-community/netinfo';
import {
  getPendingSinEpisode,
  markPassiveRestoreNudgeSent,
  wasPassiveRestoreNudgeSent,
} from '@/services/pendingSinEpisode';
import { fetchDeviceHexVoteState } from '@/services/deviceVoteState';

const BACKGROUND_TASK_NAME = 'LuzRD_PASSIVE_DETECTION';
const STORAGE_MEMORY = 'luzrd_detector_memory_v1';
const STORAGE_LAST_STATE = 'luzrd_last_state';

/** Si WiFi y carga caen juntos (o en esta ventana), es corte de verdad. */
const CORRELATE_WINDOW_MS = 90 * 1000;
/** Esperar el segundo sensor antes de avisar por un solo cambio. */
const SETTLE_MS = 8 * 1000;
/** No spamear el aviso de posible corte. */
const OUTAGE_COOLDOWN_MS = 30 * 60 * 1000;
/** WiFi muy reciente = saliste de un local, no un apagón. */
const MIN_WIFI_STABLE_MS = 3 * 60 * 1000;

export const NOTIFICATION_CATEGORY_ID = 'OUTAGE_CHECK';
export const NUDGE_CATEGORY_ID = 'NUDGE_CHECK';
export const NEIGHBOR_CATEGORY_ID = 'NEIGHBOR_CHECK';
export const RESTORE_PASSIVE_CATEGORY_ID = 'RESTORE_PASSIVE_CHECK';
export const RESTORE_CHAIN_CATEGORY_ID = 'RESTORE_CHAIN_CHECK';
export const NOTIFICATION_CHANNEL_ID = 'outage-alerts';

export const ACTION_YES = 'YES_OUTAGE';
export const ACTION_NO = 'NO_OUTAGE';
export const ACTION_NUDGE_YES = 'YES_NUDGE_BACK';
export const ACTION_NUDGE_NO = 'NO_NUDGE_STILL_OUT';
export const ACTION_NEIGHBOR_YES = 'YES_NEIGHBOR';
export const ACTION_NEIGHBOR_NO = 'NO_NEIGHBOR';
export const ACTION_RESTORE_PASSIVE_YES = 'YES_RESTORE_PASSIVE';
export const ACTION_RESTORE_PASSIVE_NO = 'NO_RESTORE_PASSIVE';
export const ACTION_RESTORE_CHAIN_YES = 'YES_RESTORE_CHAIN';
export const ACTION_RESTORE_CHAIN_NO = 'NO_RESTORE_CHAIN';

interface DeviceState {
  isCharging: boolean;
  isWifi: boolean;
  isCellular: boolean;
  timestamp: number;
  wifiSince: number | null;
  chargingSince: number | null;
}

interface DetectorMemory {
  last: DeviceState;
  wifiLostAt: number | null;
  chargerLostAt: number | null;
  lastOutagePromptAt: number;
  lastRestorePromptAt: number;
}

let correlateTimer: ReturnType<typeof setTimeout> | null = null;
let evaluating = false;
let rerunQueued = false;

export async function setupNotificationChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: 'Alertas de Apagones',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#e11d48',
    });
  }
}

export async function setupNotificationCategories() {
  await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORY_ID, [
    {
      identifier: ACTION_YES,
      buttonTitle: '¡Sí, se fue!',
      options: { opensAppToForeground: true },
    },
    {
      identifier: ACTION_NO,
      buttonTitle: 'No, todo bien',
      options: { opensAppToForeground: false },
    },
  ]);

  await Notifications.setNotificationCategoryAsync(NUDGE_CATEGORY_ID, [
    {
      identifier: ACTION_NUDGE_YES,
      buttonTitle: '✅ Sí, ya volvió',
      options: { opensAppToForeground: true },
    },
    {
      identifier: ACTION_NUDGE_NO,
      buttonTitle: '❌ Sigue sin luz',
      options: { opensAppToForeground: true },
    },
  ]);

  await Notifications.setNotificationCategoryAsync(NEIGHBOR_CATEGORY_ID, [
    {
      identifier: ACTION_NEIGHBOR_YES,
      buttonTitle: '✅ Sí, se fue',
      options: { opensAppToForeground: false },
    },
    {
      identifier: ACTION_NEIGHBOR_NO,
      buttonTitle: '❌ No, tengo luz',
      options: { opensAppToForeground: false },
    },
  ]);

  await Notifications.setNotificationCategoryAsync(RESTORE_PASSIVE_CATEGORY_ID, [
    {
      identifier: ACTION_RESTORE_PASSIVE_YES,
      buttonTitle: '✅ Sí, llegó la luz',
      options: { opensAppToForeground: false },
    },
    {
      identifier: ACTION_RESTORE_PASSIVE_NO,
      buttonTitle: '❌ No, sigo sin luz',
      options: { opensAppToForeground: false },
    },
  ]);

  await Notifications.setNotificationCategoryAsync(RESTORE_CHAIN_CATEGORY_ID, [
    {
      identifier: ACTION_RESTORE_CHAIN_YES,
      buttonTitle: '✅ Sí, ya volvió',
      options: { opensAppToForeground: false },
    },
    {
      identifier: ACTION_RESTORE_CHAIN_NO,
      buttonTitle: '❌ Sigo sin luz',
      options: { opensAppToForeground: false },
    },
  ]);
}

async function readSensors(): Promise<Omit<DeviceState, 'wifiSince' | 'chargingSince'>> {
  const [battery, network] = await Promise.all([
    Battery.getBatteryStateAsync(),
    Network.getNetworkStateAsync(),
  ]);
  const isCharging =
    battery === Battery.BatteryState.CHARGING ||
    battery === Battery.BatteryState.FULL;
  const isWifi = network.type === Network.NetworkStateType.WIFI;
  const isCellular = network.type === Network.NetworkStateType.CELLULAR;
  return { isCharging, isWifi, isCellular, timestamp: Date.now() };
}

async function loadMemory(): Promise<DetectorMemory | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_MEMORY);
    if (raw) {
      const parsed = JSON.parse(raw) as DetectorMemory;
      if (parsed?.last) return parsed;
    }
    const legacy = await AsyncStorage.getItem(STORAGE_LAST_STATE);
    if (!legacy) return null;
    const last = JSON.parse(legacy) as DeviceState;
    return {
      last: {
        isCharging: !!last.isCharging,
        isWifi: !!last.isWifi,
        isCellular: !!last.isCellular,
        timestamp: last.timestamp || Date.now(),
        wifiSince: last.wifiSince ?? (last.isWifi ? last.timestamp : null),
        chargingSince:
          last.chargingSince ?? (last.isCharging ? last.timestamp : null),
      },
      wifiLostAt: null,
      chargerLostAt: null,
      lastOutagePromptAt: 0,
      lastRestorePromptAt: 0,
    };
  } catch {
    return null;
  }
}

async function saveMemory(mem: DetectorMemory): Promise<void> {
  await AsyncStorage.setItem(STORAGE_MEMORY, JSON.stringify(mem));
  await AsyncStorage.setItem(STORAGE_LAST_STATE, JSON.stringify(mem.last));
}

function mergeState(
  prev: DeviceState | null,
  snap: Omit<DeviceState, 'wifiSince' | 'chargingSince'>,
): DeviceState {
  return {
    ...snap,
    wifiSince: snap.isWifi
      ? prev?.isWifi
        ? prev.wifiSince ?? snap.timestamp
        : snap.timestamp
      : null,
    chargingSince: snap.isCharging
      ? prev?.isCharging
        ? prev.chargingSince ?? snap.timestamp
        : snap.timestamp
      : null,
  };
}

async function notifyPossibleOutage(
  reason: 'dual' | 'wifi',
): Promise<void> {
  try {
    const { isOAuthGated } = await import('@/services/oauthGate');
    if (isOAuthGated()) {
      console.log('[Detector] OAuth en curso — no preguntar apagón.');
      return;
    }
  } catch {
    // ignore
  }

  const pending = await getPendingSinEpisode();
  if (pending) {
    console.log('[Detector] ya hay SIN pendiente. No preguntar de nuevo.');
    return;
  }

  const title =
    reason === 'dual'
      ? '🔌 ¿Se fue la luz?'
      : '🔌 Posible corte detectado';
  const body =
    reason === 'dual'
      ? 'Se apagó el cargador y se cayó el WiFi al mismo tiempo. ¿Se fue la luz?'
      : 'Tu WiFi pasó a datos. ¿Se fue la luz? Toca para reportarlo.';

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      categoryIdentifier: NOTIFICATION_CATEGORY_ID,
      data: {
        type: 'LOCAL_OUTAGE_HINT',
        reason,
      },
      color: '#e11d48',
      android: {
        channelId: NOTIFICATION_CHANNEL_ID,
      },
    } as any,
    trigger: null,
  });
}

async function maybeNotifyPowerRestored(
  lastState: DeviceState,
  isCharging: boolean,
  isWifi: boolean,
) {
  const wifiRestored = !lastState.isWifi && isWifi;
  const chargingStarted = !lastState.isCharging && isCharging;
  console.log(
    `[Restore] check: prev(wifi=${lastState.isWifi},chg=${lastState.isCharging}) now(wifi=${isWifi},chg=${isCharging}) -> wifiRestored=${wifiRestored} chargingStarted=${chargingStarted}`,
  );
  if (!wifiRestored && !chargingStarted) return;

  const pending = await getPendingSinEpisode();
  if (!pending) {
    console.log('[Restore] sin episodio SIN pendiente. Abortando.');
    return;
  }

  const voteState = await fetchDeviceHexVoteState(pending.h3_index);
  console.log(
    `[Restore] hex=${pending.h3_index} open_sin_luz=${voteState?.open_sin_luz}`,
  );
  if (!voteState?.open_sin_luz) return;

  if (await wasPassiveRestoreNudgeSent(pending.h3_index)) {
    console.log('[Restore] ya se envió nudge para este hex. Abortando.');
    return;
  }

  console.log('[Restore] Disparando notificación pasiva!');
  await markPassiveRestoreNudgeSent(pending.h3_index);

  const signal = wifiRestored ? 'WiFi' : 'carga';
  const placeLabel = await resolveRestorePlaceLabel(pending.lat, pending.lng);
  const where = placeLabel ? ` en ${placeLabel}` : '';
  const notifTitle =
    signal === 'WiFi'
      ? '📶 Detectamos conexión Wi-Fi'
      : '🔌 Detectamos cargador conectado';
  const notifBody =
    signal === 'WiFi'
      ? `Detectamos que volvió el Wi-Fi${where}. ¿Ya llegó la luz?`
      : `Detectamos que tu equipo empezó a cargar${where}. ¿Ya llegó la luz?`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: notifTitle,
      body: notifBody,
      categoryIdentifier: RESTORE_PASSIVE_CATEGORY_ID,
      data: {
        type: 'RESTORE_PASSIVE_REQUEST',
        title: notifTitle,
        body: notifBody,
        h3_index: pending.h3_index,
        lat: String(pending.lat),
        lng: String(pending.lng),
        place_label: placeLabel ?? '',
      },
      color: '#10b981',
      android: {
        channelId: NOTIFICATION_CHANNEL_ID,
      },
    } as any,
    trigger: null,
  });
}

function inWindow(at: number | null, now: number): boolean {
  return at != null && now - at < CORRELATE_WINDOW_MS;
}

function scheduleCorrelateFlush() {
  if (correlateTimer) clearTimeout(correlateTimer);
  correlateTimer = setTimeout(() => {
    correlateTimer = null;
    evaluateDeviceSignals({ flushPending: true }).catch(() => {});
  }, SETTLE_MS);
}

/**
 * Única entrada: compara sensores vs último estado.
 * Cubre app abierta, al volver al frente, y background fetch.
 */
export async function evaluateDeviceSignals(options?: {
  flushPending?: boolean;
}): Promise<void> {
  if (evaluating) {
    rerunQueued = true;
    return;
  }
  evaluating = true;
  try {
    do {
      rerunQueued = false;
    const snap = await readSensors();
    const mem = (await loadMemory()) ?? {
      last: mergeState(null, snap),
      wifiLostAt: null,
      chargerLostAt: null,
      lastOutagePromptAt: 0,
      lastRestorePromptAt: 0,
    };

    const last = mem.last;
    const now = mergeState(last, snap);
    const t = now.timestamp;

    const wifiDropped = last.isWifi && !now.isWifi;
    const chargerDropped = last.isCharging && !now.isCharging;
    const wifiRestored = !last.isWifi && now.isWifi;
    const chargingStarted = !last.isCharging && now.isCharging;

    if (wifiDropped) mem.wifiLostAt = t;
    if (chargerDropped) mem.chargerLostAt = t;
    if (now.isWifi) mem.wifiLostAt = null;
    if (now.isCharging) mem.chargerLostAt = null;

    const dualNow =
      inWindow(mem.wifiLostAt, t) &&
      inWindow(mem.chargerLostAt, t) &&
      !now.isWifi &&
      !now.isCharging;

    const cooldownOk = t - (mem.lastOutagePromptAt || 0) > OUTAGE_COOLDOWN_MS;
    let promptedOutage = false;

    if (dualNow && cooldownOk) {
      console.log('[Detector] señal FUERTE: WiFi + cargador cayeron juntos');
      await notifyPossibleOutage('dual');
      mem.lastOutagePromptAt = t;
      mem.wifiLostAt = null;
      mem.chargerLostAt = null;
      promptedOutage = true;
      if (correlateTimer) {
        clearTimeout(correlateTimer);
        correlateTimer = null;
      }
    } else if (!options?.flushPending && (wifiDropped || chargerDropped)) {
      // Un sensor llegó primero: espera al otro (apagón real los tira casi a la vez).
      console.log(
        `[Detector] cambio parcial wifiDrop=${wifiDropped} chgDrop=${chargerDropped}; esperando ${SETTLE_MS}ms`,
      );
      scheduleCorrelateFlush();
    } else if (options?.flushPending && cooldownOk) {
      const wifiRecent = inWindow(mem.wifiLostAt, t) && !now.isWifi;
      const chgRecent = inWindow(mem.chargerLostAt, t) && !now.isCharging;
      if (wifiRecent && chgRecent) {
        console.log('[Detector] correlación tardía: dual');
        await notifyPossibleOutage('dual');
        mem.lastOutagePromptAt = t;
        promptedOutage = true;
      } else if (wifiRecent && last.isCharging) {
        // Se cayó el router pero el teléfono seguía (o acaba de dejar de) cargar.
        console.log('[Detector] WiFi cayó mientras cargaba');
        await notifyPossibleOutage('wifi');
        mem.lastOutagePromptAt = t;
        promptedOutage = true;
      } else if (
        wifiRecent &&
        last.wifiSince != null &&
        t - last.wifiSince >= MIN_WIFI_STABLE_MS &&
        (now.isCellular || !now.isWifi)
      ) {
        // WiFi estable → datos/sin red. No es “salí de un colmado a los 20s”.
        console.log('[Detector] WiFi estable cayó a datos/none');
        await notifyPossibleOutage('wifi');
        mem.lastOutagePromptAt = t;
        promptedOutage = true;
      } else if (chgRecent && now.isWifi) {
        console.log('[Detector] desenchufó con WiFi vivo → no es apagón');
      }
      mem.wifiLostAt = null;
      mem.chargerLostAt = null;
    }

    if (!promptedOutage && (wifiRestored || chargingStarted)) {
      await maybeNotifyPowerRestored(last, now.isCharging, now.isWifi);
    }

      mem.last = now;
      await saveMemory(mem);
    } while (rerunQueued);
  } catch (err) {
    console.error('[Detector] evaluateDeviceSignals:', err);
  } finally {
    evaluating = false;
  }
}

async function checkOutageCondition() {
  await evaluateDeviceSignals();
}

let foregroundWatchSubs: Array<{ remove: () => void }> = [];

/**
 * Escucha CUALQUIER cambio de batería o red (no solo “volvió la luz”).
 * Con la app en memoria es instantáneo; con la app muerta entra el catch-up
 * al reabrir + background fetch.
 */
export function startForegroundRestoreWatch() {
  stopForegroundRestoreWatch();
  try {
    const batterySub = Battery.addBatteryStateListener(() => {
      console.log('[Detector] evento batería');
      evaluateDeviceSignals().catch(() => {});
    });

    const networkSub = Network.addNetworkStateListener(() => {
      console.log('[Detector] evento red (expo)');
      evaluateDeviceSignals().catch(() => {});
    });

    const netInfoUnsub = NetInfo.addEventListener(() => {
      console.log('[Detector] evento red (netinfo)');
      evaluateDeviceSignals().catch(() => {});
    });

    foregroundWatchSubs = [
      batterySub,
      networkSub,
      { remove: () => netInfoUnsub() },
    ];
  } catch (err) {
    console.error('Error starting foreground restore watch:', err);
  }
}

export function stopForegroundRestoreWatch() {
  foregroundWatchSubs.forEach((s) => {
    try {
      s.remove();
    } catch {}
  });
  foregroundWatchSubs = [];
  if (correlateTimer) {
    clearTimeout(correlateTimer);
    correlateTimer = null;
  }
}

/** Llamar al abrir la app (más fiable que solo background fetch). */
export async function checkRestoreSignalsNow() {
  await evaluateDeviceSignals();
}

/**
 * Tras OAuth / Custom Tabs: alinea la memoria del detector con los sensores
 * actuales SIN disparar avisos (el browser suele “parpadear” WiFi).
 */
export async function resyncDetectorSensorsQuiet(): Promise<void> {
  try {
    const snap = await readSensors();
    const mem = (await loadMemory()) ?? {
      last: mergeState(null, snap),
      wifiLostAt: null,
      chargerLostAt: null,
      lastOutagePromptAt: 0,
      lastRestorePromptAt: 0,
    };
    mem.last = mergeState(mem.last, snap);
    mem.wifiLostAt = null;
    mem.chargerLostAt = null;
    await saveMemory(mem);
  } catch (err) {
    console.warn('[Detector] resyncDetectorSensorsQuiet:', err);
  }
}

TaskManager.defineTask(BACKGROUND_TASK_NAME, async () => {
  await checkOutageCondition();
  return BackgroundFetch.BackgroundFetchResult.NewData;
});

export async function startBackgroundOutageDetection() {
  try {
    const { status: notifyStatus } = await Notifications.requestPermissionsAsync();
    if (notifyStatus !== 'granted') return false;
    await setupNotificationCategories();

    await BackgroundFetch.registerTaskAsync(BACKGROUND_TASK_NAME, {
      minimumInterval: 15 * 60,
      stopOnTerminate: false,
      startOnBoot: true,
    });

    return true;
  } catch (err) {
    console.error('Failed to start background detection:', err);
    return false;
  }
}

export async function seedBackgroundDetectorState() {
  try {
    const existing = await loadMemory();
    if (existing) return;
    const snap = await readSensors();
    const last = mergeState(null, snap);
    await saveMemory({
      last,
      wifiLostAt: null,
      chargerLostAt: null,
      lastOutagePromptAt: 0,
      lastRestorePromptAt: 0,
    });
  } catch (err) {
    console.error('Error in seedBackgroundDetectorState:', err);
  }
}
