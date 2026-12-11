import Constants from 'expo-constants';

/**
 * Feature flag de Light Devil.
 * Controla si el minijuego aparece en el menú y es accesible por rutas.
 *
 * En `.env.local` (o `.env`):
 *   EXPO_PUBLIC_LIGHT_DEVIL_ENABLED=true
 *   EXPO_PUBLIC_LIGHT_DEVIL_ENABLED=false
 *
 * Tras cambiarla, cierra Metro (Ctrl+C) y arranca de nuevo:
 *   npx expo start -c --lan
 * Recargar la app (r) no alcanza: el valor se incrusta al iniciar Metro.
 */
function parseEnabledFlag(value: unknown): boolean {
  return String(value ?? 'false')
    .trim()
    .replace(/^["']|["']$/g, '')
    .toLowerCase() === 'true';
}

const fromExtra = Constants.expoConfig?.extra?.lightDevilEnabled;
const fromEnv = process.env.EXPO_PUBLIC_LIGHT_DEVIL_ENABLED;

export const isLightDevilEnabled = parseEnabledFlag(
  fromExtra !== undefined ? fromExtra : fromEnv
);
