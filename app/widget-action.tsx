import { CustomAlert } from '@/components/CustomAlert';
import { LuzRD } from '@/constants/Colors';
import { setLastKnownCoords } from '@/lib/lastKnownLocation';
import { latLngToUserHex } from '@/lib/h3-grid';
import { supabase } from '@/lib/supabase';
import { fetchDeviceHexVoteStateWithRetry } from '@/services/deviceVoteState';
import { recordLocalVote } from '@/services/localVoteState';
import {
  publishMiZonaSnapshot,
  readMiZonaSnapshot,
  type WidgetActionIntent,
} from '@/services/miZonaWidget';
import { setPendingSinEpisode } from '@/services/pendingSinEpisode';
import {
  getCurrentPosition,
  getLocalSessionUserId,
  reportOutage,
} from '@/services/reports';
import { markWidgetReport } from '@/services/widgetReportBridge';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  DeviceEventEmitter,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type PrefetchedCoords = {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
};

function normalizeStatus(raw: unknown): WidgetActionIntent {
  const s = String(raw ?? '').toUpperCase();
  return s === 'CON_LUZ' ? 'CON_LUZ' : 'SIN_LUZ';
}

export default function WidgetActionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ status?: string }>();
  const status = useMemo(() => normalizeStatus(params.status), [params.status]);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<'ready' | 'gps' | 'sending'>('ready');
  const coordsRef = useRef<PrefetchedCoords | null>(null);
  const gpsReadyRef = useRef(false);

  const copy = useMemo(() => {
    if (status === 'CON_LUZ') {
      return {
        eyebrow: 'Desde el widget',
        title: '¿Ya volvió la luz?',
        body: 'Confirmamos con tu GPS para no meter ruido en el mapa de vecinos.',
        cta: 'Sí, ya hay luz',
        icon: 'sunny' as const,
        accent: '#10b981',
      };
    }
    return {
      eyebrow: 'Desde el widget',
      title: '¿Se fue la luz?',
      body: 'Un toque con GPS avisa a la colmena. Si el GPS falla, te llevamos al mapa.',
      cta: 'Sí, se fue',
      icon: 'flash-off' as const,
      accent: LuzRD.primary,
    };
  }, [status]);

  // Calienta GPS + permiso mientras el usuario lee el diálogo
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { status: perm } =
          await Location.requestForegroundPermissionsAsync();
        if (cancelled || perm !== 'granted') return;

        const pos = await getCurrentPosition();
        if (cancelled || !pos) return;
        coordsRef.current = pos;
        gpsReadyRef.current = true;
        setLastKnownCoords(pos.latitude, pos.longitude);
      } catch {
        // submit reintentará
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const goHome = useCallback(() => {
    router.replace('/(tabs)');
  }, [router]);

  const afterSuccess = useCallback(
    (reported: WidgetActionIntent) => {
      DeviceEventEmitter.emit('refresh_hybrid_screen');
      goHome();
    },
    [goHome],
  );

  const finishInBackground = useCallback(
    async (reported: WidgetActionIntent, coords: PrefetchedCoords | null) => {
      try {
        let h3: string | null = null;
        if (coords) {
          try {
            h3 = latLngToUserHex(coords.latitude, coords.longitude);
          } catch {
            h3 = null;
          }
        }

        const prev = await readMiZonaSnapshot();
        const h3Index = h3 ?? prev.h3Index;

        if (reported === 'SIN_LUZ' && h3Index && coords) {
          await setPendingSinEpisode({
            h3_index: h3Index,
            lat: coords.latitude,
            lng: coords.longitude,
            created_at: Date.now(),
          });
        }

        markWidgetReport(reported, h3Index);

        await publishMiZonaSnapshot({
          kind:
            reported === 'SIN_LUZ'
              ? prev.kind === 'active'
                ? 'active'
                : 'pending'
              : 'restored',
          hasOwnOpenSin: reported === 'SIN_LUZ',
          isReporter: reported === 'SIN_LUZ' || prev.isReporter,
          h3Index,
          zoneLabel: prev.zoneLabel,
        });

        // Refresh real del servidor sin bloquear el «¡Reportado!»
        if (h3Index) {
          const vote = await fetchDeviceHexVoteStateWithRetry(h3Index, 2);
          if (vote) {
            await publishMiZonaSnapshot({
              kind:
                reported === 'SIN_LUZ'
                  ? vote.open_sin_luz
                    ? 'pending'
                    : prev.kind
                  : 'restored',
              hasOwnOpenSin: !!vote.open_sin_luz,
              isReporter: !!vote.open_sin_luz,
              h3Index,
              zoneLabel: prev.zoneLabel,
            });
          }
        }
      } catch {
        // silencioso: el reporte ya se envió
      }
    },
    [],
  );

  const submit = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setPhase(gpsReadyRef.current ? 'sending' : 'gps');
    try {
      let coords = coordsRef.current;
      if (!coords) {
        const { status: perm } =
          await Location.requestForegroundPermissionsAsync();
        if (perm !== 'granted') {
          CustomAlert.alert(
            'GPS apagado',
            'Prende la ubicación o abre el mapa para reportar remoto.',
            [
              { text: 'Cancelar', style: 'cancel', onPress: goHome },
              { text: 'Abrir mapa', onPress: goHome },
            ],
          );
          return;
        }
        coords = await getCurrentPosition();
        if (coords) {
          coordsRef.current = coords;
          gpsReadyRef.current = true;
          setLastKnownCoords(coords.latitude, coords.longitude);
        }
      }

      if (!coords) {
        CustomAlert.alert(
          'GPS mareado',
          'No pudimos fijar tu posición. Ábrelo en el mapa y reporta ahí.',
          [{ text: 'Ir al mapa', onPress: goHome }],
        );
        return;
      }

      setPhase('sending');
      const result = await reportOutage({
        reportType: 'MANUAL',
        status,
        gpsVerified: true,
        locationOverride: coords,
      });

      if (!result.ok) {
        if (result.error === 'no_location' || result.error === 'low_accuracy') {
          CustomAlert.alert(
            'GPS mareado',
            'No pudimos fijar tu posición. Ábrelo en el mapa y reporta ahí.',
            [{ text: 'Ir al mapa', onPress: goHome }],
          );
          return;
        }
        if (result.duplicate) {
          markWidgetReport(status);
          CustomAlert.alert(
            'Ya contamos tu voto',
            'Este episodio ya tiene tu reporte. Si cambió la luz, usa el otro botón en la app.',
            [{ text: 'Entendido', onPress: goHome }],
          );
          return;
        }
        CustomAlert.alert(
          'No se pudo reportar',
          'Intenta de nuevo desde la app. El widget no inventa votos sin GPS.',
          [{ text: 'OK', onPress: goHome }],
        );
        return;
      }

      // Optimistic UX: voto local + hint al mapa ANTES del alert
      const userId = await getLocalSessionUserId();
      if (userId) {
        await recordLocalVote(userId, status);
      } else {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user?.id) await recordLocalVote(user.id, status);
      }
      markWidgetReport(status);

      // Mostrar éxito al instante; el resto va en background
      void finishInBackground(status, coords);

      CustomAlert.alert(
        result.offline
          ? status === 'SIN_LUZ'
            ? 'Listo 📡'
            : 'Listo 💡'
          : result.queued
            ? 'Tu reporte ya quedó'
            : status === 'SIN_LUZ'
              ? '¡Reportado! 🕯️'
              : '¡Gracias! 💡',
        result.offline
          ? 'Quedó en el teléfono. Se envía al tener red.'
          : result.queued
            ? 'Lo estamos enviando ahora.'
            : status === 'SIN_LUZ'
              ? 'Tu zona ya está en el radar de la colmena.'
              : 'Avisaste que volvió. Eso cierra el círculo.',
        [{ text: 'Ver mapa', onPress: () => afterSuccess(status) }],
      );
    } catch {
      CustomAlert.alert('Error', 'Algo falló. Abre LuzRD e intenta de nuevo.', [
        { text: 'OK', onPress: goHome },
      ]);
    } finally {
      setBusy(false);
      setPhase('ready');
    }
  }, [afterSuccess, busy, finishInBackground, goHome, status]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>{copy.eyebrow}</Text>
        <View style={[styles.iconWrap, { backgroundColor: `${copy.accent}22` }]}>
          <Ionicons name={copy.icon} size={28} color={copy.accent} />
        </View>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.body}>{copy.body}</Text>

        <Pressable
          onPress={submit}
          disabled={busy}
          style={({ pressed }) => [
            styles.cta,
            { backgroundColor: copy.accent },
            pressed && styles.pressed,
            busy && styles.disabled,
          ]}
        >
          {busy ? (
            <View style={styles.ctaRow}>
              <ActivityIndicator color="#fff" />
              <Text style={styles.ctaLabel}>
                {phase === 'gps' ? 'Buscando GPS…' : 'Enviando…'}
              </Text>
            </View>
          ) : (
            <Text style={styles.ctaLabel}>{copy.cta}</Text>
          )}
        </Pressable>

        <Pressable onPress={goHome} disabled={busy} style={styles.secondary}>
          <Text style={styles.secondaryLabel}>Cancelar · ver mapa</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: 'rgba(30, 41, 59, 0.95)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.4)',
    padding: 24,
  },
  eyebrow: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 14,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    color: '#f8fafc',
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 8,
  },
  body: {
    color: '#94a3b8',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    marginBottom: 22,
  },
  cta: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ctaLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
  },
  secondary: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 8,
  },
  secondaryLabel: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: { opacity: 0.9 },
  disabled: { opacity: 0.7 },
});
