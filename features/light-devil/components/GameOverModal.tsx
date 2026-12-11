import React from 'react';
import { View, Text, Pressable, StyleSheet, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface GameOverModalProps {
  visible: boolean;
  busy?: boolean;
  onWatchAdContinue: () => void;
  onRestartFromZero: () => void;
}

export function GameOverModal({
  visible,
  busy,
  onWatchAdContinue,
  onRestartFromZero,
}: GameOverModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <View style={styles.deadBulb} />
            <Text style={styles.xMark}>✕</Text>
          </View>
          <Text style={styles.title}>¡Se fue la luz!</Text>
          <Pressable
            disabled={busy}
            onPress={onWatchAdContinue}
            style={({ pressed }) => [styles.primaryBtn, (pressed || busy) && styles.pressed]}
          >
            <Ionicons name="play" size={16} color="#0f172a" />
            <Text style={styles.primaryLabel}>
              {busy ? 'Cargando anuncio…' : 'Ver anuncio y continuar'}
            </Text>
          </Pressable>
          <Pressable
            onPress={onRestartFromZero}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          >
            <Ionicons name="refresh" size={16} color="#94a3b8" />
            <Text style={styles.secondaryLabel}>Empezar de cero</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#0f172a',
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  deadBulb: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#475569',
  },
  xMark: {
    position: 'absolute',
    color: '#e2e8f0',
    fontSize: 22,
    fontWeight: '900',
  },
  title: {
    color: '#f8fafc',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 22,
    textAlign: 'center',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#facc15',
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 14,
    width: '100%',
    justifyContent: 'center',
    marginBottom: 16,
  },
  primaryLabel: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  secondaryLabel: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: { opacity: 0.85 },
});
