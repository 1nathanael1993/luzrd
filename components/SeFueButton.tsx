import { CustomAlert } from "@/components/CustomAlert";
import { HeroLightCelebration } from "@/components/HeroLightCelebration";
import { ReportRemoteMapPicker } from "@/components/ReportRemoteMapPicker";
import { LuzRD } from "@/constants/Colors";
import { SHARE_AFTER_REPORT_MESSAGE } from "@/constants/ShareMessages";
import { useAppConfig } from "@/hooks/useAppConfig";
import type { SavedZone } from "@/hooks/useUserSavedZones";
import { supabase } from "@/lib/supabase";
import {
  getLocalSessionUserId,
  reportOutage,
  shouldShowFlickerAlert,
  type ReportOutageError,
} from "@/services/reports";
import { Ionicons } from "@expo/vector-icons";
import {
  clearLocalVote,
  LOCAL_VOTE_UPDATED_EVENT,
  readLocalVote,
  recordLocalVote,
  writeLocalVote,
} from "@/services/localVoteState";
import { fetchDeviceHexVoteStateWithRetry } from "@/services/deviceVoteState";
import {
  clearPendingSinEpisode,
  getPendingSinEpisode,
  isPendingSinAwaitingSync,
  setPendingSinEpisode,
} from "@/services/pendingSinEpisode";
import { maybePromptBatteryOptimization } from "@/services/batteryOptimization";
import { recordReportAndCheckRating } from "@/services/ratingPrompt";
import { OFFLINE_QUEUE_SYNCED_EVENT, hasPendingOfflineSinLuz } from "@/services/offlineQueue";
import {
  OFFLINE_ALERT_BODY,
  OFFLINE_ALERT_TITLE,
  OFFLINE_TOAST,
  QUEUED_TOAST,
  offlineSyncedToast,
} from "@/constants/OfflineMessages";
import { getH3CellCenter, latLngToUserHex } from "@/lib/h3-grid";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  DeviceEventEmitter,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";

const ERROR_MESSAGES: Record<ReportOutageError, string> = {
  no_user: "Un segundo, estamos abriendo tu sesión.",
  no_profile: "Reabre la app para seguir.",
  no_permission: "Tu cuenta está en pausa.",
  no_location: "Prende el GPS para ubicarte.",
  rate_limited: "Un segundo: el vaivén va muy rápido. Toca de nuevo en un momento.",
  low_accuracy: "El GPS está un poco mareado.",
  one_sin_luz_per_zone:
    "Ya reportaste este apagón. Espera que un vecino confirme.",
  server: "La red está lenta.",
};

const DUPLICATE_REASON_MESSAGES: Record<string, { title: string; body: string }> = {
  open_episode: {
    title: "Ya reportaste este apagón",
    body: "Espera que otro vecino confirme. Si la luz volvió, toca «¡VOLVIÓ LA LUZ!».",
  },
  max_sin_12h: {
    title: "Muchos vaivenes en esta zona",
    body: "Ya registramos varios cortes aquí en las últimas horas. Sigue tocando «¡VOLVIÓ LA LUZ!» cuando regrese; el próximo «Se fue» se abre más tarde.",
  },
  max_remote_12h: {
    // Sin revelar el umbral: el número solo le sirve a quien quiere abusar.
    title: "Muchos avisos a distancia",
    body: "Por ahora no podemos tomar más avisos a distancia tuyos. Repórtalo con GPS estando en la zona, o intenta más tarde.",
  },
  one_sin_luz_per_zone: {
    title: "Ya reportaste este apagón",
    body: "Espera que otro vecino confirme antes de reportar de nuevo.",
  },
};

export interface ActiveTargetContext {
  isGps: boolean;
  id: string | null;
  name: string;
  lat: number | null;
  lng: number | null;
  hex: string | null;
}

interface SeFueButtonProps {
  initialMapRegion?: { latitude: number; longitude: number } | null;
  confirmMode?: boolean;
  activeOutageId?: string | null;
  activeOutageStatus?: string | null;
  /** Hexágono H3 actual del usuario (rehidratación tras reinstalar). */
  userHex?: string | null;
  /** Colmena confirmada en el hexágono (ACTIVE). */
  isColmenaActive?: boolean;
  /** Este dispositivo reportó SIN_LUZ en el episodio actual. */
  isReporter?: boolean;
  /** Este dispositivo ya votó SIN_LUZ y no ha votado CON_LUZ (reinstalar / RPC). */
  hasOwnOpenSinLuz?: boolean;
  savedZones?: SavedZone[];
  grids?: any[];
  onLocalOutageChange?: (pending: boolean) => void;
  /** Contexto activo seleccionado (GPS o Zona Guardada) */
  activeTarget?: ActiveTargetContext;
  /**
   * Último voto de este dispositivo en el hex de la zona guardada activa,
   * según el servidor. En una zona guardada no hay `lastVote` local que
   * sobreviva al «volvió», así que sin esto no se puede saber que ya
   * contestaste. Solo aplica cuando `activeTarget` no es el GPS.
   */
  targetVote?: {
    lastStatus: "SIN_LUZ" | "CON_LUZ" | null;
    lastAt: number | null;
  } | null;
}

