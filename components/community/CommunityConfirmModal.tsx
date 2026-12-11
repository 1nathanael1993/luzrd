import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';

export type ConfirmType = 'delete' | 'ban' | 'suspend' | 'mute' | 'shield' | 'info' | 'warning';

interface CommunityConfirmModalProps {
  visible: boolean;
  type?: ConfirmType;
  title: string;
  description: string;
  snippet?: string | null;
  author?: string | null;
  cancelText?: string;
  confirmText?: string;
  isDestructive?: boolean;
  hideCancel?: boolean;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function CommunityConfirmModal({
  visible,
  type = 'delete',
  title,
  description,
  snippet,
  author,
  cancelText = 'Cancelar',
  confirmText = 'Confirmar',
  isDestructive = true,
  hideCancel = false,
  busy = false,
  onClose,
  onConfirm,
}: CommunityConfirmModalProps) {
  if (!visible) return null;

  const getIconConfig = () => {
    switch (type) {
      case 'delete':
        return {
          name: 'trash' as const,
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.12)',
          border: 'rgba(239, 68, 68, 0.28)',
          btnBg: '#e11d48',
        };
      case 'ban':
        return {
          name: 'ban' as const,
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.12)',
          border: 'rgba(239, 68, 68, 0.28)',
          btnBg: '#e11d48',
        };
      case 'suspend':
        return {
          name: 'time' as const,
          color: '#f59e0b',
          bg: 'rgba(245, 158, 11, 0.12)',
          border: 'rgba(245, 158, 11, 0.28)',
          btnBg: '#d97706',
        };
      case 'mute':
        return {
          name: 'volume-mute' as const,
          color: '#94a3b8',
          bg: 'rgba(148, 163, 184, 0.12)',
          border: 'rgba(148, 163, 184, 0.28)',
          btnBg: '#475569',
        };
      case 'shield':
        return {
          name: 'shield-checkmark' as const,
          color: '#38bdf8',
          bg: 'rgba(56, 189, 248, 0.14)',
          border: 'rgba(56, 189, 248, 0.32)',
          btnBg: '#0284c7',
        };
      case 'warning':
        return {
          name: 'warning' as const,
          color: '#fbbf24',
          bg: 'rgba(251, 191, 36, 0.14)',
          border: 'rgba(251, 191, 36, 0.32)',
          btnBg: LuzRD.primary,
        };
      case 'info':
      default:
        return {
          name: 'information-circle' as const,
          color: '#38bdf8',
          bg: 'rgba(56, 189, 248, 0.12)',
          border: 'rgba(56, 189, 248, 0.28)',
          btnBg: LuzRD.primary,
        };
    }
  };

  const iconConfig = getIconConfig();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View
              style={[
                styles.iconCircle,
                {
                  backgroundColor: iconConfig.bg,
                  borderColor: iconConfig.border,
                },
              ]}
            >
              <Ionicons name={iconConfig.name} size={22} color={iconConfig.color} />
            </View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.description}>{description}</Text>
          </View>

          {snippet ? (
            <View style={styles.snippetBox}>
              {author ? (
                <Text style={styles.snippetAuthor}>@{author.replace(/^@/, '')}:</Text>
              ) : null}
              <Text style={styles.snippetText} numberOfLines={2}>
                "{snippet}"
              </Text>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            {!hideCancel ? (
              <Pressable
                style={({ pressed }) => [
                  styles.cancelButton,
                  pressed && styles.buttonPressed,
                ]}
                onPress={onClose}
                disabled={busy}
              >
                <Text style={styles.cancelButtonText}>{cancelText}</Text>
              </Pressable>
            ) : null}

            <Pressable
              style={({ pressed }) => [
                styles.confirmButton,
                hideCancel && styles.confirmButtonSolo,
                { backgroundColor: isDestructive ? iconConfig.btnBg : LuzRD.primary },
                pressed && styles.buttonPressed,
                busy && styles.buttonDisabled,
              ]}
              onPress={onConfirm}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.confirmButtonText}>{confirmText}</Text>
              )}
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
    backgroundColor: 'rgba(2, 6, 23, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#1e293b',
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.55)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 12,
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  description: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 4,
  },
  snippetBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.7)',
    marginBottom: 18,
  },
  snippetAuthor: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fda4af',
    marginBottom: 3,
  },
  snippetText: {
    fontSize: 12,
    color: '#cbd5e1',
    lineHeight: 16,
    fontStyle: 'italic',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelButton: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.7)',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  confirmButton: {
    flex: 1.2,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  confirmButtonSolo: {
    flex: 1,
  },
  confirmButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
