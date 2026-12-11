import { useEffect, useState, useRef, useCallback } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { supabase } from '@/lib/supabase';
import { normalizeH3Index } from '@/lib/h3-grid';
import type { Region } from 'react-native-maps';

export interface GridStatus {
  h3_index: string;
  status:
    | 'STABLE'
    | 'PENDING'
    | 'ACTIVE'
    | 'UNSTABLE'
    | 'RESOLVING'
    | 'RESTORED'
    | 'SERVICE_CONFLICT';
  sin_luz_count?: number;
  con_luz_count?: number;
}

const POLL_INTERVAL_MS = 30_000;
const DEBOUNCE_MS = 500;
/** Expande el viewport para que los hex en el borde no parpadeen al pan/zoom. */
const VIEWPORT_PADDING_RATIO = 0.35;

const SIGNIFICANT_STATUSES = new Set([
  'ACTIVE',
  'PENDING',
  'UNSTABLE',
  'RESOLVING',
  'RESTORED',
  'SERVICE_CONFLICT',
]);

function regionToBounds(region: Region) {
  const latPad = region.latitudeDelta * VIEWPORT_PADDING_RATIO;
  const lngPad = region.longitudeDelta * VIEWPORT_PADDING_RATIO;
  const halfLat = region.latitudeDelta / 2;
  const halfLng = region.longitudeDelta / 2;

  return {
    p_min_lat: region.latitude - halfLat - latPad,
    p_max_lat: region.latitude + halfLat + latPad,
    p_min_lng: region.longitude - halfLng - lngPad,
    p_max_lng: region.longitude + halfLng + lngPad,
  };
}

function parseGridRow(row: Record<string, unknown>): GridStatus | null {
  const h3 = row.h3_index;
  let status = row.status;
  if (typeof h3 !== 'string' || typeof status !== 'string') return null;

  const sin =
    typeof row.sin_luz_count === 'number' ? row.sin_luz_count : undefined;
  const con =
    typeof row.con_luz_count === 'number' ? row.con_luz_count : undefined;

  // Compat: RPC antigua puede devolver STABLE + conteos sin status PENDING
  if (
    status === 'STABLE' &&
    typeof sin === 'number' &&
    sin > 0 &&
    (con ?? 0) === 0
  ) {
    status = 'PENDING';
  }

  if (!SIGNIFICANT_STATUSES.has(status as string)) return null;

  return {
    h3_index: normalizeH3Index(h3),
    status: status as GridStatus['status'],
    sin_luz_count: sin,
    con_luz_count: con,
  };
}

function dedupeGrids(rows: GridStatus[]): GridStatus[] {
  const byH3 = new Map<string, GridStatus>();
  for (const row of rows) {
    byH3.set(row.h3_index, row);
  }
  return Array.from(byH3.values());
}

/**
 * Hexágonos H3 del viewport — alineado con luzrd-web:
 * sin caché que salte fetches al mover, guard anti-carrera y padding en bounds.
 */
export function useGridStatus(region: Region | null) {
  const [grids, setGrids] = useState<GridStatus[]>([]);
  const [loading, setLoading] = useState(false);

  const lastRegion = useRef<Region | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetchGeneration = useRef(0);

  const fetchGrids = useCallback(async (currentRegion: Region, isFast = false) => {
    const generation = ++fetchGeneration.current;
    lastRegion.current = currentRegion;
    setLoading(true);

    const rpcParams = regionToBounds(currentRegion);

    try {
      let rows: GridStatus[] = [];

      const { data: v2Data, error: v2Error } = await (supabase.rpc as any)(
        'get_grids_in_viewport_v2',
        rpcParams,
      );

      if (!v2Error && Array.isArray(v2Data)) {
        rows = v2Data
          .map((row: Record<string, unknown>) => parseGridRow(row))
          .filter((row: GridStatus | null): row is GridStatus => row !== null);
      } else {
        const { data: v1Data, error: v1Error } = await (supabase.rpc as any)(
          'get_grids_in_viewport',
          rpcParams,
        );

        if (v1Error) throw v1Error;

        rows = (v1Data ?? [])
          .map((row: Record<string, unknown>) => parseGridRow(row))
          .filter((row: GridStatus | null): row is GridStatus => row !== null);
      }

      if (generation !== fetchGeneration.current) {
        return;
      }

      setGrids(dedupeGrids(rows));
    } catch (e) {
      if (generation === fetchGeneration.current) {
        console.warn('[useGridStatus] Error fetching viewport grids:', e);
      }
    } finally {
      if (generation === fetchGeneration.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!region) return;

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    // Si es la primera carga (sin lastRegion), ejecutamos de inmediato (0ms).
    // Si es paneo manual continuo, aplicamos un debounce de 150ms para fluidez.
    const delay = lastRegion.current === null ? 0 : 150;

    debounceTimer.current = setTimeout(() => {
      fetchGrids(region);
    }, delay);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [region, fetchGrids]);

  useEffect(() => {
    const intervalId = setInterval(() => {
      if (lastRegion.current) {
        fetchGrids(lastRegion.current);
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [fetchGrids]);

  useEffect(() => {
    const channel = supabase
      .channel('mobile:grid_status')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'grid_status' },
        () => {
          if (lastRegion.current) {
            fetchGrids(lastRegion.current);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchGrids]);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextAppState: AppStateStatus) => {
        if (nextAppState === 'active' && lastRegion.current) {
          fetchGrids(lastRegion.current);
        }
      },
    );

    return () => subscription.remove();
  }, [fetchGrids]);

  return {
    grids,
    loading,
    refetch: () => {
      if (lastRegion.current) {
        fetchGrids(lastRegion.current);
      } else if (region) {
        fetchGrids(region);
      }
    },
  };
}
