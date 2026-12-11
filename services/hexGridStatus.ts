import { normalizeH3Index } from '@/lib/h3-grid';
import type { GridSnapshot } from '@/lib/remoteReportActions';
import { supabase } from '@/lib/supabase';

/**
 * Estado H3 de un hexágono (incluye STABLE con contadores).
 * Usa get_user_grid_cell — no depende del viewport del mapa.
 */
export async function fetchHexGridSnapshot(
  h3Index: string,
): Promise<GridSnapshot | null> {
  const hex = normalizeH3Index(h3Index);
  if (!hex) return null;

  try {
    const { data, error } = await (supabase.rpc as any)('get_user_grid_cell', {
      p_h3_index: hex,
    });

    if (error || !data) return null;

    const row = (Array.isArray(data) ? data[0] : data) as {
      status?: string;
      sin_luz_count?: number;
      con_luz_count?: number;
    } | null;

    if (!row?.status) return null;

    return {
      status: row.status,
      sin_luz_count: row.sin_luz_count,
      con_luz_count: row.con_luz_count,
    };
  } catch {
    return null;
  }
}
