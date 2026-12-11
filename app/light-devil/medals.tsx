import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';
import { LIGHT_DEVIL_MEDALS } from '@/features/light-devil/medals/catalog';
import { loadMedals, type MedalUnlocks } from '@/features/light-devil/medals/storage';

export default function LightDevilMedalsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [unlocks, setUnlocks] = useState<MedalUnlocks>({});

  useFocusEffect(
    useCallback(() => {
      void loadMedals().then(setUnlocks);
    }, []),
  );

  const got = LIGHT_DEVIL_MEDALS.filter((m) => unlocks[m.id]).length;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 32,
          paddingHorizontal: 20,
        }}
      >
        <Pressable onPress={() => router.back()} style={styles.back} hitSlop={12}>
          <Ionicons name="chevron-back" size={22} color="#94a3b8" />
          <Text style={styles.backText}>Light Devil</Text>
        </Pressable>
        <Text style={styles.title}>Medallas</Text>
        <Text style={styles.sub}>
          Solo en este minijuego. No suman al ranking de vecinos. {got}/
          {LIGHT_DEVIL_MEDALS.length}
        </Text>
        <View style={styles.list}>
          {LIGHT_DEVIL_MEDALS.map((m, i) => {
            const on = Boolean(unlocks[m.id]);
            return (
              <View
                key={m.id}
                style={[styles.row, i < LIGHT_DEVIL_MEDALS.length - 1 && styles.border]}
              >
                <View style={[styles.icon, on ? styles.iconOn : styles.iconOff]}>
                  <Ionicons
                    name={on ? 'ribbon' : 'ribbon-outline'}
                    size={20}
                    color={on ? '#facc15' : '#64748b'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, !on && styles.dim]}>{m.title}</Text>
                  <Text style={styles.hint}>{on ? 'Desbloqueada' : m.hint}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: LuzRD.surface },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 16 },
  backText: { color: '#94a3b8', fontSize: 15, fontWeight: '600' },
  title: { color: '#f8fafc', fontSize: 26, fontWeight: '900', marginBottom: 8 },
  sub: { color: LuzRD.muted, fontSize: 14, lineHeight: 21, marginBottom: 16 },
  list: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  border: { borderBottomWidth: 1, borderBottomColor: 'rgba(71, 85, 105, 0.4)' },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  iconOn: { backgroundColor: 'rgba(250, 204, 21, 0.14)' },
  iconOff: { backgroundColor: 'rgba(51, 65, 85, 0.5)' },
  name: { color: '#fff', fontSize: 15, fontWeight: '700' },
  dim: { color: '#94a3b8' },
  hint: { color: '#64748b', fontSize: 12, marginTop: 3 },
});
