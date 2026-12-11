import { supabase } from '@/lib/supabase';
import { useCallback, useEffect, useState } from 'react';
import { AppState, DeviceEventEmitter, type AppStateStatus } from 'react-native';

export interface UserGridCell {
  h3_index: string;
  status: string;
  sin_luz_count: number;
  con_luz_count: number;
}

const cellCache = new Map<string, UserGridCell>();

export function getCachedGridCell(h3Index: string | null): UserGridCell | null {
  if (!h3Index) return null;
  return cellCache.get(h3Index.toLowerCase().trim()) ?? null;
}

export function setCachedGridCell(h3Index: string, cell: UserGridCell) {
  if (!h3Index || !cell) return;
  cellCache.set(h3Index.toLowerCase().trim(), cell);
}

/**
 * Celda H3 del usuario (incluye STABLE con sin_luz_count > 0).
 * get_grids_in_viewport omite STABLE; esta consulta directa cubre el reporte solitario.
 */
export function useUserGridCell(h3Index: string | null) {
  const normHex = h3Index ? h3Index.toLowerCase().trim() : null;

  const [cell, setCell] = useState<UserGridCell | null>(() => {
    return normHex ? cellCache.get(normHex) ?? null : null;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    return normHex ? !cellCache.has(normHex) : false;
  });

  // Al cambiar normHex, sincronizar de inmediato el valor desde caché (o null) para evitar datos obsoletos
  useEffect(() => {
    if (!normHex) {
      setCell(null);
      setLoading(false);
      return;
    }
    const cached = cellCache.get(normHex);
    if (cached) {
      setCell(cached);
      setLoading(false);
    } else {
      setCell(null);
      setLoading(true);
    }
  }, [normHex]);

  const fetchCell = useCallback(async () => {
    if (!normHex) {
      setCell(null);
      setLoading(false);
      return;
    }
    if (!cellCache.has(normHex)) {
      setLoading(true);
    }
    try {
      const { data, error } = await (supabase.rpc as any)('get_user_grid_cell', {
        p_h3_index: normHex,
      });

      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      const resultCell = (row as UserGridCell | null) ?? {
        h3_index: normHex,
        status: 'STABLE',
        sin_luz_count: 0,
        con_luz_count: 0,
      };

      cellCache.set(normHex, resultCell);
      setCell(resultCell);
    } catch (e) {
      if (__DEV__) console.warn('[useUserGridCell]', e);
    } finally {
      setLoading(false);
    }
  }, [normHex]);

  useEffect(() => {
    fetchCell();
  }, [fetchCell]);

  // Polling + realtime: detectar 1er reporte vecino y colmena pendiente
  useEffect(() => {
    if (!normHex) return;

    const sin = cell?.sin_luz_count ?? 0;
    const con = cell?.con_luz_count ?? 0;
    const status = cell?.status ?? "STABLE";

    const awaitingColmena =
      sin > 0 &&
      sin > con &&
      status !== "ACTIVE" &&
      status !== "OUTAGE";

    const watchingForNeighbor =
      cell != null &&
      (status === "STABLE" || status === "RESTORED") &&
      sin === 0 &&
      con === 0;

    const needsPoll = cell == null || awaitingColmena || watchingForNeighbor;
    if (!needsPoll) return;

    const intervalMs = awaitingColmena ? 5000 : 10000;
    const interval = setInterval(() => {
      fetchCell();
    }, intervalMs);
    return () => clearInterval(interval);
  }, [normHex, cell, fetchCell]);

  // Realtime: ACTIVE al instante cuando otro confirma el mismo hex
  useEffect(() => {
    if (!normHex) return;

    const channel = supabase
      .channel(`grid-cell-${normHex}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'grid_status',
          filter: `h3_index=eq.${normHex}`,
        },
        () => {
          fetchCell();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [normHex, fetchCell]);

  useEffect(() => {
    const refreshSub = DeviceEventEmitter.addListener(
      'refresh_hybrid_screen',
      fetchCell,
    );
    const appSub = AppState.addEventListener(
      'change',
      (next: AppStateStatus) => {
        if (next === 'active') fetchCell();
      },
    );
    return () => {
      refreshSub.remove();
      appSub.remove();
    };
  }, [fetchCell]);

  return { cell, loading, refetch: fetchCell };
}
