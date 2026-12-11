import { DeviceEventEmitter, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as Battery from 'expo-battery';
import * as IntentLauncher from 'expo-intent-launcher';

const DONE_KEY = 'luzrd_battery_prompt_done_v6';
const DISMISS_COUNT_KEY = 'luzrd_battery_prompt_dismiss_count_v6';
const SHOW_BATTERY_PERMISSION_EVENT = 'SHOW_BATTERY_PERMISSION';

/**
 * Cuántas veces mostramos el modal si el usuario toca "Ahora no".
 * Tras este tope dejamos de insistir para no fastidiar.
 */
const MAX_DISMISSALS = 3;

const PACKAGE_NAME =
  Application.applicationId ?? 'com.nathan.luzrd';

const PACKAGE_URI = `package:${PACKAGE_NAME}`;

type OpenAttempt = {
  label: string;
  run: () => Promise<void>;
};

/**
 * Intenta lanzar un intent. Devuelve true si la actividad abrió;
 * false si el OEM/API no la soporta o falla.
 */
async function tryOpen(attempt: OpenAttempt): Promise<boolean> {
  try {
    await attempt.run();
    return true;
  } catch (err) {
    console.warn(`[BatteryOpt] Falló ${attempt.label}:`, err);
    return false;
  }
}

/**
 * Cascada robusta para llevar al usuario a desactivar la optimización
 * de batería de LuzRD, con el mínimo de toques posibles:
 *
 * 1) Diálogo nativo del sistema → solo «Permitir»
 * 2) Ajustes de la app LuzRD (ficha directa) → Batería → Sin restricciones
 * 3) Lista general de apps sin optimización (fallback clásico)
 * 4) Ajustes genéricos de la app (último recurso)
 *
 * En MIUI / One UI / etc. el paso 1 o 2 suele bastar; el resto cubre OEMs raros.
 */
async function openBatterySettings(): Promise<void> {
  if (Platform.OS !== 'android') return;

  const attempts: OpenAttempt[] = [
    {
      label: 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
      run: async () => {
        await IntentLauncher.startActivityAsync(
          IntentLauncher.ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
          { data: PACKAGE_URI },
        );
      },
    },
    {
      label: 'APPLICATION_DETAILS_SETTINGS',
      run: async () => {
        await IntentLauncher.startActivityAsync(
          IntentLauncher.ActivityAction.APPLICATION_DETAILS_SETTINGS,
          { data: PACKAGE_URI },
        );
      },
    },
    {
      label: 'IGNORE_BATTERY_OPTIMIZATION_SETTINGS',
      run: async () => {
        await IntentLauncher.startActivityAsync(
          IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS,
        );
      },
    },
    {
      label: 'Linking.openSettings',
      run: async () => {
        await Linking.openSettings();
      },
    },
  ];

  for (const attempt of attempts) {
    if (await tryOpen(attempt)) {
      console.log(`[BatteryOpt] Abierto vía ${attempt.label}`);
      return;
    }
  }

  console.warn('[BatteryOpt] Ningún intent de batería pudo abrirse');
}

/**
 * true si Android sigue optimizando (restringiendo) a LuzRD.
 * Si la API falla o no aplica, asumimos que sí hay que guiar al usuario.
 */
async function isOptimizationStillRestricting(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    return await Battery.isBatteryOptimizationEnabledAsync();
  } catch {
    return true;
  }
}

/**
 * Muestra el modal (estilo LuzRD) que guía a quitar la restricción de batería,
 * clave en Xiaomi/Altice para recibir el aviso de "¿ya volvió la luz?" con la
 * app cerrada. Solo se muestra si el usuario aún no lo resolvió ni agotó el tope
 * de "Ahora no". Devuelve true si se emitió el modal.
 */
export async function maybePromptBatteryOptimization(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    // Ya sin restricciones → no molestar y marcar como resuelto.
    const stillRestricted = await isOptimizationStillRestricting();
    if (!stillRestricted) {
      await AsyncStorage.setItem(DONE_KEY, String(Date.now()));
      return false;
    }

    const done = await AsyncStorage.getItem(DONE_KEY);
    if (done) return false;

    DeviceEventEmitter.emit(SHOW_BATTERY_PERMISSION_EVENT);
    return true;
  } catch {
    return false;
  }
}

/** El usuario tocó "Activar avisos": lo llevamos y no volvemos a insistir. */
export async function markBatteryPromptAccepted(): Promise<void> {
  try {
    await AsyncStorage.setItem(DONE_KEY, String(Date.now()));
  } catch {
    // sin-op
  }
  await openBatterySettings();
}

/**
 * El usuario tocó "Ahora no": lo mostraremos de nuevo en un próximo reporte,
 * hasta agotar el tope. Al llegar al tope dejamos de insistir.
 */
export async function markBatteryPromptDismissed(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(DISMISS_COUNT_KEY);
    const count = (Number(raw) || 0) + 1;
    await AsyncStorage.setItem(DISMISS_COUNT_KEY, String(count));
    if (count >= MAX_DISMISSALS) {
      await AsyncStorage.setItem(DONE_KEY, String(Date.now()));
    }
  } catch {
    // sin-op
  }
}

/** Abre los ajustes de batería (usado por un botón de ayuda manual). */
export async function openBatteryOptimizationSettings(): Promise<void> {
  await openBatterySettings();
}
