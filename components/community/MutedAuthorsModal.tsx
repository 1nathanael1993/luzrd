import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';

interface MutedAuthorsModalProps {
  visible: boolean;
  authors: string[];
  onClose: () => void;
  onUnmute: (authorLabel: string) => void;
}

function displayName(raw: string): string {
  const clean = raw.trim();
  if (!clean) return 'Vecino';
  return clean.startsWith('@') ? clean : `@${clean}`;
}

export function MutedAuthorsModal({
  visible,
  authors,
  onClose,
  onUnmute,
}: MutedAuthorsModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="volume-mute" size={20} color="#94a3b8" />
            </View>
            <View style={styles.headerText}>
              <Text style={styles.title}>Silenciados</Text>
              <Text style={styles.subtitle}>
                No verás sus mensajes en la app ni en la web, con la misma cuenta. Puedes quitar el silencio cuando quieras.
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Cerrar">
              <Ionicons name="close" size={20} color="#94a3b8" />
            </Pressable>
          </View>

          {authors.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="volume-high-outline" size={28} color="#64748b" />
              <Text style={styles.emptyTitle}>Nadie silenciado</Text>
              <Text style={styles.emptyText}>
                Si silencias a alguien desde un mensaje, aparecerá aquí.
              </Text>
            </View>
          ) : (
            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {authors.map((author) => (
                <View key={author} style={styles.row}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {displayName(author).replace('@', '').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.author} numberOfLines={1}>
                    {displayName(author)}
                  </Text>
                  <Pressable
                    style={({ pressed }) => [
                      styles.unmuteBtn,
                      pressed && styles.unmuteBtnPressed,
                    ]}
                    onPress={() => onUnmute(author)}
                    accessibilityLabel={`Quitar silencio a ${displayName(author)}`}
                  >
                    <Ionicons name="volume-high-outline" size={14} color="#ffffff" />
                    <Text style={styles.unmuteText}>Quitar</Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '72%',
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.5)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(71, 85, 105, 0.3)',
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 16,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 28,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#e2e8f0',
  },
  emptyText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 17,
  },
  list: {
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(71, 85, 105, 0.2)',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(225, 29, 72, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fda4af',
  },
  author: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#e2e8f0',
  },
  unmuteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: LuzRD.primary,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
  },
  unmuteBtnPressed: {
    opacity: 0.8,
  },
  unmuteText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
});
