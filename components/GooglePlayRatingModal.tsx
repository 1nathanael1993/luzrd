import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  DeviceEventEmitter,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';
import {
  EVENT_SHOW_RATING_PROMPT,
  dismissRatingPrompt,
  markAppRated,
} from '@/services/ratingPrompt';

export function GooglePlayRatingModal() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(EVENT_SHOW_RATING_PROMPT, () => {
      setVisible(true);
    });
    return () => sub.remove();
  }, []);

  const handleRate = async () => {
    setVisible(false);
    await markAppRated();
  };

  const handleDismiss = async () => {
    setVisible(false);
    await dismissRatingPrompt();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.headerIcon}>
            <Ionicons name="star" size={32} color="#f59e0b" />
          </View>

          <Text style={styles.title}>⚡ ¡Gracias por ayudar a tu barrio!</Text>

          <Text style={styles.message}>
            Si LuzRD te ha sido útil hoy, regálanos <Text style={styles.boldText}>5 estrellas</Text> y un comentario en Google Play. Nos ayuda muchísimo a seguir creciendo.
          </Text>

          {/* Render 5 amber stars */}
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((s) => (
              <Ionicons key={s} name="star" size={28} color="#f59e0b" style={styles.starIcon} />
            ))}
          </View>

          <View style={styles.buttonContainer}>
            <Pressable
              style={({ pressed }) => [styles.rateButton, pressed && styles.buttonPressed]}
              onPress={handleRate}
            >
              <Ionicons name="logo-google-playstore" size={20} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.rateButtonText}>Calificar en Google Play</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.laterButton, pressed && styles.buttonPressed]}
              onPress={handleDismiss}
            >
              <Text style={styles.laterButtonText}>Más tarde</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#1e293b',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  headerIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 10,
  },
  message: {
    fontSize: 14,
    color: '#cbd5e1',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  boldText: {
    fontWeight: '800',
    color: '#f59e0b',
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 6,
  },
  starIcon: {
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
  },
  buttonContainer: {
    width: '100%',
    gap: 10,
  },
  rateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LuzRD.primary,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
    shadowColor: LuzRD.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  rateButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  laterButton: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: 'rgba(51, 65, 85, 0.4)',
  },
  laterButtonText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
