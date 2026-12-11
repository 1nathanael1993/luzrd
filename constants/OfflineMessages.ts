/** Copy para cola de reportes: nunca suena a fallo ni a “no hay internet” si no es cierto. */

export const OFFLINE_TOAST = 'Quedó en el teléfono. Se envía al tener red.';

export const QUEUED_TOAST = 'Tu reporte ya quedó. Lo estamos enviando.';

export const OFFLINE_ALERT_TITLE = 'Listo, quedó en el teléfono';

export const OFFLINE_ALERT_BODY =
  'Ahora no hay red. El reporte ya cuenta aquí y se envía solo cuando vuelva la señal.';

export const OFFLINE_BANNER =
  'Sin red ahora · Puedes reportar igual; queda en el teléfono';

export const QUEUE_SAVED_BADGE = 'Guardado';

export const QUEUE_SENDING_BADGE = 'Enviando…';

export function offlineQueueBadgeLabel(count: number): string {
  if (count <= 0) return '';
  return count === 1 ? QUEUE_SENDING_BADGE : QUEUE_SENDING_BADGE;
}

export function offlineSyncedToast(count: number): string {
  if (count <= 1) return 'Tu reporte ya está en el mapa.';
  return `Listo. Se enviaron ${count} reportes.`;
}
