import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, DeviceEventEmitter, Modal, Animated } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';

export type AlertButton = {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
};

export type AlertOptions = {
  cancelable?: boolean;
};

type AlertEventPayload = {
  title: string;
  message?: string;
  buttons?: AlertButton[];
  options?: AlertOptions;
};

// Objeto global que reemplaza a "Alert.alert()" nativo
export const CustomAlert = {
  alert: (title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions) => {
    DeviceEventEmitter.emit('SHOW_CUSTOM_ALERT', { title, message, buttons, options });
  },
};

export function CustomAlertProvider() {
  const [visible, setVisible] = useState(false);
  const [payload, setPayload] = useState<AlertEventPayload | null>(null);
  
  // Animaciones
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('SHOW_CUSTOM_ALERT', (data: AlertEventPayload) => {
      setPayload(data);
      setVisible(true);
      
      // Entrada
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
        })
      ]).start();
    });
    
    return () => sub.remove();
  }, []);

  const hide = () => {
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
      })
    ]).start(() => {
      setVisible(false);
      setPayload(null);
    });
  };

  const handleButtonPress = (btn?: AlertButton) => {
    hide();
    if (btn?.onPress) {
      setTimeout(() => btn.onPress!(), 200);
    }
  };

  const handleBackgroundPress = () => {
    if (payload?.options?.cancelable !== false) {
      hide();
    }
  };

  if (!visible || !payload) return null;

  const buttons = payload.buttons?.length 
    ? payload.buttons 
    : [{ text: 'OK', style: 'default' } as AlertButton];

  // Identificar el "mood" de la alerta para elegir icono y color
  const titleLower = payload.title?.toLowerCase() || '';
  const hasDestructive = buttons.some(b => b.style === 'destructive');
  
  const isSuccess = titleLower.includes('éxito') || titleLower.includes('gracias') || titleLower.includes('guardada') || titleLower.includes('listo');
  const isError = titleLower.includes('error') || titleLower.includes('denegado') || titleLower.includes('incompleto') || titleLower.includes('requerida') || hasDestructive;

  const iconName = isError ? 'alert-circle' : (isSuccess ? 'checkmark-circle' : 'information-circle');
  const iconColor = isError ? LuzRD.primary : (isSuccess ? LuzRD.success : '#3b82f6'); // #3b82f6 es azul info

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={handleBackgroundPress}>
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
        {/* Blur in background */}
        <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
        
        <Pressable style={styles.backdrop} onPress={handleBackgroundPress}>
          <Pressable onPress={(e) => e.stopPropagation()}>
            <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
              
              <View style={[styles.iconContainer, { backgroundColor: `${iconColor}20` }]}>
                <Ionicons name={iconName} size={36} color={iconColor} />
              </View>

              <Text style={styles.title}>{payload?.title}</Text>
              
              {payload?.message && (
                <Text style={styles.message}>{payload.message}</Text>
              )}

              <View style={[styles.buttonContainer, buttons.length > 2 && { flexDirection: 'column' }]}>
                {buttons.map((btn, index) => {
                  const isDestructive = btn.style === 'destructive';
                  const isCancel = btn.style === 'cancel';
                  const isPrimary = !isDestructive && !isCancel;

                  return (
                    <Pressable
                      key={index}
                      onPress={() => handleButtonPress(btn)}
                      style={({ pressed }) => [
                        styles.button,
                        isPrimary && styles.buttonPrimary,
                        isDestructive && styles.buttonDestructive,
                        isCancel && styles.buttonCancel,
                        pressed && { opacity: 0.7 },
                        buttons.length > 2 && { width: '100%' }, // Si son muchos botones, apilarlos
                      ]}
                    >
                      <Text style={[
                        styles.buttonText,
                        isPrimary && styles.buttonTextPrimary,
                        isDestructive && styles.buttonTextDestructive,
                        isCancel && styles.buttonTextCancel,
                      ]}>
                        {btn.text}
                      </Text>
                    </Pressable>
                  );
                })}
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
  card: {
    width: '100%',
    minWidth: 300,
    maxWidth: 340,
    backgroundColor: LuzRD.surfaceCard,
    borderRadius: 24,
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
  iconContainer: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 99,
  },
  title: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
  },
  message: {
    color: LuzRD.muted,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: {
    backgroundColor: LuzRD.success,
  },
  buttonDestructive: {
    backgroundColor: 'rgba(225, 29, 72, 0.15)', // Fondo rojo tenue
    borderWidth: 1,
    borderColor: 'rgba(225, 29, 72, 0.3)',
  },
  buttonCancel: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  buttonTextPrimary: {
    color: '#0f172a',
  },
  buttonTextDestructive: {
    color: LuzRD.primary,
  },
  buttonTextCancel: {
    color: '#f8fafc',
  },
});
