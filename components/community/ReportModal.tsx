import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { type SectorPost } from '@/services/community';
import { LuzRD } from '@/constants/Colors';

interface ReportModalProps {
  visible: boolean;
  post: SectorPost | null;
  onClose: () => void;
  onConfirmReport: (post: SectorPost, reason: string) => Promise<void>;
}

const REPORT_REASONS = [
  { id: 'harassment', label: 'Acoso, insultos o lenguaje de odio' },
  { id: 'spam', label: 'Spam, publicidad o enlaces sospechosos' },
  { id: 'false_info', label: 'Información falsa sobre averías o luz' },
  { id: 'inappropriate', label: 'Contenido inapropiado u ofensivo' },
];

export function ReportModal({
  visible,
  post,
  onClose,
  onConfirmReport,
}: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState<string>('harassment');
  const [reporting, setReporting] = useState(false);

  if (!post) return null;

  const handleSendReport = async () => {
    if (reporting) return;
    setReporting(true);
    try {
      await onConfirmReport(post, selectedReason);
      onClose();
    } catch {
      onClose();
    } finally {
      setReporting(false);
    }
  };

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
            <View style={styles.iconCircle}>
              <Ionicons name="flag" size={24} color="#f59e0b" />
            </View>
            <Text style={styles.title}>Reportar publicación</Text>
            <Text style={styles.subtitle}>
              Ayúdanos a mantener una comunidad segura y respetuosa.
            </Text>
          </View>

          <View style={styles.snippetBox}>
            <Text style={styles.snippetAuthor}>@{post.author_label}:</Text>
            <Text style={styles.snippetText} numberOfLines={2}>
              "{post.body}"
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Motivo del reporte:</Text>

          <View style={styles.optionsList}>
            {REPORT_REASONS.map((reason) => {
              const isSelected = selectedReason === reason.id;
              return (
                <Pressable
                  key={reason.id}
                  style={[
                    styles.optionItem,
                    isSelected && styles.optionItemSelected,
                  ]}
                  onPress={() => setSelectedReason(reason.id)}
                >
                  <Ionicons
                    name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color={isSelected ? LuzRD.primary : '#64748b'}
                  />
                  <Text
                    style={[
                      styles.optionLabel,
                      isSelected && styles.optionLabelSelected,
                    ]}
                  >
                    {reason.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actionRow}>
            <Pressable
              style={styles.cancelButton}
              onPress={onClose}
              disabled={reporting}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>

            <Pressable
              style={styles.confirmButton}
              onPress={handleSendReport}
              disabled={reporting}
            >
              {reporting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.confirmButtonText}>Enviar reporte</Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.6)',
  },
  header: {
    alignItems: 'center',
    marginBottom: 14,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
  },
  snippetBox: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 14,
  },
  snippetAuthor: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fda4af',
    marginBottom: 2,
  },
  snippetText: {
    fontSize: 12,
    color: '#cbd5e1',
    fontStyle: 'italic',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  optionsList: {
    gap: 8,
    marginBottom: 18,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.6)',
    gap: 10,
  },
  optionItemSelected: {
    backgroundColor: 'rgba(225, 29, 72, 0.1)',
    borderColor: 'rgba(225, 29, 72, 0.5)',
  },
  optionLabel: {
    fontSize: 13,
    color: '#cbd5e1',
    flex: 1,
  },
  optionLabelSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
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
  confirmButton: {
    flex: 1.5,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e11d48',
  },
  confirmButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
});
