import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';

interface UsernameModalProps {
  visible: boolean;
  currentUsername?: string | null;
  canChange?: boolean;
  nextChangeAt?: string | null;
  onClose: () => void;
  onSave: (username: string) => Promise<{
    ok: boolean;
    error?: string;
    reason?: string;
    // El servicio devuelve null cuando no hay cooldown pendiente.
    next_change_at?: string | null;
    days_left?: number;
  }>;
}

function formatNextChange(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('es-DO', { day: 'numeric', month: 'long' });
}

export function UsernameModal({
  visible,
  currentUsername,
  canChange = true,
  nextChangeAt,
  onClose,
  onSave,
}: UsernameModalProps) {
  const isEdit = Boolean(currentUsername);
  const [username, setUsername] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setUsername(currentUsername || '');
    setErrorMessage(null);
  }, [visible, currentUsername]);

  const cleanUsername = username
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20);

  const isValid = cleanUsername.length >= 3 && cleanUsername.length <= 20;

  const handleSave = async () => {
    if (!isValid || saving || !canChange) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const result = await onSave(cleanUsername);
      if (result.ok) {
        setUsername('');
        onClose();
      } else {
        if (result.error === 'username_taken') {
          setErrorMessage('Este apodo ya está en uso. Prueba con otro.');
        } else if (result.error === 'moderation_rejected') {
          setErrorMessage('El apodo contiene palabras no permitidas.');
        } else if (result.error === 'username_cooldown') {
          const when =
            formatNextChange(result.next_change_at) ||
            formatNextChange(nextChangeAt);
          setErrorMessage(
            when
              ? `Solo puedes cambiar el apodo una vez al mes. Prueba el ${when}.`
              : 'Solo puedes cambiar el apodo una vez al mes.',
          );
        } else {
          setErrorMessage('No se pudo guardar el apodo. Intenta de nuevo.');
        }
      }
    } catch {
      setErrorMessage('Ocurrió un error al guardar tu apodo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="person" size={24} color={LuzRD.primary} />
            </View>
            <Text style={styles.title}>
              {isEdit ? 'Cambia tu apodo' : 'Elige tu apodo'}
            </Text>
            <Text style={styles.subtitle}>
              {isEdit
                ? 'Puedes cambiarlo una vez cada 30 días. Tus mensajes anteriores también mostrarán el nuevo nombre.'
                : 'Así te verán tus vecinos cuando comentes o reportes en la comunidad.'}
            </Text>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.atSymbol}>@</Text>
            <TextInput
              style={styles.input}
              value={cleanUsername}
              onChangeText={setUsername}
              placeholder="tu_apodo"
              placeholderTextColor="#64748b"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              autoFocus={canChange}
              editable={canChange}
            />
          </View>

          <View style={styles.hintRow}>
            <Text style={styles.hintText}>
              {canChange
                ? 'Mínimo 3 letras, números o _'
                : `Próximo cambio: ${formatNextChange(nextChangeAt) || 'en 30 días'}`}
            </Text>
            <Text style={styles.charCount}>{cleanUsername.length}/20</Text>
          </View>

          {errorMessage && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color="#ef4444" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          <View style={styles.actionRow}>
            <Pressable
              style={styles.cancelButton}
              onPress={onClose}
              disabled={saving}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>

            <Pressable
              style={[
                styles.saveButton,
                (!isValid || saving || !canChange) && styles.saveButtonDisabled,
              ]}
              onPress={handleSave}
              disabled={!isValid || saving || !canChange}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.saveButtonText}>Guardar apodo</Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.6)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    alignItems: 'center',
    marginBottom: 18,
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(225, 29, 72, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(225, 29, 72, 0.3)',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#334155',
    paddingHorizontal: 12,
    height: 50,
  },
  atSymbol: {
    fontSize: 18,
    fontWeight: '700',
    color: LuzRD.primary,
    marginRight: 4,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
  },
  hintRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  hintText: {
    fontSize: 11,
    color: '#64748b',
  },
  charCount: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 12,
    gap: 6,
  },
  errorText: {
    fontSize: 12,
    color: '#f87171',
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  cancelButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(51, 65, 85, 0.5)',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
  },
  saveButton: {
    flex: 1.5,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: LuzRD.primary,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
});
