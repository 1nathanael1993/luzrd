import { useCallback, useEffect, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { supabase } from '@/lib/supabase';

// Caché a nivel de módulo para que persista entre montajes/pantallas
let cachedTrustScore: number | null = null;

export function useTrustScore(): { trustScore: number | null; loading: boolean; refetch: () => void } {
  const [trustScore, setTrustScore] = useState<number | null>(cachedTrustScore);
  const [loading, setLoading] = useState(cachedTrustScore === null);

  const load = useCallback(async () => {
    // Si ya tenemos caché, no mostramos loading "pesado"
    if (cachedTrustScore === null) {
      setLoading(true);
    }
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setTrustScore(null);
        return;
      }
      
        const { data, error } = await (supabase
          .from('profiles') as any)
          .select('trust_score')
          .eq('id', user.id)
          .single();
        
        let finalScore = 50;

        if (error) {
          if (error.code === 'PGRST116') {
            const { data: newData, error: upsertError } = await (supabase
              .from('profiles') as any)
              .upsert(
                { id: user.id, username: `user_${user.id.slice(0, 8)}`, trust_score: 50 },
                { onConflict: 'id', ignoreDuplicates: true }
              )
              .select('trust_score')
              .single();
              
            finalScore = (!upsertError && newData) ? (newData as any).trust_score : 50;
          } else {
            finalScore = cachedTrustScore ?? 50;
          }
        } else if (data) {
          finalScore = (data as any).trust_score;
        }

      cachedTrustScore = finalScore;
      setTrustScore(finalScore);
    } catch (e) {
      setTrustScore(cachedTrustScore ?? 50);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener("trust_should_refresh", () => {
      void load();
    });
    return () => sub.remove();
  }, [load]);

  return { trustScore, loading, refetch: load };
}
