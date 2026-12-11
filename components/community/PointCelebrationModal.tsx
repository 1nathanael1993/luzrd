import React from 'react';
import { View, Text, StyleSheet, Modal, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { LuzRD } from '@/constants/Colors';
import { getTrustRank } from '@/constants/TrustRanks';

interface PointCelebrationModalProps {
  visible: boolean;
  title: string;
  points: number;
  totalPoints?: number;
  message: string;
  onClose: () => void;
}

export function PointCelebrationModal({
  visible,
  title,
  points,
  totalPoints,
  message,
  onClose,
}: PointCelebrationModalProps) {
  if (!visible) return null;

  const rankTier = getTrustRank(totalPoints ?? 55);
  const isPenalty = points < 0;
  const absPoints = Math.abs(points);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <LinearGradient
          colors={['#1e293b', '#0f172a']}
          style={styles.container}
        >
          {/* Header Badge */}
          <View style={styles.iconCircle}>
            <LinearGradient
              colors={['#f59e0b', '#d97706']}
              style={styles.iconGradient}
            >
              <Ionicons name="trophy" size={36} color="#ffffff" />
            </LinearGradient>
          </View>

          <Text style={[styles.congratsLabel, isPenalty && { color: '#f43f5e' }]}>
            {isPenalty ? 'AJUSTE DE CONFIANZA' : '🎉 ¡FELICITACIONES!'}
          </Text>
          <Text style={styles.title}>{title}</Text>

          <View style={[styles.pointsPill, isPenalty && styles.pointsPillPenalty]}>
            <Ionicons
              name={isPenalty ? 'warning' : 'flash'}
              size={20}
              color={isPenalty ? '#f43f5e' : '#f59e0b'}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.pointsPillText, isPenalty && { color: '#fda4af' }]}>
              {isPenalty ? `−${absPoints} PUNTOS` : `+${absPoints} PUNTOS GANADOS`}
            </Text>
          </View>

          <Text style={styles.message}>{message}</Text>

          {/* Total Points Status Box */}
          {typeof totalPoints === 'number' && (
            <View style={styles.totalBox}>
              <Text style={styles.totalLabel}>Tu Puntuación Total Ahora:</Text>
              <View style={styles.totalRow}>
                <Text style={styles.totalNumber}>⚡ {totalPoints} pts</Text>
                <View style={[styles.rankBadge, { backgroundColor: rankTier.bg }]}>
                  <Text style={styles.rankBadgeText}>{rankTier.name}</Text>
                </View>
              </View>
            </View>
          )}

          <Pressable
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
            onPress={onClose}
          >
            <Text style={styles.actionBtnText}>¡Entendido!</Text>
          </Pressable>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  container: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  iconCircle: {
    marginBottom: 12,
  },
  iconGradient: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  congratsLabel: {
    color: '#f59e0b',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  title: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 12,
  },
  pointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    marginBottom: 12,
  },
  pointsPillPenalty: {
    backgroundColor: 'rgba(244, 63, 94, 0.16)',
    borderColor: 'rgba(244, 63, 94, 0.4)',
  },
  pointsPillText: {
    color: '#fbbf24',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  message: {
    color: '#94a3b8',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 16,
  },
  totalBox: {
    width: '100%',
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 18,
  },
  totalLabel: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  totalNumber: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  rankBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rankBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  actionBtn: {
    width: '100%',
    backgroundColor: LuzRD.primary,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.85,
  },
});
