import { useEffect, useState, useRef, useCallback } from 'react';
import { AppState, DeviceEventEmitter, type AppStateStatus } from 'react-native';
import { supabase } from '@/lib/supabase';
import type { ActiveOutageGeo } from '@/types/database';

export function useActiveOutages() {
  const [outages, setOutages] = useState<ActiveOutageGeo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Referencia mutable para mantener el estado actualizado dentro del callback de suscripción
  const outagesRef = useRef<ActiveOutageGeo[]>([]);

  // Función auxiliar para actualizar estado y ref al mismo tiempo
  const updateState = (newOutages: ActiveOutageGeo[]) => {
    outagesRef.current = newOutages;
    setOutages(newOutages);
  };

  const loadInitialData = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) {
        setLoading(true);
      }
      setError(null);
      
      // Consultar directamente a la base de datos para evitar el caché de la Edge Function
      // que causaba que Realtime no viera los cambios inmediatos.
      const { data, error: dbError } = await supabase
        .from('active_outages_geo')
        .select('*');

      if (dbError) throw dbError;
      
      updateState((data || []) as ActiveOutageGeo[]);
    } catch (err) {
      console.warn('--- Error fetching active outages: ---', err);
      if (!isSilent) {
        setError(err instanceof Error ? err : new Error('Error de conexión'));
      }
    } finally {
      if (!isSilent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadInitialData(false); // Carga inicial NO silenciosa

    // Importante: Eliminar canal previo con el mismo nombre si existe para evitar huérfanos
    supabase.removeChannel(supabase.channel('active_outages_realtime'));

    const channel = supabase
      .channel('active_outages_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'active_outages' },
        async (payload) => {
          // Refetch SILENCIOSO para evitar pestañeo en la UI
          setTimeout(async () => {
            await loadInitialData(true);
            DeviceEventEmitter.emit('refresh_hybrid_screen');
          }, 500);
        }
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          // Opcional: manejar estado
        } else if (status === 'TIMED_OUT' || status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          console.warn('[useActiveOutages] Realtime channel status:', status, err ?? '');
          loadInitialData(true);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadInitialData]);

  // Refrescar al volver a la app (evita datos viejos si el WebSocket se durmió)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        loadInitialData(true);
      }
    });
    return () => subscription.remove();
  }, [loadInitialData]);

  const refetch = useCallback(() => loadInitialData(true), [loadInitialData]);

  return { outages, loading, error, refetch };
}
