import React, { useEffect, useState } from 'react';
import { Modal, View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const SECONDS = 5;

interface Props {
  visible: boolean;
  onFinished: () => void;
  onCancel: () => void;
}

/** Anuncio de prueba en Expo Go (AdMob solo en build nativo). */
export function FallbackAdOverlay({ visible, onFinished, onCancel }: Props) {
  const [left, setLeft] = useState(SECONDS);

  useEffect(() => {
    if (!visible) {
      setLeft(SECONDS);
      return;
    }
    setLeft(SECONDS);
    const id = setInterval(() => {
      setLeft((n) => {
        if (n <= 1) {
          clearInterval(id);
          onFinished();
          return 0;
        }
        return n - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [visible, onFinished]);

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.bg}>
        <View style={styles.card}>
          <Ionicons name="play-circle" size={48} color="#facc15" />
          <Text style={styles.kicker}>Anuncio · Light Devil</Text>
          <Text style={styles.title}>LuzRD no pone anuncios en el mapa.</Text>
          <Text style={styles.body}>
            En Play Store esto será un anuncio recompensado de AdMob. En Expo Go
            esperas {SECONDS}s para seguir.
          </Text>
          <Text style={styles.timer}>{left > 0 ? `${left}s` : 'Listo'}</Text>
          <Pressable onPress={onCancel} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancelar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    backgroundColor: '#020617',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  kicker: { color: '#facc15', fontWeight: '800', marginTop: 12, fontSize: 13 },
  title: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 8,
  },
  body: {
    color: '#94a3b8',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 10,
  },
  timer: { color: '#f8fafc', fontSize: 28, fontWeight: '900', marginTop: 18 },
  cancel: { marginTop: 16, padding: 8 },
  cancelText: { color: '#64748b', fontSize: 14 },
});
