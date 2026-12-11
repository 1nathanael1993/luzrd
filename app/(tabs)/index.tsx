import { MapLegend } from "@/components/MapLegend";
import { OutageMap } from "@/components/OutageMap";
import { SeFueButton } from "@/components/SeFueButton";
import { LuzRD } from "@/constants/Colors";
import { useActiveOutages } from "@/hooks/useActiveOutages";
import { useAppConfig } from "@/hooks/useAppConfig";
import { useTrustScore } from "@/hooks/useTrustScore";
import { useCommunityLinks } from "@/hooks/useCommunityLinks";
import useSavedZones, {
  getCachedSavedZones,
  getCachedDefaultZoneId,
  DEFAULT_ZONE_STORAGE_KEY,
} from "@/hooks/useUserSavedZones";
import { useZoneStatus } from "@/hooks/useZoneStatus";
import {
  getLastKnownCoords,
  setLastKnownCoords,
} from "@/lib/lastKnownLocation";
import { supabase } from "@/lib/supabase";
import { updateProfileLocation } from "@/services/zoneStatus";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { OnboardingModal } from "@/components/OnboardingModal";
import {
  getH3CellCenter,
  latLngToUserHex,
  regionFittingPoints,
} from "@/lib/h3-grid";
import { useFocusEffect, useRouter } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  DeviceEventEmitter,
  Dimensions,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  HiddenMaintenanceChip,
  UpcomingMaintenanceCard,
} from "@/components/UpcomingMaintenanceCard";
import { useUpcomingMaintenance } from "@/hooks/useUpcomingMaintenance";
import { useOfflineQueueBadge } from "@/hooks/useOfflineQueueCount";
import { useIsOffline } from "@/hooks/useIsOffline";
import {
  useUserGridCell,
  getCachedGridCell,
  setCachedGridCell,
} from "@/hooks/useUserGridCell";
import { OFFLINE_BANNER } from "@/constants/OfflineMessages";
import { IDENTITY_SETTLED_EVENT } from "@/services/sessionReady";
import { getLocalSessionUserId } from "@/services/reports";
import { readLocalVote, LOCAL_VOTE_UPDATED_EVENT, type LocalVoteStatus } from "@/services/localVoteState";
import { fetchDeviceHexVoteStateWithRetry } from "@/services/deviceVoteState";
import {
  syncMiZonaWidgetFromApp,
  type WidgetZoneKind,
} from "@/services/miZonaWidget";
import {
  consumeWidgetReportHint,
  WIDGET_REPORT_HINT_EVENT,
  type WidgetReportHint,
} from "@/services/widgetReportBridge";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

interface MonthlyImpact {
  total_minutes: number;
  total_hours: number;
}

interface Prediction {
  time: string;
  isFallback: boolean;
}

type BannerKind =
  | "loading"
  | "stable"
  | "active"
  | "resolving"
  | "restored"
  | "local_has_power"
  | "unstable"
  | "conflict"
  | "pending"
  | "nearby_pending";

/** Tope de arranque: no dejar el banner GPS en «Buscando…» indefinidamente. */
const VOTE_HYDRATION_TIMEOUT_MS = 8_000;

