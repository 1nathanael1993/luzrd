/** Mensajes para compartir LuzRD en redes / WhatsApp (viral en RD). */

/** Enlace directo a la app en Google Play. */
export const APP_DOWNLOAD_LINK = 'https://play.google.com/store/apps/details?id=com.nathan.luzrd';

const DOWNLOAD_LINE = APP_DOWNLOAD_LINK
  ? `Bájala aquí: ${APP_DOWNLOAD_LINK}`
  : 'Viene pronto para iPhone y Android.';

export const SHARE_APP_MESSAGE =
  `LuzRD: consulta en tiempo real si hay luz o un apagón en tu zona.\n\n${DOWNLOAD_LINE}`;

export const SHARE_AFTER_REPORT_MESSAGE =
  `¡Acabo de reportar que se fue la luz en LuzRD! 🕯️ Reporta tú también para que las estadísticas no mientan.\n\n${DOWNLOAD_LINE}`;

export function shareMaintenanceMessage(input: {
  day: string;
  window: string;
  areas: string;
  circuit?: string | null;
  distributor: string;
}): string {
  const title = input.circuit
    ? `⚡ Mantenimiento programado por ${input.distributor} (Circuito ${input.circuit})`
    : `⚡ Mantenimiento programado por ${input.distributor}`;
  return (
    `${title}\n\n` +
    `📅 ${input.day}\n` +
    `📍 ${input.areas}\n` +
    `🕘 ${input.window}\n\n` +
    `Es posible que se interrumpa el servicio; no es un apagón confirmado.\n\n` +
    `Mira el estado de la luz en vivo en LuzRD:\n${APP_DOWNLOAD_LINK}`
  );
}

export function shareOfficialOutageMessage(input: {
  areas: string;
  circuit?: string | null;
  cause?: string | null;
  distributor: string;
}): string {
  const title = input.circuit
    ? `🕯️ Avería reportada por ${input.distributor} (Circuito ${input.circuit})`
    : `🕯️ Avería reportada por ${input.distributor}`;
  return (
    `${title}\n\n` +
    `📍 ${input.areas}\n` +
    (input.cause ? `ℹ️ ${input.cause}\n` : '') +
    `\nMira el estado de la luz en vivo en LuzRD:\n${APP_DOWNLOAD_LINK}`
  );
}
