/**
 * Puente en memoria: el flujo del widget deja un hint para que el mapa
 * no muestre «RASTREANDO...» al volver justo después de reportar.
 */

import { DeviceEventEmitter } from 'react-native';

export type WidgetReportStatus = 'SIN_LUZ' | 'CON_LUZ';

export interface WidgetReportHint {
  status: WidgetReportStatus;
  at: number;
  h3Index?: string | null;
}

export const WIDGET_REPORT_HINT_EVENT = 'widget_report_hint';

let hint: WidgetReportHint | null = null;

const HINT_TTL_MS = 90_000;

export function markWidgetReport(
  status: WidgetReportStatus,
  h3Index?: string | null,
): void {
  hint = { status, at: Date.now(), h3Index: h3Index ?? null };
  DeviceEventEmitter.emit(WIDGET_REPORT_HINT_EVENT, hint);
}

/** Consume el hint si sigue fresco (una sola vez). */
export function consumeWidgetReportHint(): WidgetReportHint | null {
  if (!hint) return null;
  if (Date.now() - hint.at > HINT_TTL_MS) {
    hint = null;
    return null;
  }
  const out = hint;
  hint = null;
  return out;
}

export function peekWidgetReportHint(): WidgetReportHint | null {
  if (!hint) return null;
  if (Date.now() - hint.at > HINT_TTL_MS) {
    hint = null;
    return null;
  }
  return hint;
}
