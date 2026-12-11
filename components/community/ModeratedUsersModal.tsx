import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';
import type { ModeratedCommunityUser } from '@/services/community';

interface ModeratedUsersModalProps {
  visible: boolean;
  users: ModeratedCommunityUser[];
  loading?: boolean;
  busyUserId?: string | null;
  onClose: () => void;
  onUnban: (user: ModeratedCommunityUser) => void;
}

function displayName(raw: string): string {
  const clean = raw.trim().replace(/^@/, '');
  return clean ? `@${clean}` : '@usuario';
}

function formatUntil(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('es-DO', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'America/Santo_Domingo',
    });
  } catch {
    return '';
  }
}

function kindMeta(kind: ModeratedCommunityUser['kind']): {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
} {
  if (kind === 'banned') {
    return { icon: 'ban', color: '#f87171', label: 'Ban permanente' };
  }
  if (kind === 'auto') {
    return { icon: 'hardware-chip-outline', color: '#a78bfa', label: 'Auto-ban' };
  }
  return { icon: 'time-outline', color: '#fbbf24', label: 'Suspendido' };
}

function actorLabel(user: ModeratedCommunityUser): string {
  if (user.kind === 'auto' || /^sistema$/i.test(user.banned_by_label ?? '')) {
    return 'Sistema';
  }
  if (user.banned_by_label?.trim()) {
    return `@${user.banned_by_label.replace(/^@/, '')}`;
  }
  return 'Moderación';
}

export function ModeratedUsersModal({
  visible,
  users,
  loading = false,
  busyUserId = null,
  onClose,
  onUnban,
}: ModeratedUsersModalProps) {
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
              <Ionicons name="shield-checkmark" size={20} color="#fda4af" />
            </View>
            <View style={styles.headerText}>
              <Text style={styles.title}>Bloqueados y suspendidos</Text>
              <Text style={styles.subtitle}>
                Incluye bans permanentes, suspensiones de moderadores y auto-bans del filtro. Puedes desbloquear cuando corresponda.
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Cerrar">
              <Ionicons name="close" size={20} color="#94a3b8" />
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={LuzRD.primary} />
              <Text style={styles.emptyText}>Cargando…</Text>
            </View>
          ) : users.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="checkmark-circle-outline" size={28} color="#64748b" />
              <Text style={styles.emptyTitle}>Nadie bloqueado</Text>
              <Text style={styles.emptyText}>
                Cuando alguien quede suspendido o baneado, aparecerá aquí.
              </Text>
            </View>
          ) : (
            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {users.map((user) => {
                const meta = kindMeta(user.kind);
                const busy = busyUserId === user.user_id;
                const until = formatUntil(user.banned_until);
                return (
                  <View key={user.user_id} style={styles.row}>
                    <View style={styles.rowMain}>
                      <Text style={styles.author} numberOfLines={1}>
                        {displayName(user.username)}
                      </Text>
                      <View style={styles.metaLine}>
                        <Ionicons name={meta.icon} size={12} color={meta.color} />
                        <Text style={[styles.metaText, { color: meta.color }]}>
                          {meta.label}
                          {until && user.kind !== 'banned' ? ` · hasta ${until}` : ''}
                        </Text>
                      </View>
                      <Text style={styles.byText} numberOfLines={1}>
                        Por {actorLabel(user)}
                      </Text>
                    </View>
                    <Pressable
                      style={({ pressed }) => [
                        styles.unbanBtn,
                        pressed && styles.unbanBtnPressed,
                        busy && styles.unbanBtnBusy,
                      ]}
                      disabled={busy}
                      onPress={() => onUnban(user)}
                      accessibilityLabel={`Desbloquear a ${displayName(user.username)}`}
                    >
                      {busy ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <>
                          <Ionicons name="person-add-outline" size={14} color="#ffffff" />
                          <Text style={styles.unbanText}>Desbloquear</Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                );
              })}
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
    maxWidth: 400,
    maxHeight: '78%',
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
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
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
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(71, 85, 105, 0.2)',
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  author: {
    fontSize: 14,
    fontWeight: '700',
    color: '#e2e8f0',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600',
  },
  byText: {
    fontSize: 10,
    color: '#64748b',
  },
  unbanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
    minWidth: 108,
    justifyContent: 'center',
  },
  unbanBtnPressed: {
    opacity: 0.85,
  },
  unbanBtnBusy: {
    opacity: 0.7,
  },
  unbanText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
});
