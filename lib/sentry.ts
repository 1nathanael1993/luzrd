/**
 * Telemetría Sentry — fail-safe.
 * Sin EXPO_PUBLIC_SENTRY_DSN la app se comporta exactamente igual (no-op).
 * Nunca lanza: un fallo de init no debe tumbar LuzRD.
 */
import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const dsn = (process.env.EXPO_PUBLIC_SENTRY_DSN ?? '').trim();
const isExpoGo =
  Constants.appOwnership === 'expo' ||
  Constants.executionEnvironment === 'storeClient';

let initialized = false;

function appRelease(): string | undefined {
  const version =
    Constants.expoConfig?.version ??
    Constants.nativeAppVersion ??
    undefined;
  const build =
    Constants.expoConfig?.android?.versionCode?.toString() ??
    Constants.nativeBuildVersion ??
    undefined;
  if (!version) return undefined;
  return build ? `luzrd@${version}+${build}` : `luzrd@${version}`;
}

/**
 * Inicializa Sentry una sola vez. Seguro llamar varias veces.
 */
export function initSentry(): void {
  if (initialized) return;
  initialized = true;

  if (!dsn) {
    if (__DEV__) {
      console.log('[Sentry] Desactivado (sin EXPO_PUBLIC_SENTRY_DSN)');
    }
    return;
  }

  try {
    Sentry.init({
      dsn,
      enabled: true,
      environment: __DEV__ ? 'development' : 'production',
      release: appRelease(),
      dist:
        Constants.expoConfig?.android?.versionCode?.toString() ??
        Constants.nativeBuildVersion ??
        undefined,

      // No enviar PII por defecto
      sendDefaultPii: false,

      // Expo Go no tiene nativo completo
      enableNative: !isExpoGo,
      enableNativeCrashHandling: !isExpoGo,
      enableNativeNagger: false,
      enableAutoSessionTracking: true,

      // Perf: apagado en Metro; ligero en release
      tracesSampleRate: __DEV__ ? 0 : 0.12,
      enableNativeFramesTracking: !isExpoGo && !__DEV__,

      // Menos ruido en desarrollo
      debug: false,

      beforeSend(event) {
        try {
          if (event.user) {
            // Solo id anónimo si algún día se setea; nunca email/IP
            const { id } = event.user;
            event.user = id ? { id } : undefined;
          }
          // No adjuntar headers con tokens
          if (event.request?.headers) {
            const h = { ...event.request.headers };
            for (const key of Object.keys(h)) {
              const lower = key.toLowerCase();
              if (
                lower.includes('authorization') ||
                lower.includes('apikey') ||
                lower.includes('cookie')
              ) {
                delete h[key];
              }
            }
            event.request.headers = h;
          }
        } catch {
          // beforeSend nunca debe tumbar el reporte ni la app
        }
        return event;
      },

      ignoreErrors: [
        // Ruido conocido de red / Expo Go
        'Network request failed',
        'AbortError',
        /Expo Go/i,
      ],
    });

    Sentry.setTag('platform', Platform.OS);
    Sentry.setTag('expo_go', String(isExpoGo));
    if (Constants.expoConfig?.version) {
      Sentry.setTag('app_version', Constants.expoConfig.version);
    }
  } catch (err) {
    if (__DEV__) {
      console.warn('[Sentry] Init falló (app sigue normal):', err);
    }
  }
}

/** Captura un error sin riesgo de romper el caller. */
export function captureException(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (!dsn || !initialized) return;
  try {
    Sentry.captureException(error, context ? { extra: context } : undefined);
  } catch {
    // no-op
  }
}

/** Breadcrumb local. Nunca lanza. */
export function addBreadcrumb(
  message: string,
  data?: Record<string, unknown>,
): void {
  if (!dsn || !initialized) return;
  try {
    Sentry.addBreadcrumb({
      category: 'luzrd',
      message,
      data,
      level: 'info',
    });
  } catch {
    // no-op
  }
}

/** Mensaje no fatal (ej. sync offline fallido). */
export function captureMessage(
  message: string,
  level: 'info' | 'warning' | 'error' = 'warning',
): void {
  if (!dsn || !initialized) return;
  try {
    Sentry.captureMessage(message, level);
  } catch {
    // no-op
  }
}

export { Sentry };
