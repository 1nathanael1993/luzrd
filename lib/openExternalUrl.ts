import { Linking, Alert, Platform } from 'react-native';

const ALLOWED_PROTOCOLS = new Set(['https:', 'http:']);

export function isAllowedExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return ALLOWED_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export async function openExternalUrl(
  raw: string,
  options?: { errorTitle?: string },
): Promise<boolean> {
  const url = raw.trim();
  if (!isAllowedExternalUrl(url)) {
    Alert.alert(
      options?.errorTitle ?? 'Enlace no disponible',
      'El enlace configurado no es válido. Intenta más tarde.',
    );
    return false;
  }

  try {
    // canOpenURL es poco fiable en Android 11+ (devuelve false con https válidos).
    if (Platform.OS === 'ios') {
      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) {
        Alert.alert(
          'No se pudo abrir',
          'Verifica que tengas WhatsApp o un navegador instalado.',
        );
        return false;
      }
    }
    await Linking.openURL(url);
    return true;
  } catch {
    Alert.alert(
      'No se pudo abrir',
      'Ocurrió un error al abrir el enlace. Intenta de nuevo.',
    );
    return false;
  }
}
