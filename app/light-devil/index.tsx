import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';
import {
  LIGHT_DEVIL_LEVELS,
  MAX_LIGHT_DEVIL_LEVEL,
} from '@/features/light-devil/levels';
import {
  loadLightDevilProgress,
  resetLightDevilProgress,
  type LightDevilProgress,
} from '@/features/light-devil/storage';
import { loadMedals } from '@/features/light-devil/medals/storage';
import { LIGHT_DEVIL_MEDALS } from '@/features/light-devil/medals/catalog';
import { CustomAlert } from '@/components/CustomAlert';

export default function LightDevilMenuScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [progress, setProgress] = useState<LightDevilProgress | null>(null);
  const [medalCount, setMedalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const [p, medals] = await Promise.all([loadLightDevilProgress(), loadMedals()]);
    setProgress(p);
    setMedalCount(Object.keys(medals).length);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const handleResetProgress = () => {
    CustomAlert.alert(
      'Empezar de cero',
      '¿Borrar tu progreso en Light Devil? Volverás al nivel 1.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            await resetLightDevilProgress();
            refresh();
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={styles.backRow}
          hitSlop={12}
        >
          <Ionicons name="chevron-back" size={22} color="#94a3b8" />
          <Text style={styles.backText}>Más</Text>
        </Pressable>

        <Image
          source={require('@/assets/luzrd-light-devil-mockup.jpg')}
          style={styles.hero}
          resizeMode="cover"
        />

        <Text style={styles.title}>Light Devil</Text>
        <Text style={styles.subtitle}>
          Plataformas traicioneras, apagones y humor RD. No suma puntos al ranking.
        </Text>

        {loading || !progress ? (
          <ActivityIndicator color="#facc15" style={{ marginVertical: 24 }} />
        ) : (
          <>
            <Text style={styles.progressHint}>
              Mejor nivel: {progress.bestCompleted || '—'} · Desbloqueado hasta{' '}
              {progress.unlockedLevel}/{MAX_LIGHT_DEVIL_LEVEL}
            </Text>

            <View style={styles.levelList}>
              {LIGHT_DEVIL_LEVELS.map((lvl) => {
                const locked = lvl.id > progress.unlockedLevel;
                return (
                  <Pressable
                    key={lvl.id}
                    disabled={locked}
                    onPress={() =>
                      router.push({
                        pathname: '/light-devil/play',
                        params: { level: String(lvl.id) },
                      } as any)
                    }
                    style={({ pressed }) => [
                      styles.levelRow,
                      locked && styles.levelRowLocked,
                      pressed && !locked && styles.pressed,
                    ]}
                  >
                    <View style={styles.levelIcon}>
                      <Ionicons
                        name={locked ? 'lock-closed' : 'flash'}
                        size={18}
                        color={locked ? '#64748b' : '#facc15'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.levelTitle}>
                        Nivel {lvl.id}
                      </Text>
                      {locked ? (
                        <Text style={styles.levelLockedHint}>Bloqueado</Text>
                      ) : (
                        <Text style={styles.levelSubHint}>Toca para jugar</Text>
                      )}
                    </View>
                    {!locked && (
                      <Ionicons name="chevron-forward" size={18} color="#475569" />
                    )}
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => router.push('/light-devil/medals' as any)}
              style={({ pressed }) => [styles.medalCard, pressed && styles.pressed]}
            >
              <View style={styles.levelIcon}>
                <Ionicons name="ribbon" size={18} color="#facc15" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.levelTitle}>Medallas</Text>
                <Text style={styles.levelLockedHint}>
                  {medalCount}/{LIGHT_DEVIL_MEDALS.length} · no cuentan para el ranking
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#475569" />
            </Pressable>
          </>
        )}

        <Pressable onPress={handleResetProgress} style={styles.resetBtn}>
          <Ionicons name="refresh" size={16} color="#64748b" />
          <Text style={styles.resetText}>Reiniciar progreso guardado</Text>
        </Pressable>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: LuzRD.surface },
  container: { paddingHorizontal: 20 },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 4,
  },
  backText: { color: '#94a3b8', fontSize: 15, fontWeight: '600' },
  hero: {
    width: '100%',
    height: 140,
    borderRadius: 16,
    marginBottom: 16,
    opacity: 0.95,
  },
  title: {
    color: '#f8fafc',
    fontSize: 26,
    fontWeight: '900',
    marginBottom: 8,
  },
  subtitle: {
    color: LuzRD.muted,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 12,
  },
  progressHint: {
    color: '#cbd5e1',
    fontSize: 13,
    marginBottom: 12,
    fontWeight: '600',
  },
  levelList: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: LuzRD.border,
    marginBottom: 20,
  },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(71, 85, 105, 0.4)',
  },
  levelRowLocked: { opacity: 0.55 },
  pressed: { backgroundColor: 'rgba(255,255,255,0.05)' },
  levelIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(250, 204, 21, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  levelTitle: { color: '#fff', fontSize: 15, fontWeight: '600' },
  levelLockedHint: { color: '#64748b', fontSize: 12, marginTop: 2 },
  levelSubHint: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  resetText: { color: '#64748b', fontSize: 13 },
  medalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: LuzRD.border,
    marginBottom: 8,
  },
});
