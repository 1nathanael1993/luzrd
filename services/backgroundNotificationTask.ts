import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import {
  claimNotificationResponse,
  handleNotificationAction,
  presentHeadlessNotification,
} from '@/services/notificationActions';

export const BACKGROUND_NOTIFICATION_TASK = 'LUZRD_BACKGROUND_NOTIFICATION';

/**
 * Task que corre cuando llega un push (foreground/background/terminado) y también
 * cuando el usuario toca un botón de acción con la app en background/terminada.
 *
 * - Push data-only recibido -> presentamos la notificación localmente para que
 *   Android muestre los botones de la categoría (no aparecen en push remotos con
 *   la app cerrada).
 * - Respuesta a un botón con la app cerrada -> procesamos el voto directamente.
 */
TaskManager.defineTask(BACKGROUND_NOTIFICATION_TASK, async ({ data, error }: any) => {
  if (error) {
    console.error('[BGNotif] task error:', error);
    return;
  }
  if (!data) return;

  try {
    const isResponse = 'actionIdentifier' in data;

    if (isResponse) {
      const actionId = data.actionIdentifier;
      if (actionId === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        // Tap en el cuerpo: la app se abrirá y el listener se encarga.
        return;
      }
      const content = data.notification?.request?.content;
      const notifData = content?.data ?? {};
      const notifId = data.notification?.request?.identifier;

      const claimed = await claimNotificationResponse(notifId, actionId);
      if (!claimed) return;

      await handleNotificationAction(actionId, notifData);
      await Notifications.dismissAllNotificationsAsync();
      return;
    }

    // Notificación recibida (data-only): reconstruir payload y presentar local.
    let notifData: any = {};
    const dataString = data?.data?.dataString;
    if (typeof dataString === 'string') {
      try {
        notifData = JSON.parse(dataString);
      } catch {
        notifData = data.data ?? {};
      }
    } else if (data?.data) {
      notifData = data.data;
    }

    await presentHeadlessNotification(notifData);

    // Mantener el widget «Mi zona» al día aunque la app esté cerrada
    try {
      const type = notifData?.type;
      if (
        type === 'OUTAGE_ALERT' ||
        type === 'NEIGHBOR_VERIFICATION_REQUEST' ||
        type === 'VERIFICATION_REQUEST'
      ) {
        const { applyOutagePushHintToWidget } = await import(
          '@/services/miZonaWidget'
        );
        await applyOutagePushHintToWidget(notifData);
      }
    } catch {}
  } catch (e) {
    console.error('[BGNotif] handler exception:', e);
  }
});

export function registerBackgroundNotificationTask() {
  return Notifications.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK).catch(
    (err) => {
      console.error('[BGNotif] register failed:', err);
    },
  );
}
