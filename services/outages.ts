import { supabase } from '@/lib/supabase';
import type { ActiveOutageGeo } from '@/types/database';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

let cachedOutages: ActiveOutageGeo[] = [];
let cachedAt = 0;

/**
 * Devuelve la última lista de apagones guardada en el dispositivo (sin red).
 */
export function getCachedOutages(): ActiveOutageGeo[] {
  return cachedOutages;
}

/**
 * Obtiene los apagones activos desde la Edge Function (cache 60s).
 * Si la Edge falla: devuelve datos cacheados en el dispositivo y stale=true.
 * No hay fallback a la DB para no saturarla en crisis.
 */
export async function fetchActiveOutages(): Promise<{ data: ActiveOutageGeo[]; stale?: boolean }> {
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/get-active-outages`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      });
      if (res.ok) {
        const data = (await res.json()) as ActiveOutageGeo[];
        const list = Array.isArray(data) ? data : [];
        cachedOutages = list;
        cachedAt = Date.now();
        return { data: list };
      } else {
        const errText = await res.text();
        console.warn(`Edge Function get-active-outages failed (${res.status}):`, errText);
      }
    } catch (e) {
      console.error('Network error calling get-active-outages:', e);
    }
  }

  if (cachedOutages.length > 0 || cachedAt > 0) {
    return { data: cachedOutages, stale: true };
  }
  throw new Error('No se pudo cargar el mapa. Revisa tu conexión.');
}
