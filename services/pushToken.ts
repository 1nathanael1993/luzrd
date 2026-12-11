import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { supabase } from '@/lib/supabase';

/**
 * Obtiene el token de Expo Push y lo guarda en el perfil del usuario.
 * Llamar al abrir la app (una vez con permisos).
 */
export async function registerPushToken(): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let final = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    final = status;
  }
  if (final !== 'granted') return false;

  const projectId =
    process.env.EXPO_PUBLIC_PROJECT_ID ??
    Constants.expoConfig?.extra?.eas?.projectId;
  const tokenData = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined,
  );
  const token = tokenData.data;
  if (!token) return false;

  const { error } = await (supabase
    .from('profiles') as any)
    .update({ expo_push_token: token })
    .eq('id', user.id);

  if (error && __DEV__) console.warn('pushToken update error:', error.message);
  return !error;
}
