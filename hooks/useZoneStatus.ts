import { useCallback, useEffect, useState } from 'react';
import { getZoneStatus, type ZoneStatus } from '@/services/zoneStatus';

// Caché global para evitar saltos de UI
let cachedZone: ZoneStatus | null = null;
let lastLat: number | null = null;
let lastLng: number | null = null;

export function useZoneStatus(
  lat: number | null,
  lng: number | null,
  enabled: boolean
): { zone: ZoneStatus | null; loading: boolean; refetch: () => void } {
  // Inicializar con el caché si las coordenadas son las mismas o muy similares
  const isSameLocation = lat === lastLat && lng === lastLng;
  const [zone, setZone] = useState<ZoneStatus | null>(isSameLocation ? cachedZone : null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!enabled || lat == null || lng == null) {
      setLoading(false);
      setZone(null);
      return;
    }

    // Si ya tenemos data de esta misma ubicación, no mostramos spinner
    if (lat !== lastLat || lng !== lastLng || cachedZone === null) {
      setLoading(true);
    }
    
    try {
      const data = await getZoneStatus(lat, lng);
      cachedZone = data ?? null;
      lastLat = lat;
      lastLng = lng;
      setZone(cachedZone);
    } finally {
      setLoading(false);
    }
  }, [lat, lng, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  return { zone, loading, refetch: load };
}
