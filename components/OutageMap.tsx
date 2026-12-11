import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Platform,
  DeviceEventEmitter,
  AppState,
  type AppStateStatus,
} from 'react-native';
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { H3Hexagon } from './H3Hexagon';
import { useGridStatus } from '@/hooks/useGridStatus';
import type { SavedZone } from '@/hooks/useUserSavedZones';
import { LuzRD } from '@/constants/Colors';
import { darkMapStyle } from '@/constants/MapStyles';
import { getLastKnownCoords } from '@/lib/lastKnownLocation';
import {
  mapRegionForLatLng,
  isSameH3Cell,
  getH3CellCenter,
} from '@/lib/h3-grid';

const DOMINICAN_REPUBLIC = {
  latitude: 18.4861,
  longitude: -69.9312,
  latitudeDelta: 0.010,
  longitudeDelta: 0.010,
};

// Zoom cercano de barrio/sector (~1 km) para ver calles y hexágonos con total claridad
const USER_ZOOM_DELTA = 0.010;

/**
 * Corte de zoom para cambiar de hexágonos a pines:
 * - latitudeDelta <= 0.045 (zoom de sector/barrio) → polígonos H3 + punto de ubicación
 * - por encima (zoom alejado de ciudad/país) → pines de alerta ⚡ (oculta el punto para no tapar)
 */
const HEX_TO_PIN_DELTA = 0.045;

/**
 * Solo tope de acercamiento (~barrio/calle).
 * Sin mínimo al alejar: se puede ver otro país / continente.
 */
const MAP_MAX_ZOOM = 16.5;

/** Si estás a menos de esto de una zona guardada, solo se muestra el GPS (sin casita). */
const HIDE_HOME_NEAR_GPS_M = 100;

function metersBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type ActivityPin = {
  key: string;
  latitude: number;
  longitude: number;
  status: string;
  zIndex: number;
  /** >1 = cluster estilo Waze (muestra el número). */
  count: number;
};

function activityMarkerColor(status: string): string {
  switch (status) {
    case 'ACTIVE':
    case 'OUTAGE':
      return '#E11D48';
    case 'PENDING':
      return '#0ea5e9';
    case 'UNSTABLE':
      return '#eab308';
    case 'SERVICE_CONFLICT':
      return '#f97316';
    case 'RESOLVING':
      return '#3b82f6';
    case 'RESTORED':
      return '#16a34a';
    default:
      return '#0ea5e9';
  }
}

function statusPriority(status: string): number {
  switch (status) {
    case 'ACTIVE':
    case 'OUTAGE':
      return 50;
    case 'UNSTABLE':
      return 40;
    case 'SERVICE_CONFLICT':
      return 30;
    case 'PENDING':
      return 20;
    case 'RESOLVING':
      return 10;
    default:
      return 0;
  }
}

/** Solo estados con actividad real → pin con rayo (nunca STABLE “tengo luz”). */
function isActivityPinStatus(status: string | null | undefined): boolean {
  if (!status) return false;
  return (
    status === 'ACTIVE' ||
    status === 'OUTAGE' ||
    status === 'PENDING' ||
    status === 'UNSTABLE' ||
    status === 'SERVICE_CONFLICT' ||
    status === 'RESOLVING' ||
    status === 'RESTORED'
  );
}

/** Más lejos = pin MÁS pequeño (evita tapar toda la ciudad). */
function pinSizeForDelta(delta: number, isCluster: boolean): number {
  let base = 26;
  if (delta >= 2) base = 14;
  else if (delta >= 0.9) base = 16;
  else if (delta >= 0.45) base = 18;
  else if (delta >= 0.28) base = 20;
  else if (delta >= 0.14) base = 22;
  // Cluster un poco más grande para el número
  if (isCluster) base = Math.min(34, base + 4);
  return base;
}

/**
 * Cluster profesional (estilo Waze):
 * - Solo agrupa cuando el zoom es suficientemente lejos
 * - Ancla en el pin de mayor prioridad (no “flota” al promedio)
 * - Guarda count para badge "2", "3"…
 * - Al acercar, count=1 otra vez → se separan
 */
