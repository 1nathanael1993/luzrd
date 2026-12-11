import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';
import { supabase } from '@/lib/supabase';
import { resolveScopedVoteLocation } from '@/lib/notificationTarget';
import { reportOutage } from '@/services/reports';
import { syncLocalVoteAfterScopedReport } from '@/services/notificationLocalVote';
import {
  ACTION_NEIGHBOR_NO,
  ACTION_NEIGHBOR_YES,
  ACTION_NUDGE_NO,
  ACTION_NUDGE_YES,
  ACTION_RESTORE_CHAIN_NO,
  ACTION_RESTORE_CHAIN_YES,
  ACTION_RESTORE_PASSIVE_NO,
  ACTION_RESTORE_PASSIVE_YES,
  NOTIFICATION_CHANNEL_ID,
} from '@/services/backgroundOutageDetector';

/**
 * Tipos de notificación que se envían como "data-only" (Headless Background
 * Notification) para que Android muestre los botones de acción incluso con la
 * app en segundo plano o cerrada. El background task las presenta localmente.
 * (Actualmente vacío porque usamos notificaciones estándar para garantizar la entrega).
 */
const HEADLESS_TYPES = new Set<string>([
  // 'NEIGHBOR_VERIFICATION_REQUEST',
  // 'RESTORE_CHAIN_REQUEST',
]);

const CLAIM_PREFIX = 'luzrd_notif_claim_';
/** Race foreground vs background task (botones nativos). */
const CLAIM_TTL_MS = 60 * 1000;
/**
 * Tap en el cuerpo (abre modal CustomAlert). TTL largo para que un Reload
 * de Metro / reopen no vuelva a mostrar el mismo diálogo.
 */
const CLAIM_MODAL_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Evita procesar dos veces la misma respuesta cuando, con la app en segundo
 * plano, se disparan a la vez el listener de foreground y el background task.
 * Devuelve true si este llamador "gana" el derecho a procesar.
 */
export async function claimNotificationResponse(
  notificationId: string | null | undefined,
  actionId: string,
  ttlMs: number = CLAIM_TTL_MS,
): Promise<boolean> {
  try {
    const key = `${CLAIM_PREFIX}${notificationId ?? 'unknown'}_${actionId}`;
    const existing = await AsyncStorage.getItem(key);
    if (existing) {
      const at = Number(existing);
      if (Number.isFinite(at) && Date.now() - at < ttlMs) {
        return false;
      }
    }
    await AsyncStorage.setItem(key, String(Date.now()));
    return true;
  } catch {
    return true;
  }
}

export { CLAIM_MODAL_TTL_MS };

/**
 * Voto atado al hex/coords del aviso. Si no hay destino, NO usa el GPS actual
 * (eso pintaba un PENDING en el sector donde estás ahora).
 */
export async function submitScopedNotificationVote(
  status: 'SIN_LUZ' | 'CON_LUZ',
  data: any,
  options?: { allowPendingEpisodeFallback?: boolean },
): Promise<boolean> {
  const target = await resolveScopedVoteLocation(data ?? {}, {
    allowPendingEpisodeFallback: options?.allowPendingEpisodeFallback === true,
  });
  if (!target) {
    console.warn('[NotifAction] abort vote: no target hex/coords');
    return false;
  }

  const result = await reportOutage({
    reportType: 'MANUAL',
    status,
    gpsVerified: false,
    locationOverride: {
      latitude: target.latitude,
      longitude: target.longitude,
    },
  });
  if (result.ok) {
    await syncLocalVoteAfterScopedReport(status, {
      h3_index: target.h3_index,
      lat: target.latitude,
      lng: target.longitude,
    });
    DeviceEventEmitter.emit('refresh_hybrid_screen');
  }
  return result.ok === true;
}

/**
 * Procesa la respuesta del usuario a una notificación con botones.
 * Compartido entre el listener de foreground (_layout) y el background task
 * (app cerrada). Devuelve true si manejó la acción.
 */
export async function handleNotificationAction(
  actionId: string,
  data: any,
): Promise<boolean> {
  try {
    if (
      actionId === ACTION_RESTORE_PASSIVE_YES ||
      actionId === ACTION_RESTORE_PASSIVE_NO
    ) {
      if (actionId === ACTION_RESTORE_PASSIVE_YES) {
        await submitScopedNotificationVote('CON_LUZ', data, {
          allowPendingEpisodeFallback: true,
        });
      }
      return true;
    }

    if (
      actionId === ACTION_RESTORE_CHAIN_YES ||
      actionId === ACTION_RESTORE_CHAIN_NO
    ) {
      await submitScopedNotificationVote(
        actionId === ACTION_RESTORE_CHAIN_YES ? 'CON_LUZ' : 'SIN_LUZ',
        data,
        { allowPendingEpisodeFallback: true },
      );
      return true;
    }

    if (actionId === ACTION_NEIGHBOR_YES || actionId === ACTION_NEIGHBOR_NO) {
      // Defensa: monitores de zona nunca deben votar por esta vía
      if (data?.source === 'zone_monitor') {
        return true;
      }
      if (actionId === ACTION_NEIGHBOR_YES) {
        await submitScopedNotificationVote('SIN_LUZ', data);
      }
      const {
        data: { user },
      } = await supabase.auth.getUser();
      try {
        await (supabase.rpc as any)('process_neighbor_vote', {
          p_report_id: data?.report_id,
          p_voter_id: user?.id,
          p_vote_status: actionId,
        });
        DeviceEventEmitter.emit('refresh_hybrid_screen');
      } catch (err) {
        console.error('[NotifAction] neighbor rpc:', err);
      }
      return true;
    }

    if (actionId === ACTION_NUDGE_YES || actionId === ACTION_NUDGE_NO) {
      if (data?.source === 'zone_monitor') {
        return true;
      }
      await submitScopedNotificationVote(
        actionId === ACTION_NUDGE_YES ? 'CON_LUZ' : 'SIN_LUZ',
        data,
      );
      return true;
    }
  } catch (err) {
    console.error('[NotifAction] error:', err);
    return true;
  }

  return false;
}

/**
 * Presenta localmente una notificación data-only recibida por push, para que
 * Android muestre los botones de la categoría (que no aparecen en push remotos
 * cuando la app está en segundo plano o cerrada).
 */
export async function presentHeadlessNotification(data: any): Promise<boolean> {
  if (!data || !HEADLESS_TYPES.has(data.type)) return false;
  const title = data.title ?? 'LuzRD';
  const body = data.body ?? '';
  const categoryId = data.categoryId;

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      ...(categoryId && { categoryIdentifier: categoryId }),
      data,
      color: '#10b981',
      android: {
        channelId: NOTIFICATION_CHANNEL_ID,
      },
    },
    trigger: null,
  });
  return true;
}
