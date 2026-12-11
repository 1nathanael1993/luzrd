import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  DeviceEventEmitter,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';
import {
  markBatteryPromptAccepted,
  markBatteryPromptDismissed,
} from '@/services/batteryOptimization';

export const SHOW_BATTERY_PERMISSION_EVENT = 'SHOW_BATTERY_PERMISSION';

/** Dispara el modal de permiso de batería (estilo LuzRD). */
export function showBatteryPermissionModal() {
  DeviceEventEmitter.emit(SHOW_BATTERY_PERMISSION_EVENT);
}

type Step = {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  highlight?: string;
};

const STEPS: Step[] = [
  { icon: 'open-outline', text: 'Toca', highlight: 'Activar avisos' },
  {
    icon: 'checkmark-circle-outline',
    text: 'En el diálogo o en Batería, elige',
    highlight: 'Permitir / Sin restricciones',
  },
];

export function BatteryPermissionProvider() {
  const [visible, setVisible] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(SHOW_BATTERY_PERMISSION_EVENT, () => {
      setVisible(true);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 100,
          useNativeDriver: true,
        }),
      ]).start();
    });
    return () => sub.remove();
  }, [fadeAnim, scaleAnim]);

  const hide = (after?: () => void) => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 0.9,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
      if (after) setTimeout(after, 150);
    });
  };

  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={() => hide(() => void markBatteryPromptDismissed())}
    >
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
        <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />

        <Pressable
          style={styles.backdrop}
          onPress={() => hide(() => void markBatteryPromptDismissed())}
        >
          <Pressable onPress={(e) => e.stopPropagation()} style={styles.cardWrapper}>
            <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
              <View style={styles.iconOuter}>
                <View style={styles.iconInner}>
                  <Ionicons name="notifications" size={30} color={LuzRD.success} />
                </View>
              </View>

              <Text style={styles.title}>No te pierdas cuando vuelva la luz</Text>
              <Text style={styles.message}>
                Tu teléfono puede bloquear los avisos de LuzRD al cerrar la app.
                Te llevamos directo a LuzRD: solo confirma el permiso.
              </Text>

              <View style={styles.steps}>
                {STEPS.map((step, i) => (
                  <View key={i} style={styles.stepRow}>
                    <View style={styles.stepBadge}>
                      <Text style={styles.stepNumber}>{i + 1}</Text>
                    </View>
                    <Ionicons
                      name={step.icon}
                      size={18}
                      color={LuzRD.muted}
                      style={styles.stepIcon}
                    />
                    <Text style={styles.stepText}>
                      {step.text}{' '}
                      <Text style={styles.stepHighlight}>{step.highlight}</Text>
                    </Text>
                  </View>
                ))}
              </View>

              <View style={styles.actionContainer}>
                <Pressable
                  onPress={() => hide(() => void markBatteryPromptAccepted())}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text style={styles.primaryBtnText}>Activar avisos</Text>
                </Pressable>

                <Pressable
                  onPress={() => hide(() => void markBatteryPromptDismissed())}
                  style={({ pressed }) => [
                    styles.cancelBtn,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text style={styles.cancelBtnText}>Ahora no</Text>
                </Pressable>
              </View>
            </Animated.View>
          </Pressable>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  cardWrapper: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    minWidth: 300,
    maxWidth: 360,
    backgroundColor: LuzRD.surfaceCard,
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: LuzRD.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.8,
    shadowRadius: 30,
    elevation: 15,
  },
  iconOuter: {
    marginBottom: 16,
    padding: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
  },
  iconInner: {
    padding: 12,
    borderRadius: 99,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  title: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
  },
  message: {
    color: LuzRD.muted,
    fontSize: 14.5,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 20,
  },
  steps: {
    width: '100%',
    alignSelf: 'stretch',
    gap: 12,
    marginBottom: 22,
  },
  stepRow: {
    width: '100%',
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 99,
    backgroundColor: LuzRD.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stepNumber: {
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '800',
  },
  stepIcon: {
    marginRight: 8,
  },
  stepText: {
    flex: 1,
    color: '#e2e8f0',
    fontSize: 14.5,
    fontWeight: '500',
  },
  stepHighlight: {
    color: LuzRD.success,
    fontWeight: '800',
  },
  actionContainer: {
    width: '100%',
    alignSelf: 'stretch',
    alignItems: 'stretch',
  },
  primaryBtn: {
    width: '100%',
    alignSelf: 'stretch',
    backgroundColor: LuzRD.success,
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  cancelBtn: {
    marginTop: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: LuzRD.muted,
    fontSize: 14,
    fontWeight: '600',
  },
});