function clusterActivityPins(pins: ActivityPin[], delta: number): ActivityPin[] {
  const withCount = (p: ActivityPin, count = 1): ActivityPin => ({
    ...p,
    count,
  });

  if (pins.length <= 1) {
    return pins.map((p) => withCount(p, p.count || 1));
  }

  // Zoom medio: cada reporte en su sitio
  if (delta < 0.24) {
    return pins.map((p) => withCount(p, 1));
  }

  const radiusDeg = Math.min(0.14, Math.max(0.035, delta * 0.1));
  const used = new Set<number>();
  const out: ActivityPin[] = [];

  for (let i = 0; i < pins.length; i++) {
    if (used.has(i)) continue;
    const group = [pins[i]];
    used.add(i);

    for (let j = i + 1; j < pins.length; j++) {
      if (used.has(j)) continue;
      const dLat = pins[i].latitude - pins[j].latitude;
      const dLng = pins[i].longitude - pins[j].longitude;
      if (dLat * dLat + dLng * dLng <= radiusDeg * radiusDeg) {
        group.push(pins[j]);
        used.add(j);
      }
    }

    const best = group.reduce((a, b) =>
      statusPriority(b.status) > statusPriority(a.status) ? b : a,
    );

    out.push({
      key:
        group.length > 1
          ? `cluster-${group.length}-${best.key}`
          : best.key,
      // Ancla en el más importante (no centroide → menos “viaje” raro)
      latitude: best.latitude,
      longitude: best.longitude,
      status: best.status,
      zIndex: Math.max(...group.map((p) => p.zIndex)) + (group.length > 1 ? 1 : 0),
      count: group.length,
    });
  }

  return out;
}

/**
 * Círculo estable en Android + badge de cluster (número).
 */
