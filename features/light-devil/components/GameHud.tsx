import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { INITIAL_LIVES } from '../constants';

interface GameHudProps {
  levelNumber: number;
  levelTitle: string;
  lives: number;
  onBack?: () => void;
}

function LifeBulb({ on }: { on: boolean }) {
  return (
    <View style={styles.life}>
      <View style={[styles.lifeHead, on ? styles.lifeOn : styles.lifeOff]} />
      <View style={[styles.lifeScrew, on ? styles.screwOn : styles.screwOff]} />
    </View>
  );
}

export function GameHud({ levelNumber, levelTitle, lives, onBack }: GameHudProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.left}>
        <View style={styles.titleRow}>
          {onBack ? (
            <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={22} color="#94a3b8" />
            </Pressable>
          ) : null}
          <Text style={styles.levelText} numberOfLines={1}>
            Nivel {levelNumber}
          </Text>
        </View>
        <View style={styles.livesRow}>
          {Array.from({ length: INITIAL_LIVES }).map((_, i) => (
            <LifeBulb key={i} on={i < lives} />
          ))}
        </View>
      </View>
      <View style={styles.brand}>
        <Ionicons name="flash" size={22} color="#facc15" />
        <Text style={styles.brandText}>LuzRD</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
  },
  left: { flex: 1, paddingRight: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  backBtn: { marginRight: 2, marginLeft: -6 },
  levelText: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '600',
  },
  livesRow: { flexDirection: 'row', gap: 14, paddingLeft: 2 },
  life: { alignItems: 'center', width: 18 },
  lifeHead: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  lifeOn: { backgroundColor: '#facc15' },
  lifeOff: { backgroundColor: '#334155' },
  lifeScrew: {
    width: 8,
    height: 5,
    marginTop: 1,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  screwOn: { backgroundColor: '#eab308' },
  screwOff: { backgroundColor: '#1e293b' },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingTop: 2,
  },
  brandText: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
});
