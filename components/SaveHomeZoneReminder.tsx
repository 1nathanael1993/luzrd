import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getCachedSavedZones } from '@/hooks/useUserSavedZones';

const DISMISS_KEY = 'luzrd_save_zone_reminder_dismissed_until';
const DISMISS_DAYS = 5;

type ReminderState = 'hidden' | 'no_zones' | 'notify_off';

function stateFromZones(zones: { notify_enabled?: boolean }[]): ReminderState {
  if (zones.length === 0) return 'no_zones';
  return zones.some((z) => z.notify_enabled !== false) ? 'hidden' : 'notify_off';
}

/**
 * Los avisos de cortes programados solo llegan a zonas guardadas con avisos activos.
 */
export function SaveHomeZoneReminder({ style }: { style?: ViewStyle }) {
  const router = useRouter();
  const [state, setState] = useState<ReminderState>(() => {
    const cached = getCachedSavedZones();
    return cached.length > 0 ? stateFromZones(cached) : 'hidden';
  });
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(DISMISS_KEY)
      .then((val) => setDismissed(val != null && Number(val) > Date.now()))
      .catch(() => setDismissed(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (supabase.rpc as any)('get_saved_locations_with_coords')
        .then(({ data, error }: { data: unknown; error: unknown }) => {
          if (!alive || error || !Array.isArray(data)) return;
          setState(stateFromZones(data as { notify_enabled?: boolean }[]));
        })
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, []),
  );

  const handleDismiss = () => {
    setDismissed(true);
    const until = Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000;
    AsyncStorage.setItem(DISMISS_KEY, String(until)).catch(() => {});
  };

  if (state === 'hidden' || dismissed) return null;

  const title =
    state === 'no_zones' ? 'Guarda la zona de tu casa' : 'Activa los avisos de tu zona';
  const hint =
    state === 'no_zones'
      ? 'Los avisos de cortes programados solo llegan a las zonas que guardas.'
      : 'Tienes zonas guardadas, pero con los avisos apagados. Así no te llegan los cortes programados.';

  return (
    <Pressable
      onPress={() => router.push('/saved-zones' as any)}
      style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.iconWrap}>
        <Ionicons name="home" size={18} color="#38bdf8" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <Pressable onPress={handleDismiss} hitSlop={12} accessibilityLabel="Ocultar recordatorio">
        <Ionicons name="close" size={18} color="#64748b" />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 16,
    padding: 14,
  },
  pressed: {
    opacity: 0.85,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '800',
  },
  hint: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
});
