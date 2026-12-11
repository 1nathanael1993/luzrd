import React from 'react';
import { View, Text, Pressable, StyleSheet, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface WinModalProps {
  visible: boolean;
  levelId: number;
  isLast: boolean;
  medalLine?: string;
  onNext: () => void;
}

export function WinModal({ visible, levelId, isLast, medalLine, onNext }: WinModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Ionicons name="flash" size={36} color="#facc15" />
          <Text style={styles.title}>¡Volvió la luz!</Text>
          <Text style={styles.sub}>Nivel {levelId} completado</Text>
          {medalLine ? <Text style={styles.medals}>Medalla: {medalLine}</Text> : null}
          <Pressable onPress={onNext} style={({ pressed }) => [styles.btn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.btnLabel}>{isLast ? 'Volver al menú' : 'Siguiente nivel'}</Text>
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
  title: { color: '#f8fafc', fontSize: 24, fontWeight: '800', marginTop: 10 },
  sub: { color: '#94a3b8', fontSize: 14, marginTop: 6 },
  medals: {
    color: '#facc15',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 18,
  },
  btn: {
    backgroundColor: '#facc15',
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
    marginTop: 18,
  },
  btnLabel: { color: '#0f172a', fontSize: 15, fontWeight: '800' },
});