function ActivityMapPin({
  pin,
  size,
}: {
  pin: ActivityPin;
  size: number;
}) {
  const [tracks, setTracks] = useState(true);
  const isCluster = pin.count > 1;

  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), 700);
    return () => clearTimeout(t);
  }, [pin.key, pin.status, pin.count, size]);

  const s = size % 2 === 0 ? size : size + 1;
  const color = activityMarkerColor(pin.status);
  const iconSize = Math.max(8, Math.round(s * 0.42));
  const label =
    pin.count > 9 ? '9+' : String(Math.max(1, pin.count));

  return (
    <Marker
      coordinate={{
        latitude: pin.latitude,
        longitude: pin.longitude,
      }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={pin.zIndex}
      tracksViewChanges={tracks}
      opacity={1}
      title={
        isCluster
          ? `${pin.count} reportes en esta zona`
          : undefined
      }
    >
      <View
        collapsable={false}
        style={{
          width: s,
          height: s,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'transparent',
        }}
      >
        <View
          collapsable={false}
          style={{
            width: s,
            height: s,
            borderRadius: s / 2,
            backgroundColor: color,
            borderWidth: s >= 18 ? 2 : 1.5,
            borderColor: '#ffffff',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          {isCluster ? (
            <Text
              style={{
                color: '#ffffff',
                fontSize: Math.max(10, Math.round(s * 0.42)),
                fontWeight: '800',
                includeFontPadding: false,
              }}
            >
              {label}
            </Text>
          ) : (
            <Ionicons name="flash" size={iconSize} color="#ffffff" />
          )}
        </View>
      </View>
    </Marker>
  );
}

interface OutageMapProps {
  savedZones?: SavedZone[];
  focusCoords?: {
    latitude: number;
    longitude: number;
    latitudeDelta?: number;
    longitudeDelta?: number;
  } | null;
  /** Coordenadas GPS actuales del usuario (misma fuente que el punto azul). */
  userLocation?: { latitude: number; longitude: number } | null;
  /** Hexágono H3 de la ubicación actual del usuario (res 8). */
  userHex?: string | null;
  /**
   * Hex del episodio SIN que reportaste (puede ser distinto al GPS si ya te moviste).
   * Al alejar, el pin ⚡ de ese hex se ancla a tu GPS para no verse “retirado”.
   */
  reportHex?: string | null;
  /** Mostrar hexágono cyan de la zona del usuario (solo con apagón/pendiente). */
  showUserHex?: boolean;
  /** Estado grid_status de la celda del usuario (puede ser STABLE). */
  userGridStatus?: string | null;
  /** Hexágono H3 del objetivo activo (GPS o zona guardada seleccionada). */
  targetHex?: string | null;
  /** Mostrar hexágono de la zona activa seleccionada. */
  showTargetHex?: boolean;
  /** Estado de la celda de la zona activa seleccionada. */
  targetGridStatus?: string | null;
  /** Si el objetivo activo seleccionado es el GPS físico. */
  targetIsGps?: boolean;
  /** Sincroniza GPS en vivo del mapa con el padre (para userHex y reportes). */
  onUserLocationUpdate?: (latitude: number, longitude: number) => void;
  /** Evita que el ScrollView padre robe gestos al mapa. */
  onMapInteractionStart?: () => void;
  onMapInteractionEnd?: () => void;
  onRegionChangeComplete?: (region: { latitude: number; longitude: number }) => void;
  onVisibleOutagesChange?: (count: number) => void;
  onRecenter?: () => void;
  onGridsChange?: (grids: any[]) => void;
  /**
   * Hexágonos ya resueltos al cambiar de zona guardada. Se fusionan con el
   * viewport para que banner y mapa aparezcan a la vez (sin flash verde→azul).
   */
  seedGrids?: any[] | null;
}

export function OutageMap({
  savedZones = [],
  focusCoords,
  userLocation = null,
  userHex = null,
  reportHex = null,
  showUserHex = false,
  userGridStatus = 'STABLE',
  targetHex = null,
  showTargetHex = false,
  targetGridStatus = 'STABLE',
  targetIsGps = true,
  onUserLocationUpdate,
  onMapInteractionStart,
  onMapInteractionEnd,
  onRegionChangeComplete,
  onVisibleOutagesChange,
  onRecenter,
  onGridsChange,
  seedGrids = null,
}: OutageMapProps) {
  const mapRef = useRef<MapView>(null);
  const hasCenteredRef = useRef(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [mapUserLocation, setMapUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(userLocation);

  useEffect(() => {
    if (userLocation) {
      setMapUserLocation(userLocation);
    }
  }, [userLocation?.latitude, userLocation?.longitude]);

  /**
   * Hex personal = índice H3 de la celda actual (prop).
   * Con polígonos visibles: centerOn al GPS (no saltar al centroide H3 al alejar).
   */
  const displayUserHex = userHex;

  const liveGpsCoords = mapUserLocation ?? userLocation;

  // Región inicial: foco pedido por el padre, luego GPS real, nunca “primera zona guardada”
  const initialRegion = useMemo(() => {
    if (focusCoords) {
      return {
        latitude: focusCoords.latitude,
        longitude: focusCoords.longitude,
        latitudeDelta: focusCoords.latitudeDelta ?? USER_ZOOM_DELTA,
        longitudeDelta: focusCoords.longitudeDelta ?? USER_ZOOM_DELTA,
      };
    }
    if (userLocation) {
      return mapRegionForLatLng(userLocation.latitude, userLocation.longitude, USER_ZOOM_DELTA);
    }
    const last = getLastKnownCoords();
    if (last) {
      return mapRegionForLatLng(last.lat, last.lng, USER_ZOOM_DELTA);
    }
    return DOMINICAN_REPUBLIC;
  }, []);

  const userLocationRef = useRef(userLocation);
  useEffect(() => {
    userLocationRef.current = userLocation;
  }, [userLocation]);

  const liveGpsRef = useRef<{ latitude: number; longitude: number } | null>(
    userLocation,
  );
  const lastLocationEmitRef = useRef(0);
  const onUserLocationUpdateRef = useRef(onUserLocationUpdate);
  useEffect(() => {
    onUserLocationUpdateRef.current = onUserLocationUpdate;
  }, [onUserLocationUpdate]);

  const savedZonesRef = useRef(savedZones);
  useEffect(() => {
    savedZonesRef.current = savedZones;
  }, [savedZones]);

  // GPS propio (expo-location): el nativo de Maps se apaga para poder escalar el punto
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;

    const emitThrottled = (latitude: number, longitude: number) => {
      const next = { latitude, longitude };
      liveGpsRef.current = next;
      setMapUserLocation(next);

      // Si el mapa no tiene zona enfocada, no hay zonas guardadas, y aún no se ha centrado en el usuario, enfocar su GPS
      if (
        !hasCenteredRef.current &&
        !focusCoords &&
        (savedZonesRef.current?.length ?? 0) === 0 &&
        mapRef.current
      ) {
        hasCenteredRef.current = true;
        mapRef.current.animateToRegion(
          mapRegionForLatLng(latitude, longitude, USER_ZOOM_DELTA),
          500,
        );
      }

      const now = Date.now();
      if (now - lastLocationEmitRef.current < 1500) return;
      lastLocationEmitRef.current = now;
      onUserLocationUpdateRef.current?.(latitude, longitude);
    };

    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== 'granted' || cancelled) return;
        const last = await Location.getLastKnownPositionAsync();
        if (last && !cancelled) {
          emitThrottled(last.coords.latitude, last.coords.longitude);
        }
        sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            distanceInterval: 12,
            timeInterval: 2000,
          },
          (loc) => {
            if (cancelled) return;
            emitThrottled(loc.coords.latitude, loc.coords.longitude);
          },
        );
      } catch {
        /* permiso / OEM */
      }
    })();

    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, []);

  const resolveUserMapRegion = useCallback(async () => {
    if (userLocationRef.current) {
      return mapRegionForLatLng(
        userLocationRef.current.latitude,
        userLocationRef.current.longitude,
        USER_ZOOM_DELTA,
      );
    }
    if (liveGpsRef.current) {
      return mapRegionForLatLng(
        liveGpsRef.current.latitude,
        liveGpsRef.current.longitude,
        USER_ZOOM_DELTA,
      );
    }
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') return null;

      const location =
        (await Location.getLastKnownPositionAsync()) ||
        (await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }));

      if (!location) return null;

      const { latitude, longitude } = location.coords;
      return mapRegionForLatLng(latitude, longitude, USER_ZOOM_DELTA);
    } catch {
      return null;
    }
  }, []);

  const animateToUserLocation = useCallback(
    async (duration = 500) => {
      const region = await resolveUserMapRegion();
      if (region && mapRef.current) {
        mapRef.current.animateToRegion(region, duration);
      }
    },
    [resolveUserMapRegion],
  );

  const [currentRegion, setCurrentRegion] = useState(initialRegion);
  const { grids: liveGrids, loading: gridsLoading, refetch } = useGridStatus(currentRegion);

  /** Semilla de zona + viewport vivo, sin duplicar el mismo h3. */
  const grids = useMemo(() => {
    if (!seedGrids || seedGrids.length === 0) return liveGrids;
    const byHex = new Map<string, any>();
    for (const g of seedGrids) {
      if (g?.h3_index) byHex.set(String(g.h3_index).toLowerCase(), g);
    }
    for (const g of liveGrids) {
      if (g?.h3_index) byHex.set(String(g.h3_index).toLowerCase(), g);
    }
    return Array.from(byHex.values());
  }, [liveGrids, seedGrids]);

  const delta = currentRegion.latitudeDelta;
  /** Mutuamente excluyentes: NUNCA hexágono + rayo a la vez. */
  const showHexPolygons = delta <= HEX_TO_PIN_DELTA;
  const showActivityPins = !showHexPolygons;
  const isFarZoom = showActivityPins;

  /**
   * Casitas verdes: zoom cercano, y solo si NO estás encima de esa zona
   * (ahí basta el punto azul del GPS).
   */
  const showSavedZoneHomes = delta <= HEX_TO_PIN_DELTA * 1.5; // ~0.12
  const visibleSavedZones = useMemo(() => {
    if (!showSavedZoneHomes) return [];
    const gps = mapUserLocation ?? userLocation;
    return savedZones
      .map((z) => ({
        ...z,
        lat: Number(z.lat),
        lng: Number(z.lng),
      }))
      .filter((z) => {
        if (!Number.isFinite(z.lat) || !Number.isFinite(z.lng)) return false;
        if (!gps) return true;
        return (
          metersBetween(gps.latitude, gps.longitude, z.lat, z.lng) >=
          HIDE_HOME_NEAR_GPS_M
        );
      });
  }, [savedZones, showSavedZoneHomes, mapUserLocation, userLocation]);

  // Android: custom Markers a menudo no pintan con tracksViewChanges=false
  // al montar. Pulsamos true unos ms y luego lo apagamos.
  const [trackZoneMarkers, setTrackZoneMarkers] = useState(true);
  useEffect(() => {
    if (visibleSavedZones.length === 0) return;
    setTrackZoneMarkers(true);
    const t = setTimeout(() => setTrackZoneMarkers(false), 800);
    return () => clearTimeout(t);
  }, [visibleSavedZones.length, showSavedZoneHomes, delta]);

  const visibleActivityGrids = useMemo(() => {
    return grids.filter((grid) => {
      if (grid.status === 'RESTORED' && userGridStatus === 'STABLE') {
        return false;
      }
      // Si ya pintamos el hex personal de ESA celda, no duplicar el del servidor
      if (showUserHex && isSameH3Cell(grid.h3_index, userHex)) return false;
      // Si ya pintamos el hex del target activo de ESA celda, no duplicar el del servidor
      if (showTargetHex && targetHex && isSameH3Cell(grid.h3_index, targetHex)) return false;
      return true;
    });
  }, [grids, userGridStatus, userHex, showUserHex, targetHex, showTargetHex]);

  /** Evita parpadeo vacío mientras el viewport refetch al hacer zoom. */
  const cachedPinsRef = useRef<ActivityPin[]>([]);

  const userActivityStatus = userGridStatus ?? null;
  const showTargetActivityPin =
    showTargetHex &&
    !!targetHex &&
    isActivityPinStatus(targetGridStatus);

  const showGpsActivityPin =
    !targetIsGps &&
    showUserHex &&
    !!displayUserHex &&
    !isSameH3Cell(displayUserHex, targetHex) &&
    isActivityPinStatus(userActivityStatus);

  /**
   * Pines al alejar:
   * - Tu apagón: en el GPS (así no se ve “retirado” del punto azul).
   * - Otros hex: centro H3 real.
   * El punto GPS nativo/custom se oculta en este zoom (abajo).
   */
  const activityPins = useMemo(() => {
    const pins: ActivityPin[] = [];

    // Pin de la zona activa seleccionada
    if (showTargetActivityPin && targetHex) {
      try {
        const center = getH3CellCenter(targetHex);
        const anchor = targetIsGps && liveGpsCoords ? liveGpsCoords : center;
        pins.push({
          key: `activity-target-${targetHex}`,
          latitude: anchor.latitude,
          longitude: anchor.longitude,
          status: targetGridStatus!,
          zIndex: 15,
          count: 1,
        });
      } catch {
        /* ignore */
      }
    }

    // Pin del GPS físico si es independiente del target
    if (showGpsActivityPin && displayUserHex) {
      try {
        const center = getH3CellCenter(displayUserHex);
        const anchor = liveGpsCoords ?? center;
        pins.push({
          key: `activity-user-${displayUserHex}`,
          latitude: anchor.latitude,
          longitude: anchor.longitude,
          status: userActivityStatus!,
          zIndex: 10,
          count: 1,
        });
      } catch {
        /* ignore */
      }
    }

    for (const grid of visibleActivityGrids) {
      if (!isActivityPinStatus(grid.status)) continue;
      if (showTargetActivityPin && targetHex && isSameH3Cell(grid.h3_index, targetHex)) continue;
      if (showUserHex && displayUserHex && isSameH3Cell(grid.h3_index, displayUserHex)) continue;

      try {
        const isMyCell = isSameH3Cell(grid.h3_index, userHex);
        const isMyReport =
          !!reportHex && isSameH3Cell(grid.h3_index, reportHex);
        // Tu celda GPS o tu episodio: pin encima de ti. Otros hex: centro H3.
        const center =
          (isMyCell || isMyReport) && liveGpsCoords
            ? liveGpsCoords
            : getH3CellCenter(grid.h3_index);
        pins.push({
          key: `activity-${grid.h3_index}`,
          latitude: center.latitude,
          longitude: center.longitude,
          status: grid.status,
          zIndex: isMyCell || isMyReport ? 10 : 9,
          count: 1,
        });
      } catch {
        /* ignore bad hex */
      }
    }

    let next = pins;
    if (pins.length > 0) {
      next = clusterActivityPins(pins, delta);
      cachedPinsRef.current = next;
      return next;
    }

    // Durante refetch al alejar, conservar últimos pines un momento
    if (showActivityPins && gridsLoading && cachedPinsRef.current.length > 0) {
      return cachedPinsRef.current;
    }

    // Sin actividad: limpiar (evita rayo fantasma de un episodio anterior)
    cachedPinsRef.current = [];
    return next;
  }, [
    showTargetActivityPin,
    targetHex,
    targetGridStatus,
    targetIsGps,
    showGpsActivityPin,
    displayUserHex,
    userHex,
    reportHex,
    userActivityStatus,
    showUserHex,
    visibleActivityGrids,
    showActivityPins,
    gridsLoading,
    delta,
    liveGpsCoords?.latitude,
    liveGpsCoords?.longitude,
  ]);

  /**
   * Mientras se vean hexágonos: hex personal anclado al GPS + punto GPS.
   * Si apagamos centerOn a mitad de zoom, el hex “salta abajo” (centro H3 real).
   * Al pasar a pines (más lejos), el ⚡ queda en tu GPS.
   */
  const showGpsDot = showHexPolygons && !!liveGpsCoords;
  const userHexCenterOn = useMemo(() => {
    if (!showHexPolygons || !liveGpsCoords) return null;
    return {
      latitude: Math.round(liveGpsCoords.latitude * 1e5) / 1e5,
      longitude: Math.round(liveGpsCoords.longitude * 1e5) / 1e5,
    };
  }, [
    showHexPolygons,
    liveGpsCoords?.latitude,
    liveGpsCoords?.longitude,
  ]);

  /** Radio en METROS (escala con el mapa; no es un Marker de píxeles). */
  const gpsRadiusM = useMemo(() => {
    if (delta <= 0.015) return 10;
    if (delta <= 0.025) return 16;
    if (delta <= 0.04) return 24;
    if (delta <= 0.06) return 36;
    return 48;
  }, [delta]);

  // El tamaño por pin se calcula en el map (clusters un poco más grandes)

  useEffect(() => {
    onGridsChange?.(grids);
  }, [grids]);

  // 0. "Despertar" el mapa en Android al volver del background
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextStatus: AppStateStatus) => {
      if (nextStatus === 'active') {
        // Refrescar data
        refetch();
        
        if (mapRef.current) {
          // Opción A: Micro-movimiento invisible para despertar OpenGL sin parpadeos
          mapRef.current.animateToRegion({
            ...currentRegion,
            latitude: currentRegion.latitude + 0.000001,
          }, 1);
        }
      }
    });
    return () => subscription.remove();
  }, [refetch, currentRegion]);

  // Escuchar cambios en focusCoords desde el padre
  useEffect(() => {
    if (isMapReady && focusCoords && mapRef.current) {
      hasCenteredRef.current = true;
      mapRef.current.animateToRegion({
        latitude: focusCoords.latitude,
        longitude: focusCoords.longitude,
        latitudeDelta: focusCoords.latitudeDelta ?? USER_ZOOM_DELTA,
        longitudeDelta: focusCoords.longitudeDelta ?? USER_ZOOM_DELTA,
      }, 500);
    } else if (isMapReady && focusCoords === null && hasCenteredRef.current) {
      // Si el padre envía null y ya nos habíamos movido (hasCenteredRef es true), 
      // volvemos a la ubicación del usuario
      handleInternalRecenter();
    }
  }, [focusCoords, isMapReady]);

  // Solo hexágonos H3 (grid_status). Los círculos legacy (active_outages) duplicaban el mapa.
  useEffect(() => {
    onVisibleOutagesChange?.(grids.length);
  }, [grids.length, onVisibleOutagesChange]);

  useEffect(() => {
    if (!isMapReady) return;

    // 1. Revisar si hay navegación pendiente desde una notificación (Cold Start)
    const {
      globalPendingNavigation,
      clearGlobalPendingNavigation,
    } = require('@/app/_layout') as {
      globalPendingNavigation: { lat: number; lng: number } | null;
      clearGlobalPendingNavigation: () => void;
    };
    if (globalPendingNavigation && mapRef.current) {
      const pending = globalPendingNavigation;
      hasCenteredRef.current = true; // Evitar que el GPS lo sobreescriba
      setTimeout(() => {
        mapRef.current?.animateToRegion({
          latitude: pending.lat,
          longitude: pending.lng,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }, 500);
        // Limpiar via setter: Hermes no permite asignar al export let.
        clearGlobalPendingNavigation();
      }, 500);
    }

    // 2. Escuchar eventos de notificación mientras la app ya está abierta
    const sub = DeviceEventEmitter.addListener('focus_map_on_outage', (coords: { lat: number, lng: number }) => {
      if (mapRef.current) {
        hasCenteredRef.current = true; // Detener centrado automático de GPS si el usuario interactúa
        mapRef.current.animateToRegion({
          latitude: coords.lat,
          longitude: coords.lng,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }, 500);
      }
    });

    const centerOnUser = async () => {
      // Si el padre ya pidió un foco (zona o GPS), no pelear con él.
      if (hasCenteredRef.current || focusCoords) {
        return;
      }

      const region = await resolveUserMapRegion();
      if (region && !hasCenteredRef.current && !focusCoords && mapRef.current) {
        hasCenteredRef.current = true;
        mapRef.current?.animateToRegion(region, 500);
      }
    };

    centerOnUser();

    return () => {
      sub.remove();
    };
  }, [isMapReady, focusCoords, resolveUserMapRegion]);

  // Cuando llega la ubicación del usuario, centrar el mapa en el GPS si no hay foco de zona
  const prevUserLocationRef = useRef<{ latitude: number; longitude: number } | null>(
    null,
  );
  useEffect(() => {
    if (!isMapReady || !userLocation || focusCoords) return;
    if (prevUserLocationRef.current === null || !hasCenteredRef.current) {
      hasCenteredRef.current = true;
      animateToUserLocation(500);
    }
    prevUserLocationRef.current = userLocation;
  }, [userLocation, isMapReady, focusCoords, animateToUserLocation]);

  const handleInternalRecenter = async () => {
    await animateToUserLocation(500);
  };

  const handleRecenterPress = () => {
    handleInternalRecenter();
    onRecenter?.();
  };

  return (
    <View
      style={StyleSheet.absoluteFill}
      onTouchStart={() => onMapInteractionStart?.()}
      onTouchEnd={() => onMapInteractionEnd?.()}
      onTouchCancel={() => onMapInteractionEnd?.()}
    >
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        mapType="standard"
        customMapStyle={darkMapStyle}
        showsBuildings={false}
        // GPS nativo de Google Maps: visible en modo hexágonos; se apaga si se aleja al nivel de pines de todo el país
        showsUserLocation={showHexPolygons}
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        maxZoomLevel={MAP_MAX_ZOOM}
        onPanDrag={() => onMapInteractionStart?.()}
        onMapReady={() => {
          setIsMapReady(true);
          if (focusCoords && mapRef.current) {
            hasCenteredRef.current = true;
            mapRef.current.animateToRegion(
              {
                latitude: focusCoords.latitude,
                longitude: focusCoords.longitude,
                latitudeDelta: focusCoords.latitudeDelta ?? USER_ZOOM_DELTA,
                longitudeDelta: focusCoords.longitudeDelta ?? USER_ZOOM_DELTA,
              },
              500,
            );
            return;
          }
          // Sin foco explícito: GPS real (aunque existan zonas guardadas)
          const last = getLastKnownCoords();
          const coords =
            liveGpsRef.current ||
            (userLocationRef.current ? userLocationRef.current : null) ||
            (last ? { latitude: last.lat, longitude: last.lng } : null);
          if (coords && mapRef.current) {
            hasCenteredRef.current = true;
            mapRef.current.animateToRegion(
              mapRegionForLatLng(coords.latitude, coords.longitude, USER_ZOOM_DELTA),
              500,
            );
          }
        }}
        onRegionChangeComplete={(region) => {
          setCurrentRegion(region);
          onRegionChangeComplete?.({
            latitude: region.latitude,
            longitude: region.longitude,
          });
          onMapInteractionEnd?.();
        }}
      >
        {/* Casitas originales: verde + home. Solo zoom cercano; se ocultan al alejar. */}
        {visibleSavedZones.map((zone) => (
          <Marker
            key={`zone-${zone.id}`}
            coordinate={{ latitude: zone.lat, longitude: zone.lng }}
            title={zone.name}
            anchor={{ x: 0.5, y: 0.5 }}
            zIndex={5}
            tracksViewChanges={Platform.OS === 'android' ? true : trackZoneMarkers}
            style={Platform.OS === 'android' ? { width: 36, height: 36 } : undefined}
          >
            <View style={styles.zoneMarkerContainer} collapsable={false}>
              <View style={styles.zoneMarkerInner} collapsable={false}>
                <Ionicons name="home" size={14} color="#ffffff" />
              </View>
            </View>
          </Marker>
        ))}

        {/* Cerca: hexágonos. Lejos: pines / clusters con número (estilo Waze). */}
        {showActivityPins &&
          activityPins.map((pin) => (
            <ActivityMapPin
              key={pin.key}
              pin={pin}
              size={pinSizeForDelta(delta, pin.count > 1)}
            />
          ))}

        {/* 1. Hexágono de la zona activa seleccionada (GPS o Zona Guardada) — inmediato y sincronizado con la tarjeta */}
        {showHexPolygons && showTargetHex && targetHex ? (
          <H3Hexagon
            key={`target-hex-${targetHex}-${targetGridStatus}`}
            h3Index={targetHex}
            status={targetGridStatus ?? 'STABLE'}
            variant={targetIsGps ? 'user' : 'outage'}
            centerOn={targetIsGps ? userHexCenterOn : undefined}
          />
        ) : null}

        {/* 2. Hexágono personal del GPS (si estás viendo una zona guardada y en tu GPS también hay reporte propio) */}
        {showHexPolygons && !targetIsGps && showUserHex && displayUserHex && !isSameH3Cell(displayUserHex, targetHex) ? (
          <H3Hexagon
            key={`user-hex-${displayUserHex}`}
            h3Index={displayUserHex}
            status={userGridStatus ?? 'STABLE'}
            variant="user"
            centerOn={userHexCenterOn}
          />
        ) : null}

        {/* 3. Hexágonos del mapa general / vecinos */}
        {showHexPolygons &&
          visibleActivityGrids.map((grid) => (
            <H3Hexagon
              key={grid.h3_index}
              h3Index={grid.h3_index}
              status={grid.status}
              variant="outage"
            />
          ))}

      </MapView>

      <View style={styles.recenterContainer}>
        <Ionicons 
          name="locate" 
          size={24} 
          color="#ffffff" 
          onPress={handleRecenterPress}
          style={styles.recenterIcon}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  recenterContainer: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    borderRadius: 30,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 10,
  },
  recenterIcon: {
    opacity: 0.9,
  },
  zoneMarkerContainer: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoneMarkerInner: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: LuzRD.success,
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.3,
          shadowRadius: 3,
        }
      : { elevation: 4 }),
  },
});