export default function HybridScreen() {
  const { config } = useAppConfig();
  const {
    outages,
    loading: outagesLoading,
    error,
    refetch: refetchOutages,
  } = useActiveOutages();
  const { trustScore } = useTrustScore(); // Pre-cargar para que en "Más" salga instantáneo
  useCommunityLinks(); // Pre-cargar Comunidad (WhatsApp) para "Más"
  const lastKnown = getLastKnownCoords();
  const [currentLat, setCurrentLat] = useState<number | null>(
    lastKnown?.lat ?? null,
  );
  const [currentLng, setCurrentLng] = useState<number | null>(
    lastKnown?.lng ?? null,
  );
  const [userId, setUserId] = useState<string | null>(null);
  const [monthlyImpact, setMonthlyImpact] = useState<MonthlyImpact | null>(
    null,
  );
  const [prediction, setPrediction] = useState<Prediction>({
    time: "Calculando...",
    isFallback: false,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [pageScrollEnabled, setPageScrollEnabled] = useState(true);
  const [isInRD, setIsInRD] = useState<boolean | null>(lastKnown ? true : null);
  const scrollRef = useRef<ScrollView>(null);
  const mapContainerRef = useRef<View>(null);

  const initialCachedDefaultId = getCachedDefaultZoneId();
  // Arranque en GPS (no en la primera zona guardada / Casa)

  const { zone, loading: zoneLoading } = useZoneStatus(
    currentLat,
    currentLng,
    true,
  );
  const {
    zones: savedZones,
    loading: zonesLoading,
    refetch: refetchZones,
  } = useSavedZones();
  const [mapFocusCoords, setMapFocusCoords] = useState<{
    latitude: number;
    longitude: number;
    latitudeDelta?: number;
    longitudeDelta?: number;
  } | null>(() =>
    lastKnown
      ? { latitude: lastKnown.lat, longitude: lastKnown.lng }
      : null,
  );
  const [visibleOutagesCount, setVisibleOutagesCount] = useState(0);
  const [mapGrids, setMapGrids] = useState<any[]>([]); // Sincroniza desde el Mapa
  const queueBadge = useOfflineQueueBadge();
  const isOffline = useIsOffline();
  const [defaultZoneId, setDefaultZoneId] = useState<string | null>(
    () => initialCachedDefaultId,
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const selectHomeContext = useCallback((id: string | null) => {
    setSelectedZoneId(id);
  }, []);
  const autoFocusedZoneIdRef = useRef<string | null>(null);
  const userOverrideFocusRef = useRef(false);
  const lastNearbyFitKeyRef = useRef<string | null>(null);
  const router = useRouter();

  // Ordenar zonas para que la principal aparezca primero
  const sortedZones = useMemo(() => {
    if (!defaultZoneId) return savedZones;
    return [...savedZones].sort((a, b) => (a.id === defaultZoneId ? -1 : b.id === defaultZoneId ? 1 : 0));
  }, [savedZones, defaultZoneId]);

  // UX Feedback Local (rehidratado desde AsyncStorage al cold start)
  const [isLocalOutagePending, setIsLocalOutagePending] = useState(false);
  /** Voto SIN_LUZ abierto en servidor por device_hash (sobrevive reinstalar). */
  const [hasDeviceOpenSinLuz, setHasDeviceOpenSinLuz] = useState(false);
  /** Evita flash verde "Estable" antes de consultar device_hash / AsyncStorage. */
  const [voteHydrationComplete, setVoteHydrationComplete] = useState(false);
  /**
   * Tope local si get_user_grid_cell se cuelga: el banner deja de bloquearse
   * y muestra STABLE mientras el fetch sigue en background.
   */
  const [gridLoadTimedOut, setGridLoadTimedOut] = useState(false);
  /**
   * Al cambiar de zona guardada: no pintar verde/azul hasta tener celda +
   * alrededores frescos. Evita el flash «Sin reportes» → «Reporte cerca».
   */
  const [savedZoneReady, setSavedZoneReady] = useState(true);
  /** Grids del sondeo alrededor de la zona activa (banner + mapa a la vez). */
  const [zoneProbeGrids, setZoneProbeGrids] = useState<any[] | null>(null);
  const zoneProbeGenRef = useRef(0);
  /** Voto manual local del usuario (SIN_LUZ / CON_LUZ) para personalizar banner y hex. */
  const [userLocalVote, setUserLocalVote] = useState<LocalVoteStatus | null>(
    null,
  );
  /**
   * Hex del episodio SIN abierto (pendingSinEpisode).
   * Congelado mientras el apagón no cierre: NO se limpia al moverte a otra celda.
   */
  const [reportHex, setReportHex] = useState<string | null>(null);
  /** Hex “estable” para UI de reportero (evita jitter 1–2s en el borde de la celda). */
  const [uiUserHex, setUiUserHex] = useState<string | null>(null);
  /** Fuerza releer el episodio SIN pendiente tras un reporte (incluido REMOTE). */
  const [episodeSyncTick, setEpisodeSyncTick] = useState(0);
  /** El episodio de `reportHex` vino de un voto a distancia, no de tu GPS. */
  const [reportHexRemote, setReportHexRemote] = useState(false);
  /**
   * Voto de ESTE dispositivo en el hex de la zona guardada activa, según el
   * servidor. Hace falta porque marcar «volvió» borra el episodio pendiente:
   * sin este dato la zona se queda sin memoria del voto y vuelve a preguntar
   * «¿hay luz o no?» a quien acaba de contestar. `get_device_hex_vote_state`
   * ya acota `last_status` a 12 h, así que no revive votos viejos.
   */
  const [targetVote, setTargetVote] = useState<{
    hex: string;
    lastStatus: "SIN_LUZ" | "CON_LUZ" | null;
    lastAt: number | null;
    openSinLuz: boolean;
  } | null>(null);
  const voteFetchGenRef = useRef(0);
  const targetVoteGenRef = useRef(0);

  const applyWidgetReportHint = useCallback((hint: WidgetReportHint) => {
    if (hint.status === "SIN_LUZ") {
      setUserLocalVote("SIN_LUZ");
      setIsLocalOutagePending(true);
      setHasDeviceOpenSinLuz(true);
      if (hint.h3Index) setReportHex(hint.h3Index);
    } else {
      setUserLocalVote("CON_LUZ");
      setIsLocalOutagePending(false);
      setHasDeviceOpenSinLuz(false);
      setReportHex(null);
    }
    setVoteHydrationComplete(true);
  }, []);

  // Cargar / refrescar hex del episodio pendiente
  useEffect(() => {
    let mounted = true;
    (async () => {
      const { getPendingSinEpisode } = await import(
        "@/services/pendingSinEpisode"
      );
      const pending = await getPendingSinEpisode();
      if (!mounted) return;
      if (pending?.h3_index) {
        setReportHex(pending.h3_index);
        setReportHexRemote(pending.remote === true);
      } else if (!isLocalOutagePending && !hasDeviceOpenSinLuz) {
        setReportHex(null);
        setReportHexRemote(false);
      }
    })();
    return () => {
      mounted = false;
    };
    // episodeSyncTick: un voto REMOTO no toca isLocalOutagePending (solo aplica
    // al objetivo GPS), así que sin este tick el episodio de la zona guardada
    // no se releía y la app seguía ofreciendo «Sin luz en X» tras votarlo.
  }, [isLocalOutagePending, hasDeviceOpenSinLuz, userLocalVote, episodeSyncTick]);

  // Hint del widget: evita flash «RASTREANDO...» al volver al mapa
  useEffect(() => {
    const hint = consumeWidgetReportHint();
    if (hint) applyWidgetReportHint(hint);
    const sub = DeviceEventEmitter.addListener(
      WIDGET_REPORT_HINT_EVENT,
      (next: WidgetReportHint) => applyWidgetReportHint(next),
    );
    return () => sub.remove();
  }, [applyWidgetReportHint]);

  /**
   * Fail-open de arranque: try/finally + tope de 8s. Si auth/RPC se cuelgan,
   * el banner pasa a un estado usable en vez de quedarse en «Buscando…».
   */
  useEffect(() => {
    let mounted = true;
    const hydrateFromCache = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!mounted) return;
        // Sin sesión: igual liberamos el banner. El efecto de userHex
        // reintentará cuando haya GPS; no podemos quedarnos en loading.
        if (!user?.id) return;
        const vote = await readLocalVote(user.id);
        if (vote && mounted) {
          setUserLocalVote(vote.status);
          // Optimistic: si hay SIN local, no dejar el banner en «Rastreando»
          if (vote.status === "SIN_LUZ") {
            setIsLocalOutagePending(true);
          }
        }
      } catch (e) {
        if (__DEV__) console.warn("[voteHydration] cache", e);
      } finally {
        if (mounted) setVoteHydrationComplete(true);
      }
    };
    void hydrateFromCache();
    return () => {
      mounted = false;
    };
  }, []);

  // Cinturón de seguridad: si la red/auth se cuelga, salimos del gris.
  useEffect(() => {
    if (voteHydrationComplete) return;
    const t = setTimeout(() => {
      setVoteHydrationComplete(true);
    }, VOTE_HYDRATION_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [voteHydrationComplete]);

  // Sincronizar si el voto llegó desde una notificación push (vecino confirmó)
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      LOCAL_VOTE_UPDATED_EVENT,
      (vote: { status: "SIN_LUZ" | "CON_LUZ" }) => {
        setUserLocalVote(vote.status);
        if (vote.status === "SIN_LUZ") {
          setIsLocalOutagePending(true);
          setHasDeviceOpenSinLuz(true);
        } else {
          setIsLocalOutagePending(false);
          setHasDeviceOpenSinLuz(false);
        }
      },
    );
    return () => sub.remove();
  }, []);

  // Onboarding
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const onboardingShownRef = useRef(false);

  useEffect(() => {
    if (
      !zonesLoading &&
      savedZones.length === 0 &&
      !onboardingShownRef.current
    ) {
      // Pequeño delay para que no aparezca de golpe al cargar
      const timer = setTimeout(() => {
        setOnboardingVisible(true);
        onboardingShownRef.current = true;
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [zonesLoading, savedZones.length]);

  const haversineMeters = useCallback(
    (lat1: number, lon1: number, lat2: number, lon2: number) => {
      const R = 6371000;
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
          Math.cos(toRad(lat2)) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    },
    [],
  );

  const userHex = useMemo(() => {
    if (currentLat == null || currentLng == null) return null;
    try {
      return latLngToUserHex(currentLat, currentLng);
    } catch {
      return null;
    }
  }, [currentLat, currentLng]);

  // Contexto Activo Unificado (GPS actual o Zona Guardada seleccionada)
  const activeTarget = useMemo(() => {
    if (selectedZoneId !== null && savedZones.length > 0) {
      const found = savedZones.find((z) => z.id === selectedZoneId);
      if (
        found &&
        Number.isFinite(Number(found.lat)) &&
        Number.isFinite(Number(found.lng))
      ) {
        const lat = Number(found.lat);
        const lng = Number(found.lng);
        let hex: string | null = null;
        try {
          hex = latLngToUserHex(lat, lng);
        } catch {}
        return {
          isGps: false,
          id: found.id,
          name: found.name,
          lat,
          lng,
          hex,
        };
      }
    }
    return {
      isGps: true,
      id: null,
      name: "Tu sector",
      lat: currentLat,
      lng: currentLng,
      hex: userHex,
    };
  }, [selectedZoneId, savedZones, currentLat, currentLng, userHex]);

  const {
    next: nextMaintenance,
    hidden: hiddenMaintenance,
    refetch: refetchMaintenance,
    dismiss: dismissMaintenance,
    restore: restoreMaintenance,
  } = useUpcomingMaintenance(activeTarget.lat, activeTarget.lng);

  // Debounce al SALIR del hex de reporte (evita arbolito por jitter GPS)
  useEffect(() => {
    if (!userHex) {
      setUiUserHex(null);
      return;
    }
    const report = reportHex?.toLowerCase() ?? null;
    const live = userHex.toLowerCase();
    if (!report || live === report) {
      setUiUserHex(userHex);
      return;
    }
    const t = setTimeout(() => setUiUserHex(userHex), 2200);
    return () => clearTimeout(t);
  }, [userHex, reportHex]);

  // Tras GPS/hex: fuente de verdad = servidor sobre el HEX DEL EPISODIO (o el actual).
  // Nunca borrar un SIN abierto solo porque el GPS cruzó a otra celda.
  useEffect(() => {
    if (!userHex) return;
    let mounted = true;
    const gen = ++voteFetchGenRef.current;
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!mounted || gen !== voteFetchGenRef.current) return;
        // Sin usuario: liberar banner; no hay device_hash que consultar aún.
        if (!user?.id) return;

        const { getPendingSinEpisode, clearPendingSinEpisode } = await import(
          "@/services/pendingSinEpisode"
        );
        const pending = await getPendingSinEpisode();
        if (!mounted || gen !== voteFetchGenRef.current) return;

        const episodeHex = pending?.h3_index ?? null;
        if (episodeHex) {
          setReportHex((prev) =>
            prev?.toLowerCase() === episodeHex.toLowerCase() ? prev : episodeHex,
          );
          setReportHexRemote(pending?.remote === true);
        }

        // Voto a distancia en otra zona: no es tu apagón local. Se calcula del
        // `pending` recién leído, no del estado, que aún no se ha propagado.
        const remoteElsewhere =
          pending?.remote === true &&
          episodeHex != null &&
          episodeHex.toLowerCase() !== userHex.toLowerCase();

        // Consultar el hex del episodio si existe; si no, el GPS actual
        const queryHex = episodeHex ?? userHex;
        const deviceState = await fetchDeviceHexVoteStateWithRetry(queryHex);
        if (!mounted || gen !== voteFetchGenRef.current) return;

        if (!deviceState) {
          if (
            pending &&
            !remoteElsewhere &&
            pending.h3_index.toLowerCase() === queryHex.toLowerCase()
          ) {
            setHasDeviceOpenSinLuz(true);
            setIsLocalOutagePending(true);
            setUserLocalVote("SIN_LUZ");
          }
          return;
        }

        if (deviceState.open_sin_luz) {
          if (!remoteElsewhere) {
            setHasDeviceOpenSinLuz(true);
            setIsLocalOutagePending(true);
            setUserLocalVote("SIN_LUZ");
          }
          setReportHex(queryHex);
        } else {
          const { hasPendingOfflineSinLuz } = await import(
            "@/services/offlineQueue"
          );
          if (await hasPendingOfflineSinLuz()) {
            setIsLocalOutagePending(true);
            const cachedPending = await readLocalVote(user.id);
            if (cachedPending?.status === "SIN_LUZ" && mounted) {
              setUserLocalVote("SIN_LUZ");
            }
          } else if (
            episodeHex &&
            episodeHex.toLowerCase() !== userHex.toLowerCase()
          ) {
            // Fuera del hex del episodio: NO limpiar pending/voto en storage.
            // isReporter usa inReportHex → UI estable + ¡SE FUE!
          } else {
            const { isPendingSinAwaitingSync } = await import(
              "@/services/pendingSinEpisode"
            );
            if (isPendingSinAwaitingSync(pending)) {
              setIsLocalOutagePending(true);
              setUserLocalVote("SIN_LUZ");
              return;
            }
            // En el hex del episodio (o sin episodio) y servidor sin open_sin → cerrar
            if (pending) await clearPendingSinEpisode();
            setReportHex(null);
            setHasDeviceOpenSinLuz(false);
            setIsLocalOutagePending(false);
            const cached = await readLocalVote(user.id);
            if (cached?.status === "SIN_LUZ") {
              const { clearLocalVote } = await import("@/services/localVoteState");
              await clearLocalVote(user.id);
              if (mounted) {
                setUserLocalVote(null);
                DeviceEventEmitter.emit("local_vote_cleared");
              }
            }
          }
        }
      } catch (e) {
        if (__DEV__) console.warn("[voteHydration] device", e);
      } finally {
        // Siempre liberar el banner, aunque auth/RPC fallen o no haya sesión.
        if (mounted && gen === voteFetchGenRef.current) {
          setVoteHydrationComplete(true);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [userHex]);

  // Sin GPS/hex: no hay device_hash que consultar → mostrar estado real
  useEffect(() => {
    if (voteHydrationComplete || userHex) return;
    if (isInRD === null) return;
    setVoteHydrationComplete(true);
  }, [voteHydrationComplete, userHex, isInRD]);

  // Celda H3 de tu GPS actual (para votos locales y reportero)
  const { cell: userGridCell, loading: userGridLoading, refetch: refetchUserGridCell } =
    useUserGridCell(userHex);

  /**
   * Si get_user_grid_cell se cuelga, userGridLoading queda true y el banner
   * nunca sale de «Buscando…». Tras el tope, fallamos abiertos: el status
   * ya usa `?? "STABLE"`, así que se muestra «Sin reportes» y el fetch
   * sigue en background.
   */
  useEffect(() => {
    if (!userGridLoading) {
      setGridLoadTimedOut(false);
      return;
    }
    const t = setTimeout(() => setGridLoadTimedOut(true), VOTE_HYDRATION_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [userGridLoading, userHex]);

  /** Loading de celda solo bloquea el banner mientras no haya pasado el tope. */
  const userGridBlocking =
    userGridLoading && !gridLoadTimedOut && userGridCell == null;

  // Celda H3 del objetivo activo (GPS o Zona Guardada seleccionada)
  const targetHex = activeTarget.hex ?? userHex;
  const { cell: targetGridCell, loading: targetGridLoading, refetch: refetchTargetGridCell } =
    useUserGridCell(targetHex);

  const nearbyPendingRadiusM = Math.max(config.report_radius_m ?? 1000, 1200);

  /**
   * Sondeo al cambiar de zona guardada: celda + alrededores antes de pintar
   * el banner. Así no se ve un frame verde de caché y luego azul.
   */
  useEffect(() => {
    if (activeTarget.isGps || selectedZoneId == null) {
      setSavedZoneReady(true);
      setZoneProbeGrids(null);
      return;
    }
    const lat = activeTarget.lat;
    const lng = activeTarget.lng;
    const hex = activeTarget.hex;
    if (lat == null || lng == null || !hex) {
      setSavedZoneReady(false);
      return;
    }

    const gen = ++zoneProbeGenRef.current;
    setSavedZoneReady(false);
    setZoneProbeGrids(null);

    let cancelled = false;
    const failOpen = setTimeout(() => {
      if (gen === zoneProbeGenRef.current) setSavedZoneReady(true);
    }, VOTE_HYDRATION_TIMEOUT_MS);

    (async () => {
      const norm = hex.toLowerCase().trim();
      try {
        const { data, error } = await (supabase.rpc as any)("get_user_grid_cell", {
          p_h3_index: norm,
        });
        if (!error && data) {
          const row = Array.isArray(data) ? data[0] : data;
          if (row) setCachedGridCell(norm, row);
        }
      } catch {
        // El refetch del hook sigue siendo la red de seguridad.
      }

      // Caja ~radio de "reporte cerca" alrededor del pin.
      const halfLat = nearbyPendingRadiusM / 111_320;
      const cosLat = Math.cos((lat * Math.PI) / 180);
      const halfLng = halfLat / Math.max(0.2, Math.abs(cosLat));
      let probeRows: any[] = [];
      try {
        const { data, error } = await (supabase.rpc as any)(
          "get_grids_in_viewport_v2",
          {
            p_min_lat: lat - halfLat,
            p_max_lat: lat + halfLat,
            p_min_lng: lng - halfLng,
            p_max_lng: lng + halfLng,
          },
        );
        if (!error && Array.isArray(data)) {
          probeRows = data;
        }
      } catch {
        probeRows = [];
      }

      if (cancelled || gen !== zoneProbeGenRef.current) return;

      for (const g of probeRows) {
        if (g?.h3_index && g?.status) {
          setCachedGridCell(String(g.h3_index), {
            h3_index: String(g.h3_index),
            status: g.status,
            sin_luz_count: g.sin_luz_count ?? (g.status === "PENDING" ? 1 : 0),
            con_luz_count: g.con_luz_count ?? 0,
          });
        }
      }
      setZoneProbeGrids(probeRows);
      try {
        await refetchTargetGridCell();
      } catch {
        // ignore
      }
      if (!cancelled && gen === zoneProbeGenRef.current) {
        setSavedZoneReady(true);
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(failOpen);
    };
  }, [
    selectedZoneId,
    activeTarget.isGps,
    activeTarget.lat,
    activeTarget.lng,
    activeTarget.hex,
    nearbyPendingRadiusM,
    refetchTargetGridCell,
  ]);

  const activeCell = activeTarget.isGps ? userGridCell : targetGridCell;
  const activeCellLoading = activeTarget.isGps ? userGridLoading : targetGridLoading;

  // Verificamos si la celda activa pertenece exactamente al targetHex actual (evita flash de celda previa)
  const isTargetCellMatching =
    activeCell != null &&
    targetHex != null &&
    activeCell.h3_index.toLowerCase().trim() === targetHex.toLowerCase().trim();

  // Solo el hex del usuario (independiente del viewport del mapa).
  const userGridStatus = userGridCell?.status ?? "STABLE";
  const userSinLuzCount = userGridCell?.sin_luz_count ?? 0;
  const userConLuzCount = userGridCell?.con_luz_count ?? 0;

  // Estado del objetivo activo (GPS o Zona Guardada)
  const activeGridStatus = isTargetCellMatching ? activeCell.status : null;
  const activeSinLuzCount = isTargetCellMatching ? activeCell.sin_luz_count : 0;
  const activeConLuzCount = isTargetCellMatching ? activeCell.con_luz_count : 0;

  // Pre-cargar en memoria los estados H3 de todas las zonas guardadas para cambio instantáneo 0ms
  useEffect(() => {
    if (savedZones.length === 0) return;
    savedZones.forEach((z) => {
      try {
        const hex = latLngToUserHex(Number(z.lat), Number(z.lng));
        if (hex) {
          const norm = hex.toLowerCase().trim();
          (supabase.rpc as any)("get_user_grid_cell", { p_h3_index: norm })
            .then(({ data, error }: any) => {
              if (!error && data) {
                const row = Array.isArray(data) ? data[0] : data;
                if (row) setCachedGridCell(norm, row);
              }
            })
            .catch(() => {});
        }
      } catch {}
    });
  }, [savedZones]);

  // Almacenar en caché cualquier hex recibido por el mapa
  useEffect(() => {
    if (mapGrids.length === 0) return;
    mapGrids.forEach((g) => {
      if (g.h3_index && g.status) {
        setCachedGridCell(g.h3_index, {
          h3_index: g.h3_index,
          status: g.status,
          sin_luz_count: g.sin_luz_count ?? (g.status === "PENDING" ? 1 : 0),
          con_luz_count: g.con_luz_count ?? 0,
        });
      }
    });
  }, [mapGrids]);

  /** Episodio cerrado: sector en RESTORED con contadores en cero (luz confirmada). */
  const episodeClosed = useMemo(
    () =>
      userGridStatus === "RESTORED" &&
      userSinLuzCount === 0 &&
      userConLuzCount === 0,
    [userGridStatus, userSinLuzCount, userConLuzCount],
  );

  /** Votos mixtos: mayoría sin luz pero alguien reportó CON_LUZ. */
  const isMixedVotesResolving = useMemo(
    () =>
      userSinLuzCount > 0 &&
      userConLuzCount > 0 &&
      userSinLuzCount > userConLuzCount,
    [userSinLuzCount, userConLuzCount],
  );

  /** Colmena uniforme (sin disputas CON_LUZ en el hex). */
  const isColmenaConfirmed = useMemo(
    () =>
      userGridStatus === "ACTIVE" ||
      userGridStatus === "OUTAGE" ||
      (userSinLuzCount >= 2 &&
        userSinLuzCount > userConLuzCount &&
        userConLuzCount === 0),
    [userGridStatus, userSinLuzCount, userConLuzCount],
  );

  /** Zona en transición o disputa (banner/hex, no botones comunitarios por 1 voto). */
  const isColmenaActive = useMemo(
    () =>
      isColmenaConfirmed ||
      userGridStatus === "UNSTABLE" ||
      userGridStatus === "SERVICE_CONFLICT" ||
      userGridStatus === "RESOLVING",
    [isColmenaConfirmed, userGridStatus],
  );

  // Relee el voto propio en la zona guardada al cambiar de objetivo y tras
  // cada reporte (`episodeSyncTick`), que es cuando el servidor ya lo tiene.
  useEffect(() => {
    const hex = activeTarget.isGps ? null : activeTarget.hex?.toLowerCase();
    const gen = ++targetVoteGenRef.current;
    if (!hex) {
      setTargetVote(null);
      return;
    }
    // Limpiar primero: el voto del hex anterior no aplica al nuevo.
    setTargetVote((prev) => (prev?.hex === hex ? prev : null));
    let mounted = true;
    (async () => {
      const state = await fetchDeviceHexVoteStateWithRetry(hex);
      // null = red desconocida. Dejar el estado como está en vez de afirmar
      // que no votaste, que haría reaparecer los dos botones sin razón.
      if (!mounted || gen !== targetVoteGenRef.current || !state) return;
      setTargetVote({
        hex,
        lastStatus: state.last_status,
        lastAt: state.last_at ? Date.parse(state.last_at) : null,
        openSinLuz: state.open_sin_luz,
      });
    })();
    return () => {
      mounted = false;
    };
  }, [activeTarget.isGps, activeTarget.hex, episodeSyncTick]);

  /** Voto propio ya resuelto y correspondiente al hex que se está mirando. */
  const activeTargetVote = useMemo(() => {
    const hex = activeTarget.isGps ? null : activeTarget.hex?.toLowerCase();
    if (!hex || targetVote?.hex !== hex) return null;
    return targetVote;
  }, [activeTarget.isGps, activeTarget.hex, targetVote]);

  /**
   * Este teléfono tiene el episodio SIN abierto en la zona guardada activa.
   * Fuente única: si el banner y los botones lo calcularan por separado,
   * volverían a desincronizarse.
   *
   * El episodio local vale como respuesta optimista mientras responde la red;
   * `openSinLuz` del servidor cubre el caso de reinstalar o cambiar de equipo.
   */
  const isTargetOwnReporter = useMemo(
    () =>
      !activeTarget.isGps &&
      activeTarget.hex != null &&
      ((reportHex != null &&
        reportHex.toLowerCase() === activeTarget.hex.toLowerCase()) ||
        activeTargetVote?.openSinLuz === true),
    [activeTarget.isGps, activeTarget.hex, reportHex, activeTargetVote],
  );

  /**
   * Episodio abierto en otra zona (por voto a distancia o porque te desplazaste a otro sector).
   * No es tu apagón actual si tu GPS no coincide con el sector del reporte.
   */
  const episodeIsElsewhere = useMemo(
    () =>
      reportHex != null &&
      userHex != null &&
      userHex.toLowerCase() !== reportHex.toLowerCase(),
    [reportHex, userHex],
  );

  /** Estás (con debounce) dentro del hex del episodio pendiente. */
  const inReportHex = useMemo(() => {
    if (!reportHex || !uiUserHex) return !reportHex;
    return reportHex.toLowerCase() === uiUserHex.toLowerCase();
  }, [reportHex, uiUserHex]);

  /**
   * Reportador SOLO mientras estás en el hex del episodio.
   * Si te alejas: banner estable + ¡SE FUE! (el hex azul del servidor queda allá).
   */
  const isReporter = useMemo(() => {
    if (episodeClosed) return false;
    const hasOpen =
      hasDeviceOpenSinLuz ||
      (isLocalOutagePending && userLocalVote === "SIN_LUZ");
    if (!hasOpen) return false;
    // Sin episodio anclado: comportamiento clásico (celda actual)
    if (!reportHex) return true;
    return inReportHex;
  }, [
    episodeClosed,
    hasDeviceOpenSinLuz,
    isLocalOutagePending,
    userLocalVote,
    reportHex,
    inReportHex,
  ]);

  /** Vecino: hay 2+ SIN en el hex pero ESTE teléfono no reportó el episodio actual. */
  const isNeighborSinPending = useMemo(
    () =>
      userSinLuzCount >= 2 &&
      userSinLuzCount > userConLuzCount &&
      !hasDeviceOpenSinLuz,
    [userSinLuzCount, userConLuzCount, hasDeviceOpenSinLuz],
  );

  /** Vecinos sin votar ven AQUÍ HAY LUZ / CONFIRMAR APAGÓN (colmena o empate dividido). */
  const isNeighborVotePrompt = useMemo(
    () =>
      isColmenaConfirmed ||
      userGridStatus === "RESOLVING" ||
      (userGridStatus === "SERVICE_CONFLICT" &&
        userSinLuzCount === userConLuzCount),
    [isColmenaConfirmed, userGridStatus, userSinLuzCount, userConLuzCount],
  );

  /** Reportador esperando 2.º voto (STABLE o RESTORED con sin>0 del nuevo episodio). */
  const isReporterAwaitingColmena = useMemo(
    () =>
      isReporter &&
      !isColmenaConfirmed &&
      !episodeClosed &&
      userGridStatus !== "UNSTABLE" &&
      userGridStatus !== "SERVICE_CONFLICT" &&
      userGridStatus !== "RESOLVING" &&
      (userGridStatus === "STABLE" ||
        (userGridStatus === "RESTORED" && userSinLuzCount > 0)),
    [
      isReporter,
      isColmenaConfirmed,
      episodeClosed,
      userGridStatus,
      userSinLuzCount,
    ],
  );

  /**
   * Hex cian público: hay ≥1 SIN y 0 CON, aún sin colmena.
   * Lo ven todos en esa celda (no solo quien reportó).
   */
  const hasPublicPendingHex = useMemo(
    () =>
      !episodeClosed &&
      !isColmenaConfirmed &&
      userSinLuzCount > 0 &&
      userConLuzCount === 0 &&
      userGridStatus !== "UNSTABLE" &&
      userGridStatus !== "SERVICE_CONFLICT" &&
      userGridStatus !== "RESOLVING" &&
      userGridStatus !== "ACTIVE" &&
      userGridStatus !== "OUTAGE",
    [
      episodeClosed,
      isColmenaConfirmed,
      userSinLuzCount,
      userConLuzCount,
      userGridStatus,
    ],
  );

  const nearestOutage = useMemo(() => {
    if (currentLat == null || currentLng == null) return null;
    let fallbackBest: any | null = null;
    let fallbackBestD = Infinity;

    for (const o of outages) {
      if (userHex) {
        try {
          const outageHex = latLngToUserHex(o.lat, o.lng);
          if (outageHex === userHex) {
            return { outage: o, distance_m: 0 };
          }
        } catch {}
      }

      const d = haversineMeters(currentLat, currentLng, o.lat, o.lng);
      if (d < fallbackBestD) {
        fallbackBestD = d;
        fallbackBest = o;
      }
    }

    if (!fallbackBest) return null;
    return fallbackBestD <= config.report_radius_m
      ? { outage: fallbackBest, distance_m: fallbackBestD }
      : null;
  }, [
    outages,
    userHex,
    currentLat,
    currentLng,
    haversineMeters,
    config.report_radius_m,
  ]);

  const userStillWithoutPower =
    userLocalVote === "SIN_LUZ" ||
    isLocalOutagePending ||
    hasDeviceOpenSinLuz;

  /**
   * En zona guardada usamos el sondeo dedicado (no el viewport viejo del mapa),
   * que es lo que provocaba el flash verde→azul al cambiar de chip.
   */
  const nearbySourceGrids =
    !activeTarget.isGps && zoneProbeGrids != null ? zoneProbeGrids : mapGrids;
  const nearbyReportCenters = useMemo(() => {
    if (activeTarget.lat == null || activeTarget.lng == null) return [];
    const centers: Array<{ latitude: number; longitude: number; h3: string }> =
      [];
    for (const g of nearbySourceGrids) {
      const sin = Number(g.sin_luz_count ?? 0);
      const status = String(g.status ?? "");
      const isReport =
        sin > 0 ||
        status === "PENDING" ||
        status === "ACTIVE" ||
        status === "OUTAGE";
      if (!isReport || !g.h3_index) continue;
      const h3 = String(g.h3_index).toLowerCase();
      if (activeTarget.hex && h3 === activeTarget.hex.toLowerCase()) continue;
      try {
        const center = getH3CellCenter(h3);
        if (
          haversineMeters(
            activeTarget.lat,
            activeTarget.lng,
            center.latitude,
            center.longitude,
          ) <= nearbyPendingRadiusM
        ) {
          centers.push({ ...center, h3 });
        }
      } catch {
        // ignore bad index
      }
    }
    return centers;
  }, [
    nearbySourceGrids,
    activeTarget.lat,
    activeTarget.lng,
    activeTarget.hex,
    haversineMeters,
    nearbyPendingRadiusM,
  ]);
  const hasNearbyPendingReport = nearbyReportCenters.length > 0;

  useEffect(() => {
    if (selectedZoneId === null || activeTarget.isGps) {
      lastNearbyFitKeyRef.current = null;
      return;
    }
    if (activeTarget.lat == null || activeTarget.lng == null) return;
    if (nearbyReportCenters.length === 0) return;
    const key = `${selectedZoneId}:${[...nearbyReportCenters.map((c) => c.h3)].sort().join(",")}`;
    if (lastNearbyFitKeyRef.current === key) return;
    lastNearbyFitKeyRef.current = key;
    setMapFocusCoords(
      regionFittingPoints([
        { latitude: activeTarget.lat, longitude: activeTarget.lng },
        ...nearbyReportCenters.map(({ latitude, longitude }) => ({
          latitude,
          longitude,
        })),
      ]),
    );
  }, [
    selectedZoneId,
    activeTarget.isGps,
    activeTarget.lat,
    activeTarget.lng,
    nearbyReportCenters,
  ]);

  const bannerKind: BannerKind = useMemo(() => {
    // 1. Si estamos monitoreando una zona guardada (a distancia)
    if (!activeTarget.isGps) {
      // Esperar sondeo fresco: evita flash de caché STABLE → pending/nearby.
      if (
        !savedZoneReady ||
        !isTargetCellMatching ||
        activeGridStatus === null
      ) {
        return "loading";
      }
      const status = activeGridStatus;
      if (status === "UNSTABLE") return "unstable";
      if (status === "SERVICE_CONFLICT") return "conflict";
      if (status === "RESOLVING") return "resolving";
      // Confirmado SOLO si el servidor lo dice. Igual que la ruta GPS.
      // Contar sin_luz_count aquí inventaba apagones: el contador es acumulado
      // y mezcla REMOTE y AUTOMATIC_PREDICTION, que no confirman colmena.
      if (status === "ACTIVE" || status === "OUTAGE") {
        return "active";
      }
      if (activeSinLuzCount > 0 && activeConLuzCount === 0) return "pending";
      if (status === "RESTORED") return "restored";
      // Mismo radio que el push de zona: hay un hex azul cerca, no en el pin.
      if (hasNearbyPendingReport) return "nearby_pending";
      return "stable";
    }

    // 2. Si estamos en GPS actual
    // No salir del gris hasta voto local + celda del servidor. Evita
    // «Hay luz» por un CON_LUZ en caché y luego «Sin reportes cerca».
    // Con tope: si la red se cuelga, fallamos abiertos (ver gridLoadTimedOut).
    if (!voteHydrationComplete || userGridBlocking) {
      return "loading";
    }

    const status = userGridStatus;

    if (status === "UNSTABLE") return "unstable";

    // Votos divididos (empate real o conflicto de servicio)
    if (status === "SERVICE_CONFLICT") {
      return "conflict";
    }

    // Votos mixtos en el hexágono: el banner depende de TU voto
    if (status === "RESOLVING" || isMixedVotesResolving) {
      if (userLocalVote === "CON_LUZ") return "local_has_power";
      if (userStillWithoutPower) return "active";
      return "resolving";
    }

    if (status === "ACTIVE" || status === "OUTAGE") {
      return "active";
    }

    // Solo el reportador, O cualquiera dentro de un hex azul público pendiente
    if (isReporterAwaitingColmena || hasPublicPendingHex) return "pending";

    if (status === "RESTORED") return "restored";
    if (zone?.unstable) return "unstable";

    return "stable";
  }, [
    activeTarget.isGps,
    savedZoneReady,
    isTargetCellMatching,
    activeGridStatus,
    activeSinLuzCount,
    activeConLuzCount,
    userGridCell,
    userGridBlocking,
    userGridStatus,
    zone?.unstable,
    isReporterAwaitingColmena,
    hasPublicPendingHex,
    voteHydrationComplete,
    userLocalVote,
    userStillWithoutPower,
    userSinLuzCount,
    userConLuzCount,
    isMixedVotesResolving,
    hasNearbyPendingReport,
  ]);

  /** Color del hex del usuario según su voto personal (no solo el del sector). */
  const userHexDisplayStatus = useMemo(() => {
    // Tu voto en disputa manda sobre el cian “pendiente” (evita banner rojo + hex azul).
    if (userLocalVote === "CON_LUZ" && isMixedVotesResolving) {
      return "RESTORED";
    }
    if (userStillWithoutPower && isMixedVotesResolving) {
      return "ACTIVE";
    }
    // Cian público: reporte sin confirmar (tuyo o de un vecino en tu celda)
    if (isReporterAwaitingColmena || hasPublicPendingHex) return "PENDING";
    return userGridStatus;
  }, [
    isReporterAwaitingColmena,
    hasPublicPendingHex,
    userLocalVote,
    userGridStatus,
    userStillWithoutPower,
    isMixedVotesResolving,
  ]);

  /**
   * Hex personal: solo en la celda donde aplica (GPS actual).
   * Si hay episodio en otra celda, el hex del servidor lo pinta allá;
   * aquí NO dibujamos un segundo hex encima del GPS.
   */
  const showUserHex = useMemo(() => {
    if (episodeClosed) return false;
    if (reportHex && !inReportHex) {
      // Fuera del episodio: solo si ESTA celda tiene pending/active público
      return hasPublicPendingHex || isColmenaActive;
    }
    if (isReporterAwaitingColmena || hasPublicPendingHex) return true;
    if (userGridStatus === "RESTORED") return false;
    if (isColmenaActive) return true;
    return bannerKind === "local_has_power";
  }, [
    episodeClosed,
    bannerKind,
    isReporterAwaitingColmena,
    hasPublicPendingHex,
    isColmenaActive,
    userGridStatus,
    reportHex,
    inReportHex,
  ]);

  // Hexágono y estado de la zona activa (GPS o Zona Guardada) para pintado instantáneo y sincronizado en el mapa
  const activeTargetHexInfo = useMemo(() => {
    if (activeTarget.isGps) {
      return {
        targetHex: userHex,
        showTargetHex: bannerKind !== "loading" && showUserHex,
        targetGridStatus: userHexDisplayStatus,
        targetIsGps: true,
      };
    }

    // Monitoreo de zona guardada remota:
    const isLoading = bannerKind === "loading" || !isTargetCellMatching || activeGridStatus === null;
    if (isLoading || !activeTarget.hex) {
      return {
        targetHex: activeTarget.hex,
        showTargetHex: false,
        targetGridStatus: null,
        targetIsGps: false,
      };
    }

    const show =
      bannerKind === "pending" ||
      bannerKind === "active" ||
      bannerKind === "unstable" ||
      bannerKind === "conflict" ||
      bannerKind === "resolving";

    let status = activeGridStatus ?? "STABLE";
    if (bannerKind === "pending") status = "PENDING";
    else if (bannerKind === "active") status = "ACTIVE";
    else if (bannerKind === "unstable") status = "UNSTABLE";
    else if (bannerKind === "conflict") status = "SERVICE_CONFLICT";
    else if (bannerKind === "resolving") status = "RESOLVING";

    return {
      targetHex: activeTarget.hex,
      showTargetHex: show,
      targetGridStatus: status,
      targetIsGps: false,
    };
  }, [
    activeTarget.isGps,
    activeTarget.hex,
    bannerKind,
    showUserHex,
    userHex,
    userHexDisplayStatus,
    isTargetCellMatching,
    activeGridStatus,
  ]);

  const handleMapInteractionStart = useCallback(() => {
    setPageScrollEnabled(false);
  }, []);

  const handleMapInteractionEnd = useCallback(() => {
    setPageScrollEnabled(true);
  }, []);

  const prevGridStatusRef = useRef<string | null>(null);

  // Solo quitar "pendiente" cuando la colmena ya está confirmada (ACTIVE)
  useEffect(() => {
    const prev = prevGridStatusRef.current;
    prevGridStatusRef.current = userGridStatus;

    if (userGridStatus === "ACTIVE" || userGridStatus === "OUTAGE") {
      setIsLocalOutagePending(false);
      setHasDeviceOpenSinLuz(false);
    }
    // Limpiar votos solo al ENTRAR en RESTORED (no mientras sigue RESTORED tras reportar)
    if (userGridStatus === "RESTORED" && prev !== "RESTORED") {
      setIsLocalOutagePending(false);
      setHasDeviceOpenSinLuz(false);
      setUserLocalVote(null);
      (async () => {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user?.id) {
          const { clearLocalVote } = await import("@/services/localVoteState");
          await clearLocalVote(user.id);
          DeviceEventEmitter.emit("local_vote_cleared");
        }
      })();
    }
  }, [userGridStatus]);

  // Colmena nueva: vecino sin SIN_LUZ abierto no debe arrastrar CON_LUZ del ciclo anterior
  useEffect(() => {
    if (userGridStatus !== "ACTIVE" && userGridStatus !== "OUTAGE") return;
    if (!userHex) return;

    let mounted = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.id || !mounted) return;

      const deviceState = await fetchDeviceHexVoteStateWithRetry(userHex);
      // null = red desconocida; open_sin true = no limpiar
      if (!deviceState || deviceState.open_sin_luz) return;

      const cached = await readLocalVote(user.id);
      if (cached?.status !== "CON_LUZ") return;

      const { clearLocalVote } = await import("@/services/localVoteState");
      await clearLocalVote(user.id);
      if (!mounted) return;
      setUserLocalVote(null);
      DeviceEventEmitter.emit("local_vote_cleared");
    })();

    return () => {
      mounted = false;
    };
  }, [userGridStatus, userHex]);

  // Re-sincronizar open_sin sobre el HEX DEL EPISODIO (no el GPS vivo)
  useEffect(() => {
    const queryHex = reportHex ?? userHex;
    if (!queryHex) return;
    let mounted = true;
    const gen = ++voteFetchGenRef.current;
    (async () => {
      const deviceState = await fetchDeviceHexVoteStateWithRetry(queryHex);
      if (!mounted || gen !== voteFetchGenRef.current) return;
      if (!deviceState) return;
      if (deviceState.open_sin_luz) {
        // Episodio de un voto a distancia y el GPS no está allá: es un SIN
        // abierto en OTRA zona, no tu apagón. Encender los flags locales aquí
        // dejaba la tarjeta de tu ubicación en «Volvió la luz» sin hexágono.
        if (!episodeIsElsewhere) {
          setHasDeviceOpenSinLuz(true);
          setIsLocalOutagePending(true);
        }
        if (!reportHex) setReportHex(queryHex);
      } else if (!reportHex || reportHex.toLowerCase() === queryHex.toLowerCase()) {
        // Solo bajar el flag si estamos consultando el hex del episodio
        setHasDeviceOpenSinLuz(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [userHex, reportHex, episodeIsElsewhere, userSinLuzCount, userGridStatus]);

  // Limpiar voto SIN_LUZ local SOLO si el episodio (reportHex) ya cerró en servidor
  useEffect(() => {
    if (!userHex || !voteHydrationComplete) return;
    let mounted = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.id || !mounted) return;

      const { getPendingSinEpisode, clearPendingSinEpisode } = await import(
        "@/services/pendingSinEpisode"
      );
      const pending = await getPendingSinEpisode();
      const episodeHex = pending?.h3_index ?? reportHex;

      // Fuera del hex del episodio: no limpiar storage ni votos
      if (
        episodeHex &&
        episodeHex.toLowerCase() !== userHex.toLowerCase()
      ) {
        return;
      }

      const queryHex = episodeHex ?? userHex;
      const deviceState = await fetchDeviceHexVoteStateWithRetry(queryHex);
      if (!deviceState || deviceState.open_sin_luz) return;
      const { hasPendingOfflineSinLuz } = await import(
        "@/services/offlineQueue"
      );
      if (await hasPendingOfflineSinLuz()) return;
      const { isPendingSinAwaitingSync } = await import(
        "@/services/pendingSinEpisode"
      );
      if (isPendingSinAwaitingSync(pending)) return;

      if (userLocalVote === "SIN_LUZ" || isLocalOutagePending) {
        if (pending) await clearPendingSinEpisode();
        const { clearLocalVote } = await import("@/services/localVoteState");
        await clearLocalVote(user.id);
        if (mounted) {
          setUserLocalVote(null);
          setIsLocalOutagePending(false);
          setHasDeviceOpenSinLuz(false);
          setReportHex(null);
          DeviceEventEmitter.emit("local_vote_cleared");
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [
    userHex,
    reportHex,
    voteHydrationComplete,
    userLocalVote,
    isLocalOutagePending,
  ]);

  const loadPrediction = useCallback(async (lat: number, lng: number) => {
    try {
      const { data, error: rpcError } = await (supabase.rpc as any)(
        "get_zone_outage_prediction",
        { p_lat: lat, p_lng: lng },
      );
      if (!rpcError && data) {
        const row = (Array.isArray(data) ? data[0] : data) as {
          formatted_time: string;
          is_fallback: boolean;
          avg_minutes: number;
        };
        if (!row || !row.avg_minutes || row.avg_minutes === 0 || !row.formatted_time) {
          setPrediction({ time: "Pendiente de análisis", isFallback: false });
        } else {
          setPrediction({
            time: row.formatted_time,
            isFallback: row.is_fallback,
          });
        }
      } else {
        setPrediction({ time: "Sin historial previo", isFallback: false });
      }
    } catch (err) {
      setPrediction({ time: "Sin datos suficientes", isFallback: false });
    }
  }, []);

  const loadUserData = useCallback(async () => {
    const sessionUserId = await getLocalSessionUserId();
    if (!sessionUserId) return;
    setUserId(sessionUserId);
    try {
      const { data, error: rpcError } = await (supabase.rpc as any)(
        "get_user_monthly_impact",
        { p_user_id: sessionUserId },
      );
      if (!rpcError && data) {
        setMonthlyImpact(data as MonthlyImpact);
      }
    } catch {
      // El placeholder de carga se queda; no mostramos 0 falso.
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const tasks = [
      refetchOutages(),
      loadUserData(),
      refetchZones(),
      refetchUserGridCell(),
      refetchTargetGridCell(),
    ];
    if (activeTarget.lat != null && activeTarget.lng != null) {
      tasks.push(loadPrediction(activeTarget.lat, activeTarget.lng));
    }
    tasks.push(refetchMaintenance());
    await Promise.all(tasks);
    setRefreshing(false);
  }, [
    refetchOutages,
    loadUserData,
    loadPrediction,
    activeTarget.lat,
    activeTarget.lng,
    refetchZones,
    refetchUserGridCell,
    refetchTargetGridCell,
    refetchMaintenance,
  ]);

  // Cargar predicción según la zona activa
  useEffect(() => {
    if (activeTarget.lat != null && activeTarget.lng != null) {
      loadPrediction(activeTarget.lat, activeTarget.lng);
    }
  }, [activeTarget.lat, activeTarget.lng, loadPrediction]);

  // Cargar zona principal elegida por el usuario (si existe)
  useEffect(() => {
    AsyncStorage.getItem(DEFAULT_ZONE_STORAGE_KEY)
      .then((stored) => setDefaultZoneId(stored))
      .catch(() => setDefaultZoneId(null));
  }, []);

  // Cold start: siempre GPS. Zona guardada solo si el usuario la toca en esta sesión.
  // Si la app sigue en memoria, selectedZoneId se conserva (no se resetea al volver).
  useEffect(() => {
    if (userOverrideFocusRef.current) return;

    if (selectedZoneId === null) {
      if (currentLat != null && currentLng != null) {
        setMapFocusCoords({ latitude: currentLat, longitude: currentLng });
      }
      return;
    }

    const selected = savedZones.find((z) => z.id === selectedZoneId);
    if (
      selected &&
      Number.isFinite(Number(selected.lat)) &&
      Number.isFinite(Number(selected.lng)) &&
      autoFocusedZoneIdRef.current !== selected.id
    ) {
      autoFocusedZoneIdRef.current = selected.id;
      setMapFocusCoords({
        latitude: Number(selected.lat),
        longitude: Number(selected.lng),
      });
    }
  }, [
    savedZones,
    selectedZoneId,
    currentLat,
    currentLng,
  ]);

  // Si está en "Mi ubicación", mantener el foco del mapa sincronizado con el GPS
  useEffect(() => {
    if (selectedZoneId !== null) return;
    if (currentLat == null || currentLng == null) return;
    setMapFocusCoords({ latitude: currentLat, longitude: currentLng });
  }, [selectedZoneId, currentLat, currentLng]);

  useEffect(() => {
    AsyncStorage.removeItem("luzrd_home_selected_zone_id").catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      refetchZones();
      AsyncStorage.getItem(DEFAULT_ZONE_STORAGE_KEY)
        .then((stored) => setDefaultZoneId(stored))
        .catch(() => {});
    }, [refetchZones]),
  );

  useEffect(() => {
    if (prediction.time === "Calculando...") {
      const timer = setTimeout(() => {
        setPrediction((prev) =>
          prev.time === "Calculando..."
            ? { ...prev, time: "Sin datos suficientes" }
            : prev,
        );
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [prediction.time]);

  useEffect(() => {
    const interval = setInterval(() => {
      refetchOutages();
      if (isReporterAwaitingColmena || isColmenaActive) {
        refetchUserGridCell();
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [
    refetchOutages,
    refetchUserGridCell,
    isReporterAwaitingColmena,
    isColmenaActive,
  ]);

  // Actualizar "Tu tiempo a oscuras" durante apagón activo o pendiente del reportador
  useEffect(() => {
    const inOutage =
      isReporterAwaitingColmena ||
      isColmenaActive ||
      userGridStatus === "RESTORED";
    if (!inOutage) return;

    loadUserData();
    const interval = setInterval(() => {
      loadUserData();
    }, 30000);
    return () => clearInterval(interval);
  }, [
    isReporterAwaitingColmena,
    isColmenaActive,
    userGridStatus,
    loadUserData,
  ]);

  useEffect(() => {
    loadUserData();
    const identitySub = DeviceEventEmitter.addListener(
      IDENTITY_SETTLED_EVENT,
      () => {
        loadUserData();
      },
    );
    return () => identitySub.remove();
  }, [loadUserData]);

  useEffect(() => {
    const refreshSub = DeviceEventEmitter.addListener(
      "refresh_hybrid_screen",
      () => {
        setEpisodeSyncTick((n) => n + 1);
        onRefresh();
      },
    );

    const focusMapSub = DeviceEventEmitter.addListener(
      "focus_map_on_outage",
      () => {
        setTimeout(() => {
          if (mapContainerRef.current && scrollRef.current) {
            mapContainerRef.current.measure(
              (x, y, width, height, pageX, pageY) => {
                scrollRef.current?.scrollTo({ y: pageY - 100, animated: true });
              },
            );
          }
        }, 300);
      },
    );

    return () => {
      refreshSub.remove();
      focusMapSub.remove();
    };
  }, [onRefresh]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted" || !mounted) return;
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Low,
        });
        if (mounted && loc) {
          const { latitude, longitude } = loc.coords;
          setCurrentLat(latitude);
          setCurrentLng(longitude);
          setLastKnownCoords(latitude, longitude);
          try {
            const [address] = await Location.reverseGeocodeAsync({
              latitude,
              longitude,
            });
            setIsInRD(address?.isoCountryCode === "DO");
          } catch (geoErr) {
            console.warn("Error en reverse geocoding:", geoErr);
            setIsInRD(true);
          }
          loadPrediction(latitude, longitude);
          loadUserData();
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user) {
            updateProfileLocation(user.id, latitude, longitude).catch(() => {});
          }
        }
      } catch (err) {
        console.error("Error in initial location fetch:", err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const bannerConfig = useMemo(() => {
    const isGps = activeTarget.isGps;
    const targetName = activeTarget.name;

    switch (bannerKind) {
      case "loading":
        return {
          title: isGps ? "Tu zona" : targetName,
          colors: ["#334155", "#1e293b"] as const,
          icon: "radio-outline" as const,
          subtitle: isGps
            ? "Buscando si hay reportes cerca de ti…"
            : `Consultando reportes en ${targetName}…`,
          showEstimate: false,
        };
      case "active":
        return {
          title: isGps
            ? isMixedVotesResolving
              ? "Sigues sin luz 🕯️"
              : "Se fue la luz 🕯️"
            : `Apagón en ${targetName} 🕯️`,
          colors: ["#ef4444", "#991b1b"] as const,
          icon: "flash-off" as const,
          subtitle: isGps
            ? isMixedVotesResolving
              ? "Un vecino dice que volvió. ¿A ti te sigue sin luz?"
              : "Confirmado por múltiples reportes de vecinos en tu zona."
            : `Confirmado: vecinos han reportado apagón en ${targetName}.`,
          showEstimate: isGps,
        };
      case "unstable":
        return {
          title: isGps ? "Vaivén de luz ⚠️" : `Vaivén en ${targetName} ⚠️`,
          colors: ["#eab308", "#854d0e"] as const,
          icon: "warning" as const,
          subtitle: isGps
            ? "La luz está yendo y viniendo. Protege tus equipos."
            : `El servicio eléctrico está inestable en ${targetName}.`,
          showEstimate: false,
        };
      case "conflict":
        return {
          title: "Votos divididos ⚖️",
          colors: ["#f97316", "#c2410c"] as const,
          icon: "git-compare-outline" as const,
          subtitle: isGps
            ? "Hay reportes mixtos en tu zona. ¿A ti te llegó?"
            : `Hay reportes contradictorios de luz en ${targetName}.`,
          showEstimate: false,
        };
      case "resolving":
        return {
          title: isGps ? "¿Ya volvió? ⚡" : `¿Volvió en ${targetName}? ⚡`,
          colors: ["#3b82f6", "#1e3a8a"] as const,
          icon: "flash" as const,
          subtitle: isGps
            ? "Un vecino reportó que volvió. ¿Lo confirmas?"
            : `Vecinos en ${targetName} reportaron que el servicio comenzó a regresar.`,
          showEstimate: false,
        };
      case "local_has_power":
        return {
          title: "A ti ya te volvió 💡",
          colors: ["#10b981", "#065f46"] as const,
          icon: "sunny" as const,
          subtitle: "El sector aún se confirma con otros vecinos.",
          showEstimate: false,
        };
      case "restored":
        return {
          title: isGps ? "Hay luz 💡" : `Hay luz en ${targetName} 💡`,
          colors: ["#10b981", "#065f46"] as const,
          icon: "sunny" as const,
          subtitle: isGps
            ? "Vecinos confirmaron que volvió. Gracias."
            : `Vecinos confirmaron que el servicio fue restablecido en ${targetName}.`,
          showEstimate: false,
        };
      case "nearby_pending": {
        const nearbyCount = nearbyReportCenters.length;
        const plural = nearbyCount > 1;
        return {
          title: plural
            ? `Reportes cerca de ${targetName} 📡`
            : `Reporte cerca de ${targetName} 📡`,
          colors: ["#0ea5e9", "#0369a1"] as const,
          icon: "time-outline" as const,
          subtitle: plural
            ? `Varios marcaron sin luz cerca, no dentro de esta zona. Aún no están confirmados.`
            : `Alguien marcó sin luz cerca, no dentro de esta zona. Aún no está confirmado.`,
          showEstimate: false,
        };
      }
      case "pending":
        return {
          title: isGps
            ? isReporterAwaitingColmena
              ? "Tú reportaste 📡"
              : "Alguien reportó 📡"
            : isTargetOwnReporter
              ? `Tú reportaste en ${targetName} 📡`
              : `Reporte en ${targetName} 📡`,
          colors: ["#0ea5e9", "#0369a1"] as const,
          icon: "time-outline" as const,
          subtitle: isGps
            ? isReporterAwaitingColmena
              ? "Falta que otro vecino lo confirme. Aún no es un apagón seguro."
              : "Un vecino marcó sin luz. ¿A ti también se te fue?"
            : isTargetOwnReporter
              ? `Tu reporte quedó marcado en ${targetName}. Falta que alguien allá lo confirme con GPS.`
              : `Un vecino reportó corte de luz en ${targetName}. Aún sin confirmar.`,
          showEstimate: false,
        };
      default:
        return {
          title: isGps ? "Sin reportes cerca" : `Sin reportes en ${targetName}`,
          colors: ["#10b981", "#065f46"] as const,
          icon: "flash" as const,
          subtitle: isGps
            ? "Nadie ha marcado un apagón aquí. Si se fue, tócalo."
            : `El servicio eléctrico funciona con normalidad en ${targetName}.`,
          showEstimate: false,
        };
    }
  }, [
    bannerKind,
    isMixedVotesResolving,
    isReporterAwaitingColmena,
    isTargetOwnReporter,
    activeTarget,
    nearbyReportCenters.length,
  ]);

  // Widget Android «Mi zona»: snapshot vivo desde el semáforo real de la home
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const kind = (
      bannerKind === "loading"
        ? "loading"
        : bannerKind === "nearby_pending"
          ? "pending"
          : bannerKind
    ) as WidgetZoneKind;
    const hasOwnOpenSin = activeTarget.isGps
      ? isLocalOutagePending || hasDeviceOpenSinLuz
      : reportHex != null &&
        activeTarget.hex != null &&
        reportHex.toLowerCase() === activeTarget.hex.toLowerCase();
    const isTargetReporter = activeTarget.isGps
      ? isReporter
      : reportHex != null &&
        activeTarget.hex != null &&
        reportHex.toLowerCase() === activeTarget.hex.toLowerCase();

    void syncMiZonaWidgetFromApp({
      kind,
      hasOwnOpenSin,
      isReporter: isTargetReporter,
      h3Index: activeTarget.hex ?? userHex,
      zoneLabel: activeTarget.name,
      titleOverride: bannerConfig.title,
      subtitleOverride: bannerConfig.subtitle,
    });
  }, [
    bannerKind,
    bannerConfig.title,
    bannerConfig.subtitle,
    isLocalOutagePending,
    hasDeviceOpenSinLuz,
    isReporter,
    reportHex,
    userHex,
    activeTarget,
  ]);

  return (
    <View className="flex-1 bg-[#0f172a]">
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        scrollEnabled={pageScrollEnabled}
        nestedScrollEnabled={Platform.OS === "android"}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#fff"
            enabled={pageScrollEnabled}
          />
        }
      >
        <SafeAreaView className="flex-1" edges={["top", "left", "right"]}>
          {/* 1. Tarjeta: estado de TU zona (el producto) */}
          <View className="mb-4 px-5 pt-3">
            <LinearGradient
              colors={bannerConfig.colors as any}
              className="rounded-3xl p-5 shadow-lg overflow-hidden"
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              {/* Barra superior de la tarjeta: Ubicación + En Vivo */}
              <View className="flex-row justify-between items-center mb-4">
                <View className="bg-white/20 px-3 py-1 rounded-full border border-white/25 flex-row items-center gap-1.5 max-w-[70%]">
                  <Ionicons
                    name={
                      activeTarget.isGps
                        ? "navigate-circle"
                        : activeTarget.id === defaultZoneId
                        ? "star"
                        : "location"
                    }
                    size={13}
                    color={activeTarget.id === defaultZoneId ? "#facc15" : "#fff"}
                  />
                  <Text
                    style={{ fontFamily: "PlusJakartaSans-Bold" }}
                    className="text-white text-[11px] uppercase tracking-wider"
                    numberOfLines={1}
                  >
                    {activeTarget.name}
                  </Text>
                </View>

                {bannerKind !== "loading" && (
                  <View className="bg-black/25 rounded-full px-2.5 py-1 flex-row items-center gap-1.5 border border-white/10">
                    <View
                      className={`w-1.5 h-1.5 rounded-full ${refreshing ? "bg-yellow-400 animate-pulse" : "bg-emerald-400"}`}
                    />
                    <Text
                      style={{ fontFamily: "PlusJakartaSans-Bold" }}
                      className="text-white text-[10px] uppercase tracking-wider"
                    >
                      {refreshing ? "Sinc" : "En vivo"}
                    </Text>
                  </View>
                )}
              </View>

              {/* Cuerpo de la tarjeta: Ícono frosted glass + Título y Subtítulo */}
              <View className="flex-row items-start gap-3.5">
                <View className="w-12 h-12 rounded-2xl bg-white/20 items-center justify-center border border-white/25 shadow-sm shrink-0">
                  <Ionicons name={bannerConfig.icon} size={26} color="#fff" />
                </View>
                <View className="flex-1 justify-center">
                  <Text
                    style={{ fontFamily: "PlusJakartaSans-ExtraBold" }}
                    className="text-white text-[23px] tracking-tight leading-7"
                  >
                    {bannerConfig.title}
                  </Text>
                  <Text
                    style={{ fontFamily: "PlusJakartaSans-Medium" }}
                    className="text-white/90 text-[13.5px] mt-1 leading-5"
                  >
                    {bannerConfig.subtitle}
                  </Text>
                </View>
              </View>

              {bannerConfig.showEstimate &&
                !prediction.isFallback &&
                !!prediction.time &&
                prediction.time !== "Calculando..." &&
                !prediction.time.toLowerCase().includes("sin ") &&
                !prediction.time.toLowerCase().includes("pendiente") && (
                <View className="bg-white/10 rounded-xl p-3 border border-white/20 mt-3">
                  <View className="flex-row justify-between items-end">
                    <View>
                      <Text className="text-white/60 text-[9px] font-bold uppercase">
                        Cortes similares en esta zona
                      </Text>
                      <Text className="text-white text-xl font-black">
                        {prediction.time}
                      </Text>
                    </View>
                    <Text className="text-white/40 text-[9px]">
                      No es hora exacta
                    </Text>
                  </View>
                </View>
              )}
            </LinearGradient>
          </View>

          {nextMaintenance ? (
            <UpcomingMaintenanceCard
              item={nextMaintenance}
              onDismiss={dismissMaintenance}
            />
          ) : hiddenMaintenance ? (
            <HiddenMaintenanceChip
              isOutage={hiddenMaintenance.event_kind === 'outage_notice'}
              onRestore={() => restoreMaintenance(hiddenMaintenance)}
            />
          ) : null}

          {/* 2. Selector de Contexto Activo / Zonas Guardadas */}
          {savedZones.length > 0 && (
            <View className="mb-3">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: 8,
                  paddingLeft: 20,
                  paddingRight: 20,
                }}
              >
                {/* Chip GPS: Mi ubicación */}
                <Pressable
                  onPress={() => {
                    selectHomeContext(null);
                    userOverrideFocusRef.current = true;
                    setSavedZoneReady(true);
                    setZoneProbeGrids(null);
                    if (currentLat && currentLng) {
                      setMapFocusCoords({
                        latitude: currentLat,
                        longitude: currentLng,
                      });
                    } else {
                      setMapFocusCoords(null);
                    }
                  }}
                  style={({ pressed }) => [
                    {
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor:
                        selectedZoneId === null ? "#059669" : "#1e293b",
                      paddingVertical: 7,
                      paddingHorizontal: 13,
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor:
                        selectedZoneId === null
                          ? "#34d399"
                          : "rgba(255,255,255,0.1)",
                    },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Ionicons
                    name="navigate-circle"
                    size={13}
                    color={selectedZoneId === null ? "#ffffff" : "#94a3b8"}
                    style={{ marginRight: 5 }}
                  />
                  <Text
                    style={{
                      fontFamily: "PlusJakartaSans-Bold",
                      color: selectedZoneId === null ? "#ffffff" : "#cbd5e1",
                      fontSize: 12,
                    }}
                  >
                    Mi ubicación
                  </Text>
                </Pressable>

                {/* Chips: Zonas Guardadas */}
                {sortedZones.map((zone) => {
                  const isSelected = selectedZoneId === zone.id;
                  const isDefault = zone.id === defaultZoneId;
                  return (
                    <Pressable
                      key={zone.id}
                      onPress={() => {
                        selectHomeContext(zone.id);
                        userOverrideFocusRef.current = true;
                        // Sincrónico: el primer paint ya va a «Consultando…»
                        // y no al verde de caché de la zona anterior.
                        setSavedZoneReady(false);
                        setZoneProbeGrids(null);
                        if (
                          Number.isFinite(Number(zone.lat)) &&
                          Number.isFinite(Number(zone.lng))
                        ) {
                          const lat = Number(zone.lat);
                          const lng = Number(zone.lng);
                          // Solo el pin de ESTA zona. No usar nearbyReportCenters
                          // aquí: aún pertenece a la zona anterior (activeTarget
                          // no se actualizó) y armaba un bounding box entre las
                          // dos → el mapa se alejaba a toda la ciudad. El efecto
                          // de nearby fit, con activeTarget ya nuevo, acerca el
                          // zoom si hace falta para ver hexágonos cercanos.
                          lastNearbyFitKeyRef.current = null;
                          setMapFocusCoords({ latitude: lat, longitude: lng });
                        }
                      }}
                      style={({ pressed }) => [
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          backgroundColor:
                            isSelected ? "#059669" : "#1e293b",
                          paddingVertical: 7,
                          paddingHorizontal: 13,
                          borderRadius: 20,
                          borderWidth: 1,
                          borderColor:
                            isSelected
                              ? "#34d399"
                              : "rgba(255,255,255,0.1)",
                        },
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <Ionicons
                        name={isDefault ? "star" : "location"}
                        size={12}
                        color={
                          isSelected
                            ? "#ffffff"
                            : isDefault
                            ? "#facc15"
                            : "#10b981"
                        }
                        style={{ marginRight: 5 }}
                      />
                      <Text
                        style={{
                          fontFamily: "PlusJakartaSans-Bold",
                          color: isSelected ? "#ffffff" : "#f8fafc",
                          fontSize: 12,
                        }}
                        numberOfLines={1}
                      >
                        {zone.name}
                      </Text>
                    </Pressable>
                  );
                })}

                {/* Botón rápido para agregar zona si < 5 */}
                {savedZones.length < 5 && (
                  <Pressable
                    onPress={() => router.push("/saved-zones?new=true" as any)}
                    style={({ pressed }) => [
                      {
                        flexDirection: "row",
                        alignItems: "center",
                        backgroundColor: "#1e293b",
                        paddingVertical: 7,
                        paddingHorizontal: 11,
                        borderRadius: 20,
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.15)",
                        borderStyle: "dashed",
                      },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Ionicons
                      name="add"
                      size={14}
                      color="#94a3b8"
                      style={{ marginRight: 3 }}
                    />
                    <Text
                      style={{
                        fontFamily: "PlusJakartaSans-SemiBold",
                        color: "#94a3b8",
                        fontSize: 12,
                      }}
                    >
                      Nueva
                    </Text>
                  </Pressable>
                )}
              </ScrollView>
            </View>
          )}

          {/* 3. El mapa (secundario: el estado de tu zona ya se vio arriba) */}
          <View className="px-5 mb-2">
            <Text
              style={{ fontFamily: "PlusJakartaSans-Bold" }}
              className="text-slate-200 text-[11px] uppercase tracking-widest mb-2"
            >
              Mapa del sector
            </Text>
          </View>
          <View
            ref={mapContainerRef}
            className="px-5 mb-6"
            style={{ height: SCREEN_HEIGHT * 0.28 }}
            onStartShouldSetResponderCapture={() => {
              handleMapInteractionStart();
              return false;
            }}
            onMoveShouldSetResponderCapture={() => {
              handleMapInteractionStart();
              return false;
            }}
            onTouchEndCapture={handleMapInteractionEnd}
          >
            <View className="flex-1 overflow-hidden rounded-[32px] border border-slate-700/50 shadow-2xl">
              <OutageMap
                savedZones={savedZones}
                focusCoords={mapFocusCoords}
                userLocation={
                  currentLat != null && currentLng != null
                    ? { latitude: currentLat, longitude: currentLng }
                    : null
                }
                userHex={userHex}
                reportHex={reportHex}
                showUserHex={showUserHex}
                userGridStatus={userHexDisplayStatus}
                targetHex={activeTargetHexInfo.targetHex}
                showTargetHex={activeTargetHexInfo.showTargetHex}
                targetGridStatus={activeTargetHexInfo.targetGridStatus}
                targetIsGps={activeTargetHexInfo.targetIsGps}
                onMapInteractionStart={handleMapInteractionStart}
                onMapInteractionEnd={handleMapInteractionEnd}
                onUserLocationUpdate={(latitude, longitude) => {
                  setCurrentLat(latitude);
                  setCurrentLng(longitude);
                  setLastKnownCoords(latitude, longitude);
                }}
                onVisibleOutagesChange={setVisibleOutagesCount}
                onGridsChange={setMapGrids}
                seedGrids={
                  !activeTarget.isGps && zoneProbeGrids != null
                    ? zoneProbeGrids
                    : null
                }
                onRecenter={() => {
                  // Recentrar = GPS real; no volver a una zona guardada.
                  userOverrideFocusRef.current = true;
                  selectHomeContext(null);
                  if (currentLat != null && currentLng != null) {
                    setMapFocusCoords({
                      latitude: currentLat,
                      longitude: currentLng,
                    });
                  } else {
                    setMapFocusCoords(null);
                  }
                }}
              />

              {/* Badge izquierdo: mapa en vivo (+ cola offline si aplica) */}
              <View
                className="absolute top-3 left-3 flex-row items-center"
                pointerEvents="box-none"
              >
                <View
                  className="bg-[#0f172a] rounded-full px-3 border border-white/20 shadow-xl flex-row items-center justify-center"
                  style={{ height: 28 }}
                >
                  <View className="w-1.5 h-1.5 rounded-full bg-[#38bdf8] animate-pulse mr-2" />
                  <Text
                    style={{
                      includeFontPadding: false,
                      textAlignVertical: "center",
                    }}
                    className="text-white font-black text-[10px] uppercase tracking-wider"
                  >
                    Mapa en vivo
                  </Text>
                </View>

                {queueBadge.visible && (
                  <View
                    className={`rounded-full px-3 border shadow-xl flex-row items-center justify-center ml-2 ${
                      queueBadge.tone === "saved"
                        ? "bg-sky-600/90 border-sky-400/60"
                        : "bg-[#0f172a] border-white/20"
                    }`}
                    style={{ height: 28 }}
                  >
                    <Ionicons
                      name={
                        queueBadge.tone === "saved"
                          ? "cloud-upload-outline"
                          : "sync-outline"
                      }
                      size={12}
                      color="#fff"
                      style={{ marginRight: 4 }}
                    />
                    <Text className="text-white font-black text-[10px] uppercase tracking-wider">
                      {queueBadge.label}
                    </Text>
                  </View>
                )}
              </View>

              {/* Leyenda: chip colapsable pegado arriba-derecha (no tapa el mapa) */}
              <View
                className="absolute top-3 right-3"
                pointerEvents="box-none"
              >
                <MapLegend />
              </View>
            </View>
          </View>

          {/* 4. Botones de Acción */}
          {isInRD !== false && (
            <View className="mb-6 px-5">
              {isOffline && (
                <View
                  className="mb-3 flex-row items-center rounded-2xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2.5"
                  accessibilityRole="text"
                  accessibilityLabel={OFFLINE_BANNER}
                >
                  <Ionicons
                    name="cloud-offline-outline"
                    size={16}
                    color="#fbbf24"
                    style={{ marginRight: 8 }}
                  />
                  <Text className="flex-1 text-[12.5px] font-semibold leading-[17px] text-amber-100">
                    {OFFLINE_BANNER}
                  </Text>
                </View>
              )}
              <SeFueButton
                initialMapRegion={
                  currentLat && currentLng
                    ? { latitude: currentLat, longitude: currentLng }
                    : null
                }
                userHex={activeTarget.isGps ? userHex : activeTarget.hex}
                isColmenaActive={
                  activeTarget.isGps
                    ? isNeighborVotePrompt
                    : activeGridStatus === "ACTIVE" ||
                      activeGridStatus === "OUTAGE" ||
                      activeGridStatus === "RESOLVING"
                }
                isReporter={
                  activeTarget.isGps ? isReporter : isTargetOwnReporter
                }
                hasOwnOpenSinLuz={
                  activeTarget.isGps
                    ? isLocalOutagePending || hasDeviceOpenSinLuz
                    : isTargetOwnReporter
                }
                targetVote={
                  activeTargetVote
                    ? {
                        lastStatus: activeTargetVote.lastStatus,
                        lastAt: activeTargetVote.lastAt,
                      }
                    : null
                }
                confirmMode={
                  activeTarget.isGps
                    ? isColmenaConfirmed || isNeighborSinPending
                    : (activeSinLuzCount >= 1 &&
                        activeSinLuzCount > activeConLuzCount) ||
                      activeGridStatus === "ACTIVE" ||
                      activeGridStatus === "OUTAGE"
                }
                activeOutageId={
                  !outagesLoading
                    ? ((nearestOutage?.outage as any)?.id ?? null)
                    : undefined
                }
                activeOutageStatus={
                  (activeTarget.isGps ? userGridStatus : activeGridStatus) ?? null
                }
                savedZones={savedZones}
                grids={mapGrids}
                activeTarget={activeTarget}
                onLocalOutageChange={(pending) => {
                  if (activeTarget.isGps) {
                    setIsLocalOutagePending(pending);
                    if (!pending) setHasDeviceOpenSinLuz(false);
                  }
                }}
              />
              {isInRD === null && (
                <View
                  style={{
                    marginTop: 6,
                    alignItems: "center",
                    flexDirection: "row",
                    justifyContent: "center",
                  }}
                >
                  <ActivityIndicator
                    size="small"
                    color="#f97316"
                    style={{ marginRight: 6 }}
                  />
                  <Text
                    style={{
                      color: "#f97316",
                      fontSize: 12,
                      fontWeight: "600",
                    }}
                  >
                    Sincronizando datos de tu zona…
                  </Text>
                </View>
              )}
            </View>
          )}

          {isInRD === false && (
            <View className="mb-8 mx-5 p-5 bg-[#1e293b] rounded-2xl border border-slate-700/50">
              <View className="flex-row items-center gap-3 mb-3">
                <View className="w-10 h-10 rounded-full bg-slate-700/50 items-center justify-center">
                  <Ionicons
                    name="globe-outline"
                    size={20}
                    color={LuzRD.muted}
                  />
                </View>
                <Text className="text-white font-bold text-sm">
                  Modo Visualización
                </Text>
              </View>
              <Text className="text-slate-400 text-xs leading-5">
                Estás fuera de República Dominicana. Puedes monitorear el estado
                de la red en el mapa; los reportes están limitados a usuarios en
                el territorio nacional.
              </Text>
            </View>
          )}

          {/* 5. Panel de Impacto Mensual */}
          <View className="mb-10 px-5">
            <Text
              style={{ fontFamily: "PlusJakartaSans-Bold" }}
              className="text-slate-200 text-[11px] uppercase tracking-widest mb-2 px-0.5"
            >
              Tu récord de apagones
            </Text>
            <View className="bg-[#1e293b] rounded-3xl p-6 border border-slate-700/50 shadow-2xl">
              <View className="flex-row justify-between items-start mb-4 pr-1">
                <View className="flex-1 pr-4">
                  <Text className="text-slate-400 font-bold text-[10px] uppercase tracking-widest mb-1">
                    Este mes
                  </Text>
                  <Text
                    className="text-white text-2xl font-black tracking-tight"
                    numberOfLines={2}
                    adjustsFontSizeToFit
                  >
                    Tu tiempo a oscuras 🕯️
                  </Text>
                </View>
                <View className="h-12 w-12 shrink-0 bg-rose-500/10 rounded-2xl items-center justify-center border border-rose-500/20 mt-1">
                  <Ionicons name="stats-chart" size={20} color="#f43f5e" />
                </View>
              </View>

              <View className="flex-row items-end gap-2 mb-2">
                {monthlyImpact == null ? (
                  <Text className="text-slate-400 text-2xl font-bold tracking-tight">
                    Cargando tu récord…
                  </Text>
                ) : (
                  <View className="flex-row items-end">
                    <Text className="text-white text-5xl font-black tracking-tighter">
                      {monthlyImpact.total_minutes >= 60
                        ? monthlyImpact.total_hours
                        : monthlyImpact.total_minutes}
                    </Text>
                    <Text className="text-slate-400 text-xl font-bold mb-1.5 ml-2">
                      {monthlyImpact.total_minutes >= 60
                        ? monthlyImpact.total_hours === 1
                          ? "hora"
                          : "horas"
                        : monthlyImpact.total_minutes === 1
                          ? "minuto"
                          : "minutos"}
                    </Text>
                  </View>
                )}
              </View>
              <Text className="text-slate-500 font-medium text-sm">
                {monthlyImpact == null
                  ? "En un momento vemos tu tiempo a oscuras de este mes."
                  : monthlyImpact.total_minutes === 0
                    ? "¡Nítido! Tuviste un mes con mucha luz."
                    : `Has pasado ${monthlyImpact.total_minutes >= 60 ? monthlyImpact.total_hours : monthlyImpact.total_minutes} ${monthlyImpact.total_minutes >= 60 ? (monthlyImpact.total_hours === 1 ? "hora" : "horas") : monthlyImpact.total_minutes === 1 ? "minuto" : "minutos"} a oscuras.`}
              </Text>
              {/* Alcance explícito: get_user_monthly_impact solo suma report_type
                  MANUAL del propio usuario. No cuenta zonas guardadas ni vecinos. */}
              <View className="flex-row items-start gap-1.5 mt-3 pt-3 border-t border-slate-700/50">
                <Ionicons
                  name="information-circle-outline"
                  size={13}
                  color="#64748b"
                  style={{ marginTop: 1 }}
                />
                <Text className="text-slate-500 font-medium text-[11px] flex-1 leading-4">
                  Cuenta solo los apagones que reportaste tú, estando en el
                  lugar. No incluye reportes de vecinos ni avisos a distancia en
                  tus zonas guardadas.
                </Text>
              </View>
            </View>
          </View>
        </SafeAreaView>
      </ScrollView>

      <OnboardingModal
        visible={onboardingVisible}
        onClose={() => setOnboardingVisible(false)}
        onAddZone={() => {
          setOnboardingVisible(false);
          router.push("/saved-zones?new=true" as any);
        }}
      />
    </View>
  );
}
