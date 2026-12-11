/**
 * Mientras el usuario está en Google OAuth (Custom Tabs), la app pasa a
 * background y al volver pueden dispararse:
 * - deep link → Expo Router saca de Comunidad
 * - detector WiFi (falso positivo al abrir el browser)
 * - reprocess de la última notificación → voto SIN + router a Inicio
 *
 * Este candado suprime esos efectos colaterales.
 */

let gateUntilMs = 0;
let oauthReturnRoute: string | null = null;

/** Guarda la ruta de origen a la cual regresar tras completar Google Auth. */
export function setOAuthReturnRoute(route: string | null): void {
  oauthReturnRoute = route;
}

export function getOAuthReturnRoute(): string | null {
  return oauthReturnRoute;
}

/** Activa el candado (p. ej. al abrir Custom Tabs). */
export function beginOAuthGate(durationMs = 120_000): void {
  gateUntilMs = Math.max(gateUntilMs, Date.now() + durationMs);
}

/** Mantiene un margen corto tras cerrar OAuth (carrera deep-link / AppState). */
export function endOAuthGate(tailMs = 8_000): void {
  gateUntilMs = Math.max(gateUntilMs, Date.now() + tailMs);
}

export function isOAuthGated(): boolean {
  return Date.now() < gateUntilMs;
}
