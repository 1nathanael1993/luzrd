import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import Constants from "expo-constants";
import { useFonts } from "expo-font";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { AppState, DeviceEventEmitter, Platform } from "react-native";
import "react-native-reanimated";

import { CustomAlert, CustomAlertProvider } from "@/components/CustomAlert";
import { BatteryPermissionProvider } from "@/components/BatteryPermissionModal";
import { GooglePlayRatingModal } from "@/components/GooglePlayRatingModal";
import { MissionAwardHost } from "@/components/community/MissionAwardHost";
import { UsernamePromptHost } from "@/components/community/UsernamePromptHost";
import { ForceUpdateGate } from "@/components/ForceUpdateGate";
import { useColorScheme } from "@/components/useColorScheme";
import { supabase } from "@/lib/supabase";
import { initSentry, Sentry } from "@/lib/sentry";
import {
  ACTION_NUDGE_NO,
  ACTION_NUDGE_YES,
  ACTION_YES,
  ACTION_NEIGHBOR_NO,
  ACTION_NEIGHBOR_YES,
  ACTION_RESTORE_CHAIN_NO,
  ACTION_RESTORE_CHAIN_YES,
  ACTION_RESTORE_PASSIVE_NO,
  ACTION_RESTORE_PASSIVE_YES,
  RESTORE_CHAIN_CATEGORY_ID,
  RESTORE_PASSIVE_CATEGORY_ID,
  checkRestoreSignalsNow,
  setupNotificationCategories,
  setupNotificationChannel,
  startBackgroundOutageDetection,
  startForegroundRestoreWatch,
  stopForegroundRestoreWatch,
} from "@/services/backgroundOutageDetector";
import { reportOutage } from "@/services/reports";
import { isOAuthGated } from "@/services/oauthGate";
import { updateProfileLocation } from "@/services/zoneStatus";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as Linking from "expo-linking";
import { getHardwareId } from "@/lib/hardwareIdentity";
import { initOfflineSyncDaemon } from "@/services/offlineQueue";
import {
  ensureAppSession,
  IDENTITY_SETTLED_EVENT,
} from "@/services/sessionReady";
import {
  savePendingReferrer,
  processPendingReferralIfAny,
} from "@/services/community";
import { readPlayInstallReferralCode } from "@/services/referralAttribution";
import {
  buildRestoreChainBody,
  buildRestoreNudgeBody,
  isGenericRestoreBody,
  resolveRestorePlaceLabel,
} from "@/lib/placeLabel";
import {
  claimNotificationResponse,
  CLAIM_MODAL_TTL_MS,
  submitScopedNotificationVote,
} from "@/services/notificationActions";
import { registerBackgroundNotificationTask } from "@/services/backgroundNotificationTask";
import {
  applyOutagePushHintToWidget,
  pushMiZonaWidgetUpdate,
  refreshMiZonaSnapshotFromServer,
} from "@/services/miZonaWidget";
import { prefetchAppTabs } from "@/lib/tabPrefetch";
import { notifyRecentMissionAward } from "@/services/missionAwards";

let pendingAwardTimer: ReturnType<typeof setTimeout> | null = null;

/** Premios ganados con la app cerrada (p. ej. un referido que ya reportó). */
function claimPendingMissionAwardsSoon() {
  if (pendingAwardTimer) clearTimeout(pendingAwardTimer);
  pendingAwardTimer = setTimeout(() => {
    pendingAwardTimer = null;
    if (isOAuthGated()) return;
    void notifyRecentMissionAward();
  }, 2500);
}

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary
} from "expo-router";

export let globalPendingNavigation: { lat: number; lng: number } | null = null;

/** Hermes no permite asignar a un `export let` desde otro modulo (TypeError). */
export function setGlobalPendingNavigation(
  coords: { lat: number; lng: number } | null,
): void {
  globalPendingNavigation = coords;
}

export function clearGlobalPendingNavigation(): void {
  globalPendingNavigation = null;
}

// Telemetría: no-op sin DSN; nunca tumba el arranque
initSentry();

// Configuración global de notificaciones (primer plano)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: "(tabs)",
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync().catch(() => {});

function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
    "PlusJakartaSans-Regular": require("../assets/fonts/PlusJakartaSans-Regular.ttf"),
    "PlusJakartaSans-Medium": require("../assets/fonts/PlusJakartaSans-Medium.ttf"),
    "PlusJakartaSans-SemiBold": require("../assets/fonts/PlusJakartaSans-SemiBold.ttf"),
    "PlusJakartaSans-Bold": require("../assets/fonts/PlusJakartaSans-Bold.ttf"),
    "PlusJakartaSans-ExtraBold": require("../assets/fonts/PlusJakartaSans-ExtraBold.ttf"),
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
      prefetchAppTabs();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

