import h3 from '@/lib/h3-safe';

/** Debe coincidir con H3_RESOLUTION en process-outage (Supabase). */
export const H3_GRID_RESOLUTION = 8;

export function latLngToUserHex(lat: number, lng: number): string {
  return normalizeH3Index(h3.geoToH3(lat, lng, H3_GRID_RESOLUTION));
}

export function normalizeH3Index(h3Index: string): string {
  return h3Index.toLowerCase();
}

export function isSameH3Cell(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  return normalizeH3Index(a) === normalizeH3Index(b);
}

export function getH3CellCenter(h3Index: string): {
  latitude: number;
  longitude: number;
} {
  const [lat, lng] = h3.h3ToGeo(h3Index);
  return { latitude: lat, longitude: lng };
}

/**
 * Vértices del hexágono H3. Si `centerOn` está definido, desplaza el polígono para que
 * ese punto quede en el centro visual (misma forma/tamaño; solo para la celda del usuario).
 */
export function getH3CellBoundaryCoordinates(
  h3Index: string,
  centerOn?: { latitude: number; longitude: number } | null,
): Array<{ latitude: number; longitude: number }> {
  const boundary = h3.h3ToGeoBoundary(h3Index);
  let vertices = boundary.map((coord: number[]) => ({
    latitude: coord[0],
    longitude: coord[1],
  }));

  if (centerOn) {
    const cellCenter = getH3CellCenter(h3Index);
    const dLat = centerOn.latitude - cellCenter.latitude;
    const dLng = centerOn.longitude - cellCenter.longitude;
    vertices = vertices.map((v: { latitude: number; longitude: number }) => ({
      latitude: v.latitude + dLat,
      longitude: v.longitude + dLng,
    }));
  }

  return vertices;
}

export function mapRegionForH3Cell(
  h3Index: string,
  delta = 0.04,
): {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
} {
  const center = getH3CellCenter(h3Index);
  return {
    ...center,
    latitudeDelta: delta,
    longitudeDelta: delta,
  };
}

/** Centra el mapa en las coordenadas GPS del usuario (no en el centroide H3). */
export function mapRegionForLatLng(
  lat: number,
  lng: number,
  delta = 0.04,
): {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
} {
  return {
    latitude: lat,
    longitude: lng,
    latitudeDelta: delta,
    longitudeDelta: delta,
  };
}

/** Encaja varios puntos (zona + hex cercano) con margen, como Maps. */
export function regionFittingPoints(
  points: Array<{ latitude: number; longitude: number }>,
  minDelta = 0.012,
  padding = 1.85,
): {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
} {
  if (points.length === 0) {
    return { latitude: 18.4861, longitude: -69.9312, latitudeDelta: minDelta, longitudeDelta: minDelta };
  }
  if (points.length === 1) {
    return mapRegionForLatLng(points[0].latitude, points[0].longitude, minDelta);
  }
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(minDelta, (maxLat - minLat) * padding),
    longitudeDelta: Math.max(minDelta, (maxLng - minLng) * padding),
  };
}
