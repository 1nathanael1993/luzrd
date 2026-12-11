import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

export interface SavedZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  notify_enabled: boolean;
}

export const SAVED_ZONES_CACHE_KEY = "luzrd_cached_saved_zones";
export const DEFAULT_ZONE_STORAGE_KEY = "luzrd_default_zone_id";

let memoryCachedSavedZones: SavedZone[] = [];
let memoryDefaultZoneId: string | null = null;

AsyncStorage.getItem(SAVED_ZONES_CACHE_KEY)
  .then((val) => {
    if (val) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCachedSavedZones = parsed;
        }
      } catch {}
    }
  })
  .catch(() => {});

AsyncStorage.getItem(DEFAULT_ZONE_STORAGE_KEY)
  .then((val) => {
    if (val) memoryDefaultZoneId = val;
  })
  .catch(() => {});

export function getCachedSavedZones(): SavedZone[] {
  return memoryCachedSavedZones;
}

export function getCachedDefaultZoneId(): string | null {
  return memoryDefaultZoneId;
}

export function setCachedDefaultZoneId(id: string | null) {
  memoryDefaultZoneId = id;
  if (id) {
    AsyncStorage.setItem(DEFAULT_ZONE_STORAGE_KEY, id).catch(() => {});
  } else {
    AsyncStorage.removeItem(DEFAULT_ZONE_STORAGE_KEY).catch(() => {});
  }
}

export function useSavedZones() {
  const [zones, setZones] = useState<SavedZone[]>(() => memoryCachedSavedZones);
  const [loading, setLoading] = useState<boolean>(() => memoryCachedSavedZones.length === 0);

  useEffect(() => {
    if (memoryCachedSavedZones.length === 0) {
      AsyncStorage.getItem(SAVED_ZONES_CACHE_KEY)
        .then((val) => {
          if (val) {
            try {
              const parsed = JSON.parse(val);
              if (Array.isArray(parsed) && parsed.length > 0) {
                memoryCachedSavedZones = parsed;
                setZones((prev) => (prev.length === 0 ? parsed : prev));
                setLoading(false);
              }
            } catch {}
          }
        })
        .catch(() => {});
    }
  }, []);

  const fetchZones = useCallback(async () => {
    try {
      const { data, error } = await (supabase.rpc as any)(
        "get_saved_locations_with_coords",
      );
      if (!error && data) {
        // Normalizamos los datos para asegurar que lat y lng estén en la raíz del objeto
        const normalized = (data as any[])
          .map((z) => ({
            ...z,
            lat: z.lat ?? (z as any).coords?.lat,
            lng: z.lng ?? (z as any).coords?.lng,
          }))
          .filter((z) => z.lat != null && z.lng != null);

        memoryCachedSavedZones = normalized as SavedZone[];
        setZones(normalized as SavedZone[]);
        AsyncStorage.setItem(
          SAVED_ZONES_CACHE_KEY,
          JSON.stringify(normalized),
        ).catch(() => {});
      }
    } catch (err) {
      console.error("Error fetching saved zones hook:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchZones();

    // Suscribirse a cambios en tiempo real
    const channel = supabase
      .channel("saved_zones_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_saved_locations" },
        () => {
          fetchZones();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchZones]);

  return { zones, loading, refetch: fetchZones };
}

export default useSavedZones;
