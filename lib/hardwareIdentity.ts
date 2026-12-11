import * as Application from 'expo-application';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

const APP_IDENTITY_SALT = 'LuzRD-Defensa-Sybil-2026';

/**
 * Genera un identificador único y persistente del hardware.
 * Este ID sobrevive a desinstalaciones en la mayoría de los casos (iOS Vendor ID)
 * y en Android (Android ID).
 */
export async function getHardwareId(): Promise<string> {
  let hardwareId: string | null = null;

  try {
    if (Platform.OS === 'android') {
      // @ts-ignore
      hardwareId = Application.getAndroidId ? Application.getAndroidId() : Application.androidId;
    } else if (Platform.OS === 'ios') {
      hardwareId = await Application.getIosIdForVendorAsync();
    }
  } catch (e) {
    console.error('Error obteniendo ID de hardware:', e);
  }

  // Fallback si falla el acceso al hardware (ej. simulador sin permisos)
  const finalId = hardwareId || 'UNKNOWN_HARDWARE_CLIENT';

  // Hashing SHA-256 para proteger el ID original y blindar la identidad
  const hashedId = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${finalId}-${APP_IDENTITY_SALT}`
  );

  return hashedId;
}