export default Sentry.wrap(RootLayout);

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const router = useRouter();

  useEffect(() => {
    const isExpoGo =
      Constants.appOwnership === "expo" ||
      Constants.executionEnvironment === "storeClient";

    // Iniciar el demonio de sincronización inteligente de la cola
    const cleanupDaemon = initOfflineSyncDaemon();

    // Pedir permiso de ubicación al montar
    Location.requestForegroundPermissionsAsync().catch(() => {});

    // Función compartida para procesar respuestas de notificaciones (tanto en caliente como en frío)
    const handleNotificationResponse = async (response: Notifications.NotificationResponse) => {
      const actionId = response.actionIdentifier;
      const data = response.notification.request.content.data;

      // Durante Google OAuth el deep link / AppState puede reabrir la última
      // notificación y votar SIN + saltar a Inicio. Ignorar en esa ventana.
      if (isOAuthGated()) {
        console.log("[RootLayout] OAuth gate: ignoring notification response");
        await Notifications.clearLastNotificationResponseAsync().catch(() => {});
        return;
      }

      // Dedup: botones nativos (race foreground/background) + tap al cuerpo
      // (modal CustomAlert). Sin esto, getLastNotificationResponseAsync reabre
      // el diálogo «¿Ya volvió la luz?» en cada Reload de Metro.
      const notifId = response.notification.request.identifier;
      const isDefaultTap =
        actionId === Notifications.DEFAULT_ACTION_IDENTIFIER;
      const claimed = await claimNotificationResponse(
        notifId,
        actionId,
        isDefaultTap ? CLAIM_MODAL_TTL_MS : undefined,
      );
      if (!claimed) {
        await Notifications.clearLastNotificationResponseAsync().catch(
          () => {},
        );
        return;
      }

      const categoryId =
        response.notification.request.content.categoryIdentifier;

      const submitGridVote = async (status: "SIN_LUZ" | "CON_LUZ") => {
        return submitScopedNotificationVote(status, data ?? {}, {
          allowPendingEpisodeFallback:
            data?.type === "RESTORE_CHAIN_REQUEST" ||
            data?.type === "RESTORE_PASSIVE_REQUEST",
        });
      };

      // 0. Detección pasiva: ¿ya te llegó la luz? (solo reportante)
      if (
        actionId === ACTION_RESTORE_PASSIVE_YES ||
        actionId === ACTION_RESTORE_PASSIVE_NO
      ) {
        try {
          if (actionId === ACTION_RESTORE_PASSIVE_YES) {
            await submitScopedNotificationVote("CON_LUZ", data ?? {}, {
              allowPendingEpisodeFallback: true,
            });
          }
        } catch (err) {
          console.error("RESTORE_PASSIVE:", err);
        }
        await Notifications.dismissAllNotificationsAsync();
        return;
      }

      // 0.5 Cadena / restore-nudge: otro reportante dijo que volvió, o "¿ya tienes luz?"
      if (
        actionId === ACTION_RESTORE_CHAIN_YES ||
        actionId === ACTION_RESTORE_CHAIN_NO
      ) {
        try {
          await submitScopedNotificationVote(
            actionId === ACTION_RESTORE_CHAIN_YES ? "CON_LUZ" : "SIN_LUZ",
            data ?? {},
            { allowPendingEpisodeFallback: true },
          );
        } catch (err) {
          console.error("RESTORE_CHAIN:", err);
        }
        await Notifications.dismissAllNotificationsAsync();
        return;
      }

      if (
        data?.type === "RESTORE_CHAIN_REQUEST" ||
        data?.type === "RESTORE_PASSIVE_REQUEST" ||
        categoryId === RESTORE_CHAIN_CATEGORY_ID ||
        categoryId === RESTORE_PASSIVE_CATEGORY_ID
      ) {
        if (actionId === Notifications.DEFAULT_ACTION_IDENTIFIER) {
          // Tap en el cuerpo: diálogo con contexto del LUGAR del reporte
          const latNum = typeof data?.lat === "number" ? data.lat : typeof data?.lat === "string" ? parseFloat(data.lat) : undefined;
          const lngNum = typeof data?.lng === "number" ? data.lng : typeof data?.lng === "string" ? parseFloat(data.lng) : undefined;
          const incomingPlace =
            typeof data?.place_label === "string" ? data.place_label.trim() : "";
          const place =
            incomingPlace ||
            (await resolveRestorePlaceLabel(latNum, lngNum));
          const isChainTitle =
            typeof data?.title === "string" &&
            data.title.toLowerCase().includes("han reportado");
          const rawBody = typeof data?.body === "string" ? data.body : "";
          const bodyText =
            rawBody.trim() && !isGenericRestoreBody(rawBody)
              ? rawBody
              : isChainTitle
                ? buildRestoreChainBody(place)
                : buildRestoreNudgeBody(place);

          CustomAlert.alert(
            (typeof data?.title === "string" && data.title) || "💡 ¿Ya volvió la luz?",
            bodyText,
            [
              {
                text: "Sigo sin luz 🔌",
                style: "destructive",
                onPress: () =>
                  submitScopedNotificationVote("SIN_LUZ", data ?? {}, {
                    allowPendingEpisodeFallback: true,
                  }),
              },
              {
                text: "Sí, llegó la luz 💡",
                style: "default",
                onPress: () =>
                  submitScopedNotificationVote("CON_LUZ", data ?? {}, {
                    allowPendingEpisodeFallback: true,
                  }),
              },
            ]
          );
          await Notifications.dismissAllNotificationsAsync();
          return;
        }
      }

      // 1. Nudge "¿Llegó la vuelta?" — CON_LUZ solo con confirmación en app (evita votos fantasma)
      // También H3_VERIFICATION_REQUEST (mismo categoryId NUDGE_CHECK).
      if (
        data &&
        (data.type === "VERIFICATION_REQUEST" ||
          data.type === "H3_VERIFICATION_REQUEST") &&
        (actionId === ACTION_NUDGE_YES || actionId === ACTION_NUDGE_NO)
      ) {
        console.log(`Notificación Nudge: Usuario respondió ${actionId}`);

        if (actionId === ACTION_NUDGE_YES) {
          CustomAlert.alert(
            "¿Confirmas que ya hay luz?",
            "Solo confirma si la luz volvió en esa zona. Un toque accidental aquí cuenta como voto.",
            [
              { text: "Cancelar", style: "cancel" },
              {
                text: "Sí, ya volvió",
                onPress: async () => {
                  try {
                    await submitScopedNotificationVote("CON_LUZ", data ?? {});
                  } catch (err) {
                    console.error("Notificación Nudge CON_LUZ:", err);
                  }
                },
              },
            ],
          );
        } else {
          try {
            await submitScopedNotificationVote("SIN_LUZ", data ?? {});
          } catch (err) {
            console.error("Notificación Nudge SIN_LUZ:", err);
          }
        }

        await Notifications.dismissAllNotificationsAsync();
        return;
      }

      // 1.5 Manejo de Notificaciones NEIGHBOR_CHECK (Verificación de vecino)
      // Solo GPS físico. Monitores de zona reciben OUTAGE_ALERT (source=zone_monitor).
      if (data && data.type === "NEIGHBOR_VERIFICATION_REQUEST") {
        if (data.source === "zone_monitor") {
          if (data.lat != null && data.lng != null) {
            globalPendingNavigation = {
              lat: Number(data.lat),
              lng: Number(data.lng),
            };
          }
          router.replace("/(tabs)");
          await Notifications.dismissAllNotificationsAsync();
          return;
        }
        if (actionId === ACTION_NEIGHBOR_YES || actionId === ACTION_NEIGHBOR_NO) {
          console.log(`Notificación Vecino: Respondió ${actionId} para reporte ${data.report_id}`);

          try {
            if (actionId === ACTION_NEIGHBOR_YES) {
              await submitScopedNotificationVote("SIN_LUZ", data ?? {});
            }

            // Procesamiento silencioso en background (legacy trust / verificación)
            (supabase.rpc as any)("process_neighbor_vote", {
              p_report_id: data.report_id,
              p_voter_id: (await supabase.auth.getUser()).data.user?.id,
              p_vote_status: actionId,
            }).then(({ data: res, error: rpcError }: { data: any; error: any }) => {
                if (!rpcError) {
                    console.log("Notificación Vecino: Voto procesado silenciosamente:", res);
                    // 🚀 REFRESH INMEDIATO TRAS VOTO DE VECINO
                    DeviceEventEmitter.emit("refresh_hybrid_screen");
                } else {
                    console.error("Notificación Vecino: Error RPC:", rpcError);
                }
            });

          } catch (err) {
            console.error("Notificación Vecino: Error al votar:", err);
          }

          await Notifications.dismissAllNotificationsAsync();
          return;
        } else if (actionId === Notifications.DEFAULT_ACTION_IDENTIFIER) {
          // Tap en el cuerpo de la notificación: abrir diálogo interactivo estilo LuzRD
          const neighborBody =
            typeof data.body === "string" && data.body.trim()
              ? data.body
              : "Un vecino reportó un apagón cerca de ti. ¿También se fue la luz?";
          CustomAlert.alert(
            typeof data.title === "string" ? data.title : "🔌 ¿Se fue por ahí?",
            neighborBody,
            [
              {
                text: "No, tengo luz 💡",
                style: "cancel",
                onPress: async () => {
                  const { data: { user } } = await supabase.auth.getUser();
                  await (supabase.rpc as any)("process_neighbor_vote", {
                    p_report_id: data.report_id,
                    p_voter_id: user?.id,
                    p_vote_status: ACTION_NEIGHBOR_NO,
                  });
                  DeviceEventEmitter.emit("refresh_hybrid_screen");
                }
              },
              {
                text: "Sí, se fue 🕯️",
                style: "default",
                onPress: async () => {
                  await submitGridVote("SIN_LUZ");
                  const { data: { user } } = await supabase.auth.getUser();
                  await (supabase.rpc as any)("process_neighbor_vote", {
                    p_report_id: data.report_id,
                    p_voter_id: user?.id,
                    p_vote_status: ACTION_NEIGHBOR_YES,
                  });
                  DeviceEventEmitter.emit("refresh_hybrid_screen");
                }
              }
            ]
          );
          await Notifications.dismissAllNotificationsAsync();
          return;
        }
      }

      // 1.6 Monitor remoto (zona guardada, sin GPS fresco): SOLO aviso, sin voto
      if (
        data &&
        data.type === "OUTAGE_ALERT" &&
        data.source === "zone_monitor"
      ) {
        if (data.lat != null && data.lng != null) {
          globalPendingNavigation = {
            lat: Number(data.lat),
            lng: Number(data.lng),
          };
        }
        const zoneLabel =
          typeof data.zone_name === "string" && data.zone_name.trim()
            ? data.zone_name.trim()
            : "tu zona guardada";
        CustomAlert.alert(
          typeof data.title === "string"
            ? data.title
            : "🕯️ Apagón reportado",
          typeof data.body === "string"
            ? data.body
            : `Reportaron que se fue la luz en ${zoneLabel}.`,
          [
            {
              text: "Entendido",
              style: "cancel",
              onPress: () => router.replace("/(tabs)"),
            },
            {
              text: "Ver en mapa",
              style: "default",
              onPress: () => router.replace("/(tabs)"),
            },
          ],
        );
        await Notifications.dismissAllNotificationsAsync();
        return;
      }

      if (data && (data.type === "SCHEDULED_MAINTENANCE" || data.type === "OFFICIAL_OUTAGE_NOTICE")) {
        if (data.lat != null && data.lng != null) {
          globalPendingNavigation = {
            lat: Number(data.lat),
            lng: Number(data.lng),
          };
        }
        CustomAlert.alert(
          typeof data.title === "string"
            ? data.title
            : data.type === "OFFICIAL_OUTAGE_NOTICE"
              ? "🕯️ Avería oficial reportada"
              : "⚠️ Mantenimiento programado",
          typeof data.body === "string"
            ? data.body
            : data.type === "OFFICIAL_OUTAGE_NOTICE"
              ? "La distribuidora reporta una avería en tu zona."
              : "La distribuidora realizará trabajos en tu zona. Es posible que el servicio se interrumpa.",
          [
            {
              text: "Entendido",
              style: "cancel",
              onPress: () => router.replace("/(tabs)"),
            },
            {
              text: "Ver en mapa",
              style: "default",
              onPress: () => router.replace("/(tabs)"),
            },
          ],
        );
        await Notifications.dismissAllNotificationsAsync();
        return;
      }

      // 1.7 Respuesta en el chat: abrir Comunidad, no Inicio
      if (
        data &&
        (data.type === "COMMUNITY_REPLY" || data.type === "community_reply")
      ) {
        router.replace("/(tabs)/community");
        await Notifications.dismissAllNotificationsAsync();
        return;
      }

      // 2. Manejo de Push Notifications (Tap normal para abrir app - Efecto Colmena / Nudge sin botón)
      // Incluye H3_VERIFICATION_REQUEST en tap al cuerpo para no caer al reporte local de predicción.
      if (
        data &&
        (data.type === "OUTAGE_ALERT" ||
          data.type === "VERIFICATION_REQUEST" ||
          data.type === "H3_VERIFICATION_REQUEST" ||
          data.type === "SCHEDULED_MAINTENANCE" ||
          data.type === "OFFICIAL_OUTAGE_NOTICE")
      ) {
        console.log(
          "Notificación: Push recibida, redirigiendo al mapa...",
          data,
          );

          if (data.lat != null && data.lng != null) {
            // Guardar en variable global para que OutageMap lo consuma apenas se monte
            globalPendingNavigation = {
              lat: Number(data.lat),
              lng: Number(data.lng),
            };
          }

          router.replace("/(tabs)");
          return; // Salir para no ejecutar la lógica de predicción local
        }

        // 3. Manejo de Notificaciones Locales (Predicción de apagones)
        // Acción "No, todo bien" (ACTION_NO) -> Simplemente cerramos la notificación y no hacemos reporte
        if (actionId === "NO_OUTAGE") {
          console.log(
            "Notificación Local: Usuario indicó que NO se fue la luz.",
          );
          // Opcional: Podrías hacer un dismiss de todas las notificaciones de este canal
          await Notifications.dismissAllNotificationsAsync();
          return;
        }

        // Acción "¡Sí, se fue!" o tap en el cuerpo de la notificación LOCAL
        // (detector WiFi). Nunca para restore/nudge: eso reportaría el GPS actual.
        const isLocalDetector =
          (!data?.type || data?.type === "LOCAL_OUTAGE_HINT") &&
          categoryId !== RESTORE_CHAIN_CATEGORY_ID &&
          categoryId !== RESTORE_PASSIVE_CATEGORY_ID;
        if (
          isLocalDetector &&
          (actionId === ACTION_YES ||
            actionId === Notifications.DEFAULT_ACTION_IDENTIFIER)
        ) {
          console.log(
            "Notificación Local: Iniciando reporte por acción del usuario...",
          );

          try {
            // Ejecutar el reporte
            const result = await reportOutage({
              reportType: "AUTOMATIC_PREDICTION",
              status: "SIN_LUZ",
              gpsVerified: true,
            });

            if (result.ok) {
              console.log("Notificación Local: Reporte enviado con éxito.");
              // Navegar a la pestaña principal y disparar refresh
              router.replace("/(tabs)");
              setTimeout(() => {
                DeviceEventEmitter.emit("refresh_hybrid_screen");
              }, 500);
            } else {
              console.warn(
                "Notificación Local: Fallo al enviar reporte:",
                result.error,
              );
            }
          } catch (err) {
            console.error(
              "Notificación Local: Error crítico en respuesta:",
              err,
            );
          }
        }
    };

    // Listener para respuestas en caliente (app abierta o en background)
    const subscription: Notifications.EventSubscription = Notifications.addNotificationResponseReceivedListener(
      async (response) => {
        await handleNotificationResponse(response);
        await Notifications.clearLastNotificationResponseAsync();
      }
    );

    // Push recibida (app en primer plano): refresca widget sin abrir el mapa
    const receivedSub = Notifications.addNotificationReceivedListener(
      (notification) => {
        if (Platform.OS !== "android") return;
        const data = notification.request.content.data as {
          type?: string;
          h3_index?: string;
          status?: string;
          confirmed?: boolean | string;
        };
        if (
          data?.type === "OUTAGE_ALERT" ||
          data?.type === "NEIGHBOR_VERIFICATION_REQUEST" ||
          data?.type === "VERIFICATION_REQUEST"
        ) {
          applyOutagePushHintToWidget(data).catch(() => {});
        }
      },
    );

    // Procesar la notificación que abrió la app en frío (cold start) si existe
    setTimeout(() => {
      Notifications.getLastNotificationResponseAsync()
        .then(async (response) => {
          if (response) {
            console.log("[RootLayout] Procesando notificación de cold start:", response);
            await handleNotificationResponse(response);
            await Notifications.clearLastNotificationResponseAsync();
          }
        })
        .catch((err) => {
          console.error("[RootLayout] Error al obtener última notificación de cold start:", err);
        });
    }, 1200);

    let appStateSub: ReturnType<typeof AppState.addEventListener> | null = null;
    if (!isExpoGo) {
      checkRestoreSignalsNow().catch(() => {});
      startBackgroundOutageDetection();
      startForegroundRestoreWatch();
      appStateSub = AppState.addEventListener("change", (next) => {
        if (next === "active") {
          if (isOAuthGated()) {
            // Custom Tabs / OAuth: no evaluar WiFi (falsos “se fue la luz”).
            import("@/services/backgroundOutageDetector")
              .then((m) => m.resyncDetectorSensorsQuiet())
              .catch(() => {});
          } else {
            checkRestoreSignalsNow().catch(() => {});
            claimPendingMissionAwardsSoon();
          }
          startForegroundRestoreWatch();
          if (Platform.OS === "android") {
            refreshMiZonaSnapshotFromServer()
              .then((snap) => pushMiZonaWidgetUpdate(snap))
              .catch(() => {});
          }
        } else {
          stopForegroundRestoreWatch();
        }
      });
    }

    // Solicitar permisos de notificación explícitamente y configurar canales/categorías
    Notifications.requestPermissionsAsync().then(({ status }) => {
      if (status === "granted") {
        setupNotificationCategories();
        setupNotificationChannel();
      }
    });

    if (!isExpoGo) {
      registerBackgroundNotificationTask();
    }

    // Manejo de enlaces de referidos (?ref=@apodo o ?ref=codigo)
    const handleIncomingUrl = async (rawUrl: string | null) => {
      if (!rawUrl) return;
      try {
        const parsed = Linking.parse(rawUrl);
        const ref =
          parsed.queryParams?.ref ||
          parsed.queryParams?.referral ||
          parsed.queryParams?.r;
        if (typeof ref === "string" && ref.trim()) {
          await savePendingReferrer(ref.trim());
          const deviceHash = await getHardwareId();
          await processPendingReferralIfAny(deviceHash);
        }
      } catch (err) {
        console.warn("[RootLayout] handleIncomingUrl error:", err);
      }
    };

    Linking.getInitialURL().then(handleIncomingUrl).catch(() => {});
    const linkSub = Linking.addEventListener("url", (event) => {
      handleIncomingUrl(event.url);
    });

    const captureAndProcessReferral = async () => {
      try {
        const deviceHash = await getHardwareId();
        const playRef = await readPlayInstallReferralCode();
        if (playRef) await savePendingReferrer(playRef);
        await processPendingReferralIfAny(deviceHash);
      } catch {
        // silencioso: se reintenta en IDENTITY_SETTLED / próxima apertura
      }
    };

    void ensureAppSession().then((sessionUser) => {
      const userId = sessionUser?.id;
      if (!userId) return;

      void captureAndProcessReferral();
      claimPendingMissionAwardsSoon();

      require("@/services/pushToken")
        .registerPushToken()
        .catch(() => {});

      Location.requestForegroundPermissionsAsync()
        .then(({ status }) =>
          status === "granted"
            ? Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Low,
              })
            : null,
        )
        .then(
          (loc) =>
            loc &&
            updateProfileLocation(
              userId,
              loc.coords.latitude,
              loc.coords.longitude,
            ),
        )
        .catch(() => {});
    });

    // Tras login Google / migración de hardware: volver a vincular referido pendiente
    // (y el SQL ya migra filas existentes de user_referrals).
    const identitySub = DeviceEventEmitter.addListener(
      IDENTITY_SETTLED_EVENT,
      () => {
        void captureAndProcessReferral();
        claimPendingMissionAwardsSoon();
      },
    );

    return () => {
      subscription.remove();
      receivedSub.remove();
      linkSub.remove();
      identitySub.remove();
      cleanupDaemon();
      appStateSub?.remove();
      stopForegroundRestoreWatch();
    };
  }, []);

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <ForceUpdateGate>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="ranking" options={{ headerShown: false }} />
          <Stack.Screen name="light-devil" options={{ headerShown: false }} />
          <Stack.Screen name="auth" options={{ headerShown: false }} />
          <Stack.Screen
            name="oauth"
            options={{ headerShown: false, animation: "none" }}
          />
          <Stack.Screen name="modal" options={{ presentation: "modal" }} />
          <Stack.Screen
            name="widget-action"
            options={{
              presentation: "transparentModal",
              headerShown: false,
              animation: "fade",
            }}
          />
        </Stack>
      </ForceUpdateGate>
      <CustomAlertProvider />
      <BatteryPermissionProvider />
      <GooglePlayRatingModal />
      <MissionAwardHost />
      <UsernamePromptHost />
    </ThemeProvider>
  );
}
