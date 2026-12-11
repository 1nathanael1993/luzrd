import { supabase } from '@/lib/supabase';
import { Platform } from 'react-native';

/**
 * Registra un evento de telemetría en Supabase de forma asíncrona (Fire & Forget).
 * No bloquea el hilo de UI y maneja errores silenciosamente.
 */
export async function trackEvent(eventName: string, metadata: object = {}) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    
    // Ejecutar el insert sin esperar respuesta (fire and forget)
    // para optimizar el rendimiento de la UI.
    (supabase
      .from('user_events' as any) as any)
      .insert({
        user_id: user?.id || null,
        event_name: eventName,
        event_metadata: {
          ...metadata,
          os: Platform.OS,
          platform: 'mobile',
          timestamp: new Date().toISOString(),
        }
      })
      .then(({ error }: any) => {
        if (error) {
          console.warn(`[Analytics] Error enviando evento ${eventName}:`, error.message);
        }
      });
      
  } catch (err) {
    // Falla silenciosa en producción
    console.warn(`[Analytics] Error crítico en trackEvent (${eventName}):`, err);
  }
}