export function SeFueButton({
  initialMapRegion,
  confirmMode,
  activeOutageId,
  activeOutageStatus,
  userHex = null,
  isColmenaActive = false,
  isReporter = false,
  hasOwnOpenSinLuz = false,
  savedZones = [],
  grids = [],
  onLocalOutageChange,
  activeTarget,
  targetVote = null,
}: SeFueButtonProps) {
  const { config } = useAppConfig();
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState<string>("");
  const [lastResult, setLastResult] = useState<
    | "ok_sin_luz"
    | "ok_con_luz"
    | "offline"
    | "queued"
    | "synced"
    | "already_reported"
    | ReportOutageError
    | null
  >(null);
  const [syncedToastText, setSyncedToastText] = useState<string>(
    offlineSyncedToast(1),
  );
  const [showFlickerWarning, setShowFlickerWarning] = useState(false);
  const [wasConfirmation, setWasConfirmation] = useState(false);
  const [showRemotePicker, setShowRemotePicker] = useState(false);
  const [heroCelebration, setHeroCelebration] = useState<{
    visible: boolean;
    isHero: boolean;
    tone: "restore" | "outage";
  }>({ visible: false, isHero: false, tone: "restore" });

  const [lastVote, setLastVote] = useState<"SIN_LUZ" | "CON_LUZ" | null>(null);
  const [lastVoteTime, setLastVoteTime] = useState<number | null>(null);
  const [hydratedFromCache, setHydratedFromCache] = useState(false);

  // 🔴 HARDENING (v16.3.0): Refs para blindaje contra concurrencia y cierres obsoletos
  const writeIdRef = useRef(0);
  const reportInFlightRef = useRef(false);
  const statusRef = useRef<"SIN_LUZ" | "CON_LUZ" | null>(lastVote);
  const confirmModeRef = useRef<boolean>(confirmMode ?? false);
  const activeOutageStatusRef = useRef<string | null | undefined>(
    activeOutageStatus,
  );
  const userHexRef = useRef(userHex);
  const isColmenaActiveRef = useRef(isColmenaActive);
  const prevOutageStatusRef = useRef<string | null | undefined>(undefined);

  const persistSinLuzVote = async (createdAt = Date.now()) => {
    setLastVote("SIN_LUZ");
    setLastVoteTime(createdAt);
    // getSession local — getUser() valida en red y cuelga el spinner offline
    const userId = await getLocalSessionUserId();
    if (userId) {
      const currentWriteId = ++writeIdRef.current;
      await recordLocalVote(userId, "SIN_LUZ", createdAt);
      if (currentWriteId !== writeIdRef.current) return;
    }
    onLocalOutageChange?.(true);
  };

  const persistConLuzVote = async (createdAt = Date.now()) => {
    setLastVote("CON_LUZ");
    setLastVoteTime(createdAt);
    const userId = await getLocalSessionUserId();
    if (userId) {
      const currentWriteId = ++writeIdRef.current;
      await recordLocalVote(userId, "CON_LUZ", createdAt);
      if (currentWriteId !== writeIdRef.current) return;
    }
    onLocalOutageChange?.(false);
  };

  // Sincronizar refs con el estado para acceso seguro en timers y callbacks async
  useEffect(() => {
    statusRef.current = lastVote;
  }, [lastVote]);
  useEffect(() => {
    confirmModeRef.current = confirmMode ?? false;
  }, [confirmMode]);
  useEffect(() => {
    activeOutageStatusRef.current = activeOutageStatus;
  }, [activeOutageStatus]);
  useEffect(() => {
    userHexRef.current = userHex;
  }, [userHex]);
  useEffect(() => {
    isColmenaActiveRef.current = isColmenaActive;
  }, [isColmenaActive]);

  // Voto desde notificación push (vecino confirmó SIN_LUZ)
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      LOCAL_VOTE_UPDATED_EVENT,
      (vote: { status: "SIN_LUZ" | "CON_LUZ"; created_at: number }) => {
        setLastVote(vote.status);
        setLastVoteTime(vote.created_at);
        onLocalOutageChange?.(vote.status === "SIN_LUZ");
      },
    );
    const clearSub = DeviceEventEmitter.addListener("local_vote_cleared", () => {
      setLastVote(null);
      setLastVoteTime(null);
      onLocalOutageChange?.(false);
    });
    const syncedSub = DeviceEventEmitter.addListener(
      OFFLINE_QUEUE_SYNCED_EVENT,
      (payload?: { count?: number }) => {
        const count = Math.max(1, Number(payload?.count) || 1);
        const msg = offlineSyncedToast(count);
        setSyncedToastText(msg);
        setLastResult("synced");
        CustomAlert.alert("📡 Enviado", msg);
        // Reafirmar UI de reportador tras sync (hex azul + VOLVIÓ)
        void (async () => {
          const hex = userHexRef.current;
          if (!hex) {
            DeviceEventEmitter.emit("refresh_hybrid_screen");
            return;
          }
          const deviceState = await fetchDeviceHexVoteStateWithRetry(hex);
          if (deviceState?.open_sin_luz) {
            const serverTs = deviceState.last_at
              ? new Date(deviceState.last_at).getTime()
              : Date.now();
            await persistSinLuzVote(serverTs);
          }
          DeviceEventEmitter.emit("refresh_hybrid_screen");
        })();
      },
    );
    return () => {
      sub.remove();
      clearSub.remove();
      syncedSub.remove();
    };
  }, [onLocalOutageChange]);

  const [toastOpacity] = useState(new Animated.Value(0));
  const toastAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const toastGenerationRef = useRef(0);

  useEffect(() => {
    if (!lastResult) return;

    // Cancelar animación previa para que su callback no borre un toast nuevo
    // (ej. "offline" → "synced" al recuperar red).
    toastAnimRef.current?.stop();
    const generation = ++toastGenerationRef.current;
    toastOpacity.setValue(0);

    const holdMs =
      lastResult === "synced" || lastResult === "offline" || lastResult === "queued"
        ? 5500
        : 4000;

    const anim = Animated.sequence([
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.delay(holdMs),
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]);
    toastAnimRef.current = anim;
    anim.start(({ finished }) => {
      if (!finished || generation !== toastGenerationRef.current) return;
      setLastResult(null);
    });

    return () => {
      anim.stop();
    };
  }, [lastResult, toastOpacity]);

  // Sincronización de estado persistente (H3: confiar en AsyncStorage; outage_reports es legacy)
  useEffect(() => {
    let mounted = true;

    const syncLastVote = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.id || !mounted) return;

      let localTimestamp = 0;
      const cached = await readLocalVote(user.id);
      if (cached) localTimestamp = cached.created_at;

      // No aplicar SIN desde caché hasta confirmar con el servidor (evita flash
      // SE FUE → VOLVIÓ por voto huérfano de Expo vs Play / episodio cerrado).
      if (cached?.status === "CON_LUZ" && mounted) {
        setLastVote("CON_LUZ");
        setLastVoteTime(cached.created_at);
      }

      if (mounted) setHydratedFromCache(true);

      const hex = userHexRef.current;
      if (hex) {
        const deviceState = await fetchDeviceHexVoteStateWithRetry(hex);
        if (deviceState && mounted) {
          if (deviceState.open_sin_luz) {
            const serverTs = deviceState.last_at
              ? new Date(deviceState.last_at).getTime()
              : Date.now();
            setLastVote("SIN_LUZ");
            setLastVoteTime(serverTs);
            const currentWriteId = ++writeIdRef.current;
            await writeLocalVote(user.id, "SIN_LUZ", serverTs);
            if (currentWriteId !== writeIdRef.current) return;
            onLocalOutageChange?.(true);
          } else {
            const pendingOffline = await hasPendingOfflineSinLuz();
            if (pendingOffline && cached?.status === "SIN_LUZ" && mounted) {
              setLastVote("SIN_LUZ");
              setLastVoteTime(cached.created_at);
              onLocalOutageChange?.(true);
            } else if (mounted) {
              if (cached?.status === "SIN_LUZ") {
                const currentWriteId = ++writeIdRef.current;
                await clearLocalVote(user.id);
                if (currentWriteId !== writeIdRef.current) return;
              }
              if (deviceState.last_status === "CON_LUZ" && deviceState.last_at) {
                const gridStatus = activeOutageStatusRef.current;
                if (gridStatus === "ACTIVE" || gridStatus === "OUTAGE") {
                  setLastVote(null);
                  setLastVoteTime(null);
                  onLocalOutageChange?.(false);
                } else {
                  const serverTs = new Date(deviceState.last_at).getTime();
                  setLastVote("CON_LUZ");
                  setLastVoteTime(serverTs);
                  const currentWriteId = ++writeIdRef.current;
                  await writeLocalVote(user.id, "CON_LUZ", serverTs);
                  if (currentWriteId !== writeIdRef.current) return;
                  onLocalOutageChange?.(false);
                }
              } else {
                setLastVote(null);
                setLastVoteTime(null);
                onLocalOutageChange?.(false);
              }
            }
          }
        } else if (!deviceState && mounted) {
          // Red débil: si hay episodio pendiente en ESTE hex (remoto o local), mostrar VOLVIÓ
          const pending = await getPendingSinEpisode();
          if (
            pending &&
            pending.h3_index.toLowerCase() === hex.toLowerCase()
          ) {
            setLastVote("SIN_LUZ");
            setLastVoteTime(pending.created_at);
            onLocalOutageChange?.(true);
          }
        }
        return; // H3 es la fuente de verdad; no usar legacy outage_reports
      }

      // Sin hex aún (GPS pending): no promover SIN desde caché/legacy
      if (cached?.status === "SIN_LUZ" && (await hasPendingOfflineSinLuz()) && mounted) {
        setLastVote("SIN_LUZ");
        setLastVoteTime(cached.created_at);
        onLocalOutageChange?.(true);
      }
    };

    syncLastVote();
    return () => {
      mounted = false;
    };
  }, []);

  // Re-sincronizar al cambiar de hex (p. ej. llegas a la zona del remoto)
  useEffect(() => {
    if (!userHex || !hydratedFromCache) return;
    // No sincronizar/limpiar el voto local de GPS cuando estamos inspeccionando una zona guardada remota
    if (activeTarget && !activeTarget.isGps) return;

    let mounted = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.id || !mounted) return;

      const deviceState = await fetchDeviceHexVoteStateWithRetry(userHex);
      if (!mounted) return;

      if (deviceState?.open_sin_luz) {
        const serverTs = deviceState.last_at
          ? new Date(deviceState.last_at).getTime()
          : Date.now();
        await persistSinLuzVote(serverTs);
        return;
      }

      if (!deviceState) {
        // Red débil: recuperamos por episodio pendiente de ESTE hex
        const pending = await getPendingSinEpisode();
        if (
          pending &&
          pending.h3_index.toLowerCase() === userHex.toLowerCase()
        ) {
          await persistSinLuzVote(pending.created_at);
        }
        return;
      }

      // Servidor: no hay open_sin en este hex
      const pending = await getPendingSinEpisode();
      if (await hasPendingOfflineSinLuz()) return;
      if (isPendingSinAwaitingSync(pending)) {
        if (
          pending &&
          pending.h3_index.toLowerCase() === userHex.toLowerCase()
        ) {
          await persistSinLuzVote(pending.created_at);
        }
        return;
      }
      if (
        pending &&
        pending.h3_index.toLowerCase() === userHex.toLowerCase()
      ) {
        await clearPendingSinEpisode();
      }

      const cached = await readLocalVote(user.id);
      if (cached?.status === "SIN_LUZ" || statusRef.current === "SIN_LUZ") {
        setLastVote(null);
        setLastVoteTime(null);
        await clearLocalVote(user.id);
        onLocalOutageChange?.(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [userHex, hydratedFromCache, onLocalOutageChange]);

  // Limpiar voto local al entrar en RESTORED (no mientras sigue RESTORED tras reportar)
  useEffect(() => {
    if (activeTarget && !activeTarget.isGps) return;
    const prev = prevOutageStatusRef.current;
    prevOutageStatusRef.current = activeOutageStatus;

    if (activeOutageStatus !== "RESTORED") return;
    if (prev === "RESTORED") return;

    setLastVote(null);
    setLastVoteTime(null);
    onLocalOutageChange?.(false);
    const clear = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.id) await clearLocalVote(user.id);
    };
    clear();
  }, [activeOutageStatus, onLocalOutageChange, activeTarget?.isGps]);

  // Colmena nueva: limpiar CON_LUZ local si este device no reportó SIN_LUZ
  useEffect(() => {
    if (activeTarget && !activeTarget.isGps) return;
    if (activeOutageStatus !== "ACTIVE" && activeOutageStatus !== "OUTAGE") {
      return;
    }
    if (!userHex) return;

    let mounted = true;
    (async () => {
      const deviceState = await fetchDeviceHexVoteStateWithRetry(userHex);
      // null = red: no limpiar; open_sin = eres reportador, no limpiar CON
      if (!mounted || !deviceState || deviceState.open_sin_luz) return;

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.id || !mounted) return;

      const cached = await readLocalVote(user.id);
      if (cached?.status !== "CON_LUZ" && lastVote !== "CON_LUZ") return;

      setLastVote(null);
      setLastVoteTime(null);
      await clearLocalVote(user.id);
      onLocalOutageChange?.(false);
    })();

    return () => {
      mounted = false;
    };
  }, [activeOutageStatus, userHex, onLocalOutageChange, lastVote, activeTarget?.isGps]);

  const haversineMeters = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ) => {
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
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const sendReport = async (
    status: "SIN_LUZ" | "CON_LUZ",
    gpsVerified?: boolean,
    locationOverride?: { latitude: number; longitude: number },
    forceRemote?: boolean,
  ) => {
    let isRemote = forceRemote !== undefined ? forceRemote : !!locationOverride;
    // Solo validar "Demasiado cerca" si viene del picker manual genérico (forceRemote === undefined)
    if (forceRemote === undefined && locationOverride && initialMapRegion) {
      const dist = haversineMeters(
        initialMapRegion.latitude,
        initialMapRegion.longitude,
        locationOverride.latitude,
        locationOverride.longitude,
      );
      if (dist <= config.report_radius_m) {
        CustomAlert.alert("Demasiado cerca", "Usa el reporte local.");
        return;
      }
    }

    if (reportInFlightRef.current) return;

    if (
      !isRemote &&
      status === "SIN_LUZ" &&
      lastVote === "SIN_LUZ" &&
      !confirmMode
    ) {
      const hex = userHexRef.current;
      if (hex) {
        const deviceState = await fetchDeviceHexVoteStateWithRetry(hex);
        if (deviceState?.open_sin_luz) {
          setLastResult("already_reported");
          onLocalOutageChange?.(true);
          DeviceEventEmitter.emit("refresh_hybrid_screen");
          return;
        }
      }
      // Voto SIN_LUZ local huérfano: dejar pasar al servidor
    }

    reportInFlightRef.current = true;
    setLoading(true);
    setLoadingMessage(
      isRemote
        ? "Enviando reporte..."
        : status === "SIN_LUZ"
          ? "Reportando..."
          : "Confirmando...",
    );

    // Red de seguridad: soltar el spinner, pero NO abortar ni marcar error.
    // Con 4G flojo el OS sigue “con red” y el envío puede tardar; el reporte
    // se encola al timeout del servidor y el botón ya debe verse como enviado.
    const safetyTimer = setTimeout(() => {
      if (!reportInFlightRef.current) return;
      console.warn("[SeFueButton] safety timeout: ocultando spinner");
      setLoading(false);
      setLoadingMessage("");
    }, 8_000);

    try {
      if (!isRemote && status === "SIN_LUZ") {
        await persistSinLuzVote();
        const hex = locationOverride
          ? latLngToUserHex(locationOverride.latitude, locationOverride.longitude)
          : userHexRef.current;
        const lat = locationOverride?.latitude ?? initialMapRegion?.latitude;
        const lng = locationOverride?.longitude ?? initialMapRegion?.longitude;
        if (hex && lat != null && lng != null) {
          await setPendingSinEpisode({
            h3_index: hex,
            lat,
            lng,
            created_at: Date.now(),
            remote: isRemote,
          });
        }
      }

      if (!isRemote) await new Promise((res) => setTimeout(res, 400));

      const result = await reportOutage({
        reportType: isRemote ? "REMOTE" : "MANUAL",
        status,
        gpsVerified: gpsVerified ?? true,
        ...(locationOverride && { locationOverride }),
      });

      if (result.ok) {
        if (result.duplicate && !isRemote && status === "SIN_LUZ") {
          if (result.duplicateReason !== "max_sin_12h") {
            await persistSinLuzVote();
          }
          setLastResult("already_reported");
          const dupMsg =
            DUPLICATE_REASON_MESSAGES[result.duplicateReason ?? ""] ??
            DUPLICATE_REASON_MESSAGES.one_sin_luz_per_zone;
          CustomAlert.alert(dupMsg.title, dupMsg.body);
          DeviceEventEmitter.emit("refresh_hybrid_screen");
        } else if (!isRemote) {
          const now = Date.now();
          if (status === "SIN_LUZ") {
            await persistSinLuzVote(now);
          } else {
            await persistConLuzVote(now);
          }

          if (result.offline) {
            setLastResult("offline");
            CustomAlert.alert(OFFLINE_ALERT_TITLE, OFFLINE_ALERT_BODY);
          } else if (result.queued) {
            setLastResult("queued");
          } else {
            setLastResult(status === "SIN_LUZ" ? "ok_sin_luz" : "ok_con_luz");
            if (!result.duplicate) {
              void recordReportAndCheckRating();
            }
          }

          if (status === "SIN_LUZ" && !result.duplicate) {
            const hex = locationOverride
              ? latLngToUserHex(
                  locationOverride.latitude,
                  locationOverride.longitude,
                )
              : userHexRef.current;
            const lat =
              locationOverride?.latitude ?? initialMapRegion?.latitude;
            const lng =
              locationOverride?.longitude ?? initialMapRegion?.longitude;
            if (hex && lat != null && lng != null) {
              await setPendingSinEpisode({
                h3_index: hex,
                lat,
                lng,
                created_at: Date.now(),
              });
            }
            // Xiaomi/OEM: pedir permiso de batería para recibir el aviso de
            // "¿ya volvió la luz?" con la app cerrada (una sola vez).
            void maybePromptBatteryOptimization();
            // Primera del día: modal de puntos. Las siguientes: gracias + confeti.
            if (!result.offline && !result.queued && !result.missionAward) {
              setHeroCelebration({
                visible: true,
                isHero: false,
                tone: "outage",
              });
            }
          } else if (status === "CON_LUZ") {
            await clearPendingSinEpisode();
            if (!result.offline) {
              const isHero =
                result.soloClose === true ||
                result.gridStatus === "RESTORED";
              if (!result.missionAward) {
                setHeroCelebration({
                  visible: true,
                  isHero,
                  tone: "restore",
                });
              }
              DeviceEventEmitter.emit("trust_should_refresh");
            }
          }

          setWasConfirmation(!!result.confirmed);
          // Flicker check requiere red — no bloquear UI tras reporte offline
          if (status === "SIN_LUZ" && !result.offline) {
            const userId = await getLocalSessionUserId();
            if (userId && (await shouldShowFlickerAlert(userId))) {
              setShowFlickerWarning(true);
            }
          }
          if (!result.offline && !result.duplicate) {
            setTimeout(() => {
              void import("@/services/nicknamePrompt").then((m) =>
                m.maybePromptNicknameAfterReport(),
              );
            }, 2800);
          }
          DeviceEventEmitter.emit("refresh_hybrid_screen");
        } else {
          // Remoto: no cambia el botón local de TU zona, pero guarda el hex
          // para que al llegar allá (aunque la red esté floja) salga VOLVIÓ.
          if (
            status === "SIN_LUZ" &&
            result.duplicateReason !== "max_remote_12h"
          ) {
            const hex = locationOverride
              ? latLngToUserHex(
                  locationOverride.latitude,
                  locationOverride.longitude,
                )
              : null;
            if (hex && locationOverride) {
              await setPendingSinEpisode({
                h3_index: hex,
                lat: locationOverride.latitude,
                lng: locationOverride.longitude,
                created_at: Date.now(),
                remote: true,
              });
            }
          } else if (status === "CON_LUZ" && locationOverride) {
            const hex = latLngToUserHex(
              locationOverride.latitude,
              locationOverride.longitude,
            );
            const pending = await getPendingSinEpisode();
            if (
              pending &&
              pending.h3_index.toLowerCase() === hex.toLowerCase()
            ) {
              await clearPendingSinEpisode();
            }
          }

          if (result.offline) {
            CustomAlert.alert(OFFLINE_ALERT_TITLE, OFFLINE_ALERT_BODY);
          } else if (result.queued) {
            setLastResult("queued");
          } else if (result.duplicate && result.duplicateReason === "max_remote_12h") {
            const dupMsg = DUPLICATE_REASON_MESSAGES.max_remote_12h;
            CustomAlert.alert(dupMsg.title, dupMsg.body);
          } else if (status === "SIN_LUZ" && (result.remotePending || !result.confirmed)) {
            const targetZoneName = activeTarget && !activeTarget.isGps ? activeTarget.name : "esa zona";
            CustomAlert.alert(
              `Reporte enviado en ${targetZoneName} 📍`,
              "Quedó marcado en el mapa. El apagón se confirma (zona roja) cuando alguien en ese lugar también reporta con GPS. Así se evitan reportes a distancia sin respaldo.",
            );
            DeviceEventEmitter.emit("refresh_hybrid_screen");
          } else if (result.confirmed) {
            const targetZoneName = activeTarget && !activeTarget.isGps ? activeTarget.name : "esa zona";
            CustomAlert.alert(
              "¡Gracias!",
              `Tu reporte ayudó a confirmar el apagón en ${targetZoneName}.`,
            );
            DeviceEventEmitter.emit("refresh_hybrid_screen");
          } else {
            const targetZoneName = activeTarget && !activeTarget.isGps ? activeTarget.name : "la zona";
            CustomAlert.alert("¡Gracias!", `Reporte en ${targetZoneName} enviado.`);
            DeviceEventEmitter.emit("refresh_hybrid_screen");
          }
        }
      } else {
        setLastResult(result.error ?? "server");
        if (result.error === "rate_limited") {
          CustomAlert.alert(
            "Espera un momento",
            "El vaivén va muy rápido. Toca de nuevo en un segundo.",
          );
        } else if (result.error === "one_sin_luz_per_zone" && !isRemote) {
          await persistSinLuzVote();
          setLastResult("already_reported");
        }
      }
    } catch {
      setLastResult("server");
    } finally {
      clearTimeout(safetyTimer);
      reportInFlightRef.current = false;
      setLoading(false);
      setLoadingMessage("");
    }
  };

  const handlePressSeFue = () => {
    if (activeTarget && !activeTarget.isGps && activeTarget.lat != null && activeTarget.lng != null) {
      const isPhysicallyThere = initialMapRegion
        ? haversineMeters(
            initialMapRegion.latitude,
            initialMapRegion.longitude,
            activeTarget.lat,
            activeTarget.lng,
          ) <= config.report_radius_m
        : false;

      sendReport(
        "SIN_LUZ",
        isPhysicallyThere,
        {
          latitude: activeTarget.lat,
          longitude: activeTarget.lng,
        },
        !isPhysicallyThere,
      );
    } else {
      sendReport("SIN_LUZ");
    }
  };

  const handlePressVolvio = () => {
    if (activeTarget && !activeTarget.isGps && activeTarget.lat != null && activeTarget.lng != null) {
      const isPhysicallyThere = initialMapRegion
        ? haversineMeters(
            initialMapRegion.latitude,
            initialMapRegion.longitude,
            activeTarget.lat,
            activeTarget.lng,
          ) <= config.report_radius_m
        : false;

      sendReport(
        "CON_LUZ",
        isPhysicallyThere,
        {
          latitude: activeTarget.lat,
          longitude: activeTarget.lng,
        },
        !isPhysicallyThere,
      );
    } else {
      sendReport("CON_LUZ");
    }
  };
  const handleRemoteConfirm = (lat: number, lng: number, status: "SIN_LUZ" | "CON_LUZ" = "SIN_LUZ") => {
    setShowRemotePicker(false);
    // Snap al centro H3: el pin remoto no debe caer en el borde y crear un hex vecino.
    const hex = latLngToUserHex(lat, lng);
    const center = getH3CellCenter(hex);
    sendReport(status, false, {
      latitude: center.latitude,
      longitude: center.longitude,
    });
  };
  const handleShareAfterReport = async () => {
    try {
      await Share.share({ message: SHARE_AFTER_REPORT_MESSAGE });
    } catch {}
  };

  const errorMessage =
    lastResult && !lastResult.startsWith("ok") && lastResult !== "already_reported"
      ? ERROR_MESSAGES[lastResult as ReportOutageError]
      : null;

  const outageStatusesNeedingVote = new Set([
    "ACTIVE",
    "OUTAGE",
    "UNSTABLE",
    "SERVICE_CONFLICT",
    "RESOLVING",
  ]);

  const zoneStillInOutage = outageStatusesNeedingVote.has(
    activeOutageStatus ?? "",
  );

  const isTargetGps = !activeTarget || activeTarget.isGps;
  const effectiveLastVote = isTargetGps
    ? lastVote
    : hasOwnOpenSinLuz || isReporter
      ? "SIN_LUZ"
      : // Del voto remoto solo se rescata el CON_LUZ, que es lo que desbloquea
        // «ya confirmaste». Un SIN_LUZ sin episodio abierto ya está cerrado y
        // no debe volver a ofrecer «volvió la luz».
        targetVote?.lastStatus === "CON_LUZ"
        ? "CON_LUZ"
        : null;
  const effectiveLastVoteTime = isTargetGps
    ? lastVoteTime
    : (targetVote?.lastAt ?? null);
  const effectiveIsReporter = isReporter;
  const effectiveHasOwnOpenSinLuz = hasOwnOpenSinLuz;

  /** Colmena confirmada y vecino sin SIN_LUZ → AQUÍ HAY LUZ / CONFIRMAR APAGÓN. */
  const showCommunityVoteButtons =
    isColmenaActive &&
    !effectiveIsReporter &&
    effectiveLastVote !== "SIN_LUZ" &&
    !effectiveHasOwnOpenSinLuz;

  return (
    <View style={styles.wrapper}>
      <Animated.View
        style={[styles.toastContainer, { opacity: toastOpacity }]}
        pointerEvents={lastResult ? "auto" : "none"}
      >
        <View style={styles.toastContent}>
          <View style={styles.toastHeader}>
            <Ionicons
              name={
                lastResult?.startsWith("ok") ||
                lastResult === "already_reported" ||
                lastResult === "synced" ||
                lastResult === "queued"
                  ? "checkmark"
                  : lastResult === "offline"
                    ? "cloud-upload"
                    : "alert"
              }
              size={20}
              color={
                lastResult?.startsWith("ok") ||
                lastResult === "already_reported" ||
                lastResult === "synced" ||
                lastResult === "queued"
                  ? "#4ade80"
                  : lastResult === "offline"
                    ? "#38bdf8"
                    : "#f87171"
              }
            />
            <Text style={styles.toastTitle}>
              {lastResult === "ok_sin_luz"
                ? "Reporte enviado"
                : lastResult === "ok_con_luz"
                  ? heroCelebration.isHero
                    ? "Confirmación registrada"
                    : "Aviso registrado"
                  : lastResult === "offline"
                    ? OFFLINE_TOAST
                    : lastResult === "queued"
                      ? QUEUED_TOAST
                    : lastResult === "synced"
                      ? syncedToastText
                      : lastResult === "already_reported"
                        ? "Ya reportaste aquí. Espera confirmación."
                        : errorMessage}
            </Text>
          </View>
          {lastResult === "ok_sin_luz" && (
            <Pressable
              onPress={handleShareAfterReport}
              style={styles.toastShareButton}
            >
              <Text style={styles.toastShareLabel}>Compartir</Text>
            </Pressable>
          )}
        </View>
      </Animated.View>

      <View style={styles.buttonsContainer}>
        {effectiveLastVote === "CON_LUZ" &&
        activeOutageStatus !== "RESTORED" &&
        Date.now() - (effectiveLastVoteTime || 0) < 5 * 1000 ? (
          <View style={styles.successContainer}>
            <Ionicons name="flash" size={20} color="#10b981" />
            <Text style={styles.successLabel}>Confirmado</Text>
          </View>
        ) : effectiveLastVote === "CON_LUZ" &&
          zoneStillInOutage &&
          (activeOutageStatus === "RESOLVING" ||
            activeOutageStatus === "SERVICE_CONFLICT") ? (
          <View style={{ flex: 1, gap: 10 }}>
            <View style={styles.successContainer}>
              <Ionicons name="checkmark-circle" size={20} color="#10b981" />
              <Text style={styles.successLabel}>
                YA CONFIRMASTE QUE HAY SERVICIO
              </Text>
            </View>
            <Pressable
              onPress={handlePressSeFue}
              disabled={loading}
              style={({ pressed }) => [
                styles.againButton,
                pressed && styles.pressed,
                loading && styles.disabled,
              ]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="flash-off" size={24} color="#fff" />
                  <View style={styles.againLabelWrap}>
                    <Text style={styles.againTitle}>Se fue de nuevo</Text>
                    <Text style={styles.againSub}>
                      Toca aquí si la luz se apagó de nuevo
                    </Text>
                  </View>
                </>
              )}
            </Pressable>
          </View>
        ) : (isTargetGps ? (effectiveIsReporter || effectiveHasOwnOpenSinLuz) : (effectiveIsReporter || effectiveLastVote === "SIN_LUZ" || effectiveHasOwnOpenSinLuz)) ? (
          <Pressable
            onPress={handlePressVolvio}
            disabled={loading}
            style={styles.secondaryButton}
          >
            {loading ? (
              <ActivityIndicator color="#10b981" />
            ) : (
              <Text style={styles.secondaryLabel}>
                {activeTarget && !activeTarget.isGps
                  ? `Volvió en ${activeTarget.name}`
                  : "Volvió la luz"}
              </Text>
            )}
          </Pressable>
        ) : showCommunityVoteButtons ? (
          <View style={{ flexDirection: "row", gap: 10, flex: 1 }}>
            <Pressable
              onPress={handlePressVolvio}
              disabled={loading}
              style={[
                styles.secondaryButton,
                { flex: 1, borderColor: "#10b981" },
              ]}
            >
              {loading ? (
                <ActivityIndicator color="#10b981" />
              ) : (
                <Text style={[styles.secondaryLabel, { fontSize: 12 }]}>
                  {activeTarget && !activeTarget.isGps
                    ? `Hay luz en ${activeTarget.name}`
                    : activeOutageStatus === "RESOLVING"
                    ? "Sí, ya volvió"
                    : "Hay servicio"}
                </Text>
              )}
            </Pressable>
            <Pressable
              onPress={handlePressSeFue}
              disabled={loading}
              style={[
                styles.primaryButton,
                { flex: 1, backgroundColor: LuzRD.primary },
              ]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={[styles.primaryLabel, { fontSize: 12 }]}>
                  {activeTarget && !activeTarget.isGps
                    ? `Sin luz en ${activeTarget.name}`
                    : activeOutageStatus === "RESOLVING"
                    ? "Sigue sin luz"
                    : confirmMode
                      ? "Confirmar apagón"
                      : "Se fue la luz"}
                </Text>
              )}
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={handlePressSeFue}
            disabled={loading}
            style={styles.primaryButton}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryLabel}>
                {activeTarget && !activeTarget.isGps
                  ? confirmMode
                    ? `CONFIRMAR EN ${activeTarget.name.toUpperCase()}`
                    : `SE FUE EN ${activeTarget.name.toUpperCase()} 🔌`
                  : activeOutageStatus === "UNSTABLE"
                  ? "¡SE FUE DE NUEVO! ⚠️"
                  : activeOutageStatus === "RESTORED"
                    ? "OTRA VEZ SE FUE 🕯️"
                    : confirmMode && effectiveLastVote !== "CON_LUZ"
                      ? "CONFIRMAR APAGÓN"
                      : "¡SE FUE LA LUZ! 🔌"}
              </Text>
            )}
          </Pressable>
        )}
      </View>

      <Pressable
        onPress={() => setShowRemotePicker(true)}
        style={({ pressed }) => [
          styles.remoteButton,
          pressed && styles.pressed
        ]}
      >
        <Text style={styles.remoteLabel}>📍 Reportar remoto</Text>
      </Pressable>

      <ReportRemoteMapPicker
        visible={showRemotePicker}
        onClose={() => setShowRemotePicker(false)}
        onConfirm={handleRemoteConfirm}
        initialRegion={initialMapRegion}
        reportRadiusM={config.report_radius_m}
        savedZones={savedZones}
        grids={grids}
      />

      <HeroLightCelebration
        visible={heroCelebration.visible}
        isHero={heroCelebration.isHero}
        tone={heroCelebration.tone}
        onClose={() =>
          setHeroCelebration((prev) => ({ ...prev, visible: false }))
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: "100%", alignItems: "center" },
  toastContainer: {
    position: "absolute",
    bottom: 100,
    backgroundColor: "#1e293b",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#334155",
  },
  toastContent: { alignItems: "center", gap: 8 },
  toastHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  toastTitle: { color: "#fff", fontWeight: "bold" },
  toastWarning: { color: "#fbbf24" },
  toastShareButton: { backgroundColor: "#334155", padding: 8, borderRadius: 8 },
  toastShareLabel: { color: "#fff" },
  buttonsContainer: { flexDirection: "row", gap: 12, width: "100%", minHeight: 56 },
  primaryButton: {
    flex: 1,
    backgroundColor: LuzRD.primary,
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: LuzRD.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: "#10b981",
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryLabel: { color: "#fff", fontWeight: "900" },
  primaryLabelConfirm: { color: "#fff", fontWeight: "900", fontSize: 12 },
  primarySubLabel: { color: "#fff", fontSize: 10 },
  secondaryLabel: { color: "#10b981", fontWeight: "900" },
  successContainer: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  successLabel: {
    color: "#10b981",
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 0.5,
  },
  againButton: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#ea580c",
    borderWidth: 2,
    borderColor: "#fdba74",
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    minHeight: 64,
    shadowColor: "#ea580c",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 6,
  },
  againLabelWrap: {
    flex: 1,
    alignItems: "center",
  },
  againTitle: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 15,
    letterSpacing: 0.6,
    textAlign: "center",
    textTransform: "uppercase",
  },
  againSub: {
    color: "rgba(255, 255, 255, 0.92)",
    fontWeight: "700",
    fontSize: 11,
    marginTop: 2,
    textAlign: "center",
  },
  remoteButton: {
    marginTop: 16,
    backgroundColor: "rgba(148, 163, 184, 0.1)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)",
  },
  remoteLabel: { 
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  primaryLabelWrap: { alignItems: "center" },
  singleButton: { flex: 1 },
});
