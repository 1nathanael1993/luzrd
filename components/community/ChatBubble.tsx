import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { type SectorPost } from '@/services/community';
import { LuzRD } from '@/constants/Colors';
import { formatPostTimestamp } from '@/lib/formatPostTimestamp';
import { CommunityConfirmModal, type ConfirmType } from './CommunityConfirmModal';

interface ChatBubbleProps {
  post: SectorPost;
  showSectorTag?: boolean;
  isViewerModerator?: boolean;
  isViewerAdmin?: boolean;
  onDelete?: (postId: string) => void;
  onEdit?: (post: SectorPost) => void;
  onModerateBan?: (post: SectorPost, durationHours: number | null) => void;
  onModerateSetRole?: (post: SectorPost, role: 'moderator' | 'user') => void;
  onReport?: (post: SectorPost) => void;
  onMute?: (authorLabel: string) => void;
  onReply?: (post: SectorPost) => void;
}

export function ChatBubble({
  post,
  showSectorTag = true,
  isViewerModerator = false,
  isViewerAdmin = false,
  onDelete,
  onEdit,
  onModerateBan,
  onModerateSetRole,
  onReport,
  onMute,
  onReply,
}: ChatBubbleProps) {
  const [menuVisible, setMenuVisible] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    type: ConfirmType;
    title: string;
    description: string;
    confirmText: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }>({
    visible: false,
    type: 'delete',
    title: '',
    description: '',
    confirmText: '',
    isDestructive: true,
    onConfirm: () => {},
  });

  const isOwnPost = post.is_own === true;
  // Alineación solo por is_own (no esperar a que lleguen onEdit/onDelete tras el login).
  const own = isOwnPost;
  // onDelete se pasa a todo usuario logueado (borrar lo propio); no cuenta como poder de mod.
  const canModerate = Boolean(isViewerModerator && onModerateBan);
  const canAdmin = Boolean(isViewerAdmin && onModerateSetRole);
  const rawAuthor = post.author_label || 'Vecino';
  const authorDisplay = rawAuthor.startsWith('@') ? rawAuthor : `@${rawAuthor}`;
  const authorKey = rawAuthor.replace(/^@/, '').toLowerCase().trim();
  // Cuenta owner (@admin): intocable para mods y usuarios.
  const isTargetAdmin = authorKey === 'admin';
  // RPC marca admin+mod como is_moderator; @admin por si el flag no vino en cache.
  const isOfficialStaff =
    post.is_moderator === true || isTargetAdmin;
  const timeDisplay = formatPostTimestamp(post.created_at);

  const showOfficialProtectedNotice = () => {
    setMenuVisible(false);
    setConfirmModal({
      visible: true,
      type: 'info',
      title: 'Cuenta oficial',
      description:
        isTargetAdmin
          ? 'La cuenta @admin es la cuenta oficial de LuzRD. Nadie puede silenciarla, reportarla, suspenderla ni cambiarle el rol.'
          : 'No se puede silenciar ni reportar a la cuenta oficial ni a los moderadores. Si necesitas ayuda, escribenos por el canal de soporte de LuzRD.',
      confirmText: 'Entendido',
      isDestructive: false,
      onConfirm: () => {
        setConfirmModal((prev) => ({ ...prev, visible: false }));
      },
    });
  };

  const handlePressOptions = () => {
    setMenuVisible(true);
  };

  const handleConfirmSetRole = (role: 'moderator' | 'user') => {
    if (isTargetAdmin) {
      showOfficialProtectedNotice();
      return;
    }
    setMenuVisible(false);
    const isPromoting = role === 'moderator';
    setConfirmModal({
      visible: true,
      type: 'shield',
      title: isPromoting ? 'Hacer moderador' : 'Quitar moderador',
      description: isPromoting
        ? `¿Deseas nombrar a ${authorDisplay} como moderador de la comunidad? Tendrá permisos para eliminar mensajes y suspender usuarios.`
        : `¿Deseas quitar los permisos de moderador a ${authorDisplay}? Volverá a ser un usuario estándar.`,
      confirmText: isPromoting ? 'Nombrar moderador' : 'Quitar permisos',
      isDestructive: !isPromoting,
      onConfirm: () => {
        setConfirmModal((prev) => ({ ...prev, visible: false }));
        onModerateSetRole?.(post, role);
      },
    });
  };

  const handleConfirmDelete = () => {
    if (isTargetAdmin && !isOwnPost) {
      showOfficialProtectedNotice();
      return;
    }
    setMenuVisible(false);
    setConfirmModal({
      visible: true,
      type: 'delete',
      title: own ? 'Eliminar publicación' : 'Eliminar como moderador',
      description: own
        ? '¿Seguro que deseas eliminar este mensaje? Se borrará para todos en la app y la web.'
        : `¿Confirmas que deseas eliminar este mensaje de ${authorDisplay}?`,
      confirmText: 'Eliminar',
      onConfirm: () => {
        setConfirmModal((prev) => ({ ...prev, visible: false }));
        onDelete?.(post.id);
      },
    });
  };

  const handleConfirmBan = (durationHours: number | null) => {
    if (isTargetAdmin) {
      showOfficialProtectedNotice();
      return;
    }
    setMenuVisible(false);
    const label = durationHours ? 'por 24 horas' : 'definitivamente';
    setConfirmModal({
      visible: true,
      type: durationHours ? 'suspend' : 'ban',
      title: durationHours ? `Suspender a ${authorDisplay}` : `Banear a ${authorDisplay}`,
      description: `¿Confirmas que deseas bloquear a ${authorDisplay} ${label}? No podrá publicar en la comunidad y su mensaje será eliminado.`,
      confirmText: durationHours ? 'Suspender 24h' : 'Banear definitivo',
      onConfirm: () => {
        setConfirmModal((prev) => ({ ...prev, visible: false }));
        onModerateBan?.(post, durationHours);
      },
    });
  };

  const handlePressReport = () => {
    if (isOfficialStaff) {
      showOfficialProtectedNotice();
      return;
    }
    setMenuVisible(false);
    onReport?.(post);
  };

  const handlePressMute = () => {
    if (isOfficialStaff) {
      showOfficialProtectedNotice();
      return;
    }
    setMenuVisible(false);
    setConfirmModal({
      visible: true,
      type: 'mute',
      title: `Silenciar a ${authorDisplay}`,
      description: `Dejarás de ver publicaciones de ${authorDisplay} en tu dispositivo.`,
      confirmText: 'Silenciar',
      onConfirm: () => {
        setConfirmModal((prev) => ({ ...prev, visible: false }));
        onMute?.(rawAuthor);
      },
    });
  };

  return (
    <View style={[styles.container, own ? styles.containerOwn : styles.containerOther]}>
      {/* Cabecera del mensaje */}
            <View style={[styles.metaBlock, own ? styles.metaBlockOwn : styles.metaBlockOther]}>
        <View style={[styles.metaMain, own ? styles.metaMainOwn : styles.metaMainOther]}>
          <View style={[styles.metaIdentity, own && styles.metaIdentityOwn]}>
            <Text
              style={[styles.authorText, own ? styles.authorTextOwn : styles.authorTextOther]}
              numberOfLines={1}
            >
              {authorDisplay}
            </Text>
            {post.is_moderator ? (
              <View style={styles.moderatorBadge}>
                <Text style={styles.moderatorBadgeText}>
                  {isTargetAdmin ? 'Admin' : 'Mod'}
                </Text>
              </View>
            ) : null}
          </View>
          <Pressable
            onPress={handlePressOptions}
            hitSlop={8}
            style={styles.moreButton}
            accessibilityLabel="Opciones del mensaje"
          >
            <Ionicons name="ellipsis-horizontal" size={14} color="#64748b" />
          </Pressable>
        </View>
        <View style={[styles.metaSub, own && styles.metaSubOwn]}>
          <Text style={styles.timeText} numberOfLines={1}>
            {timeDisplay}
            {post.edited ? ' · editado' : ''}
          </Text>
          {showSectorTag && Boolean(post.sector_name || post.sector_slug) ? (
            <Text style={styles.sectorInline} numberOfLines={1}>
              {' · '}
              {post.sector_name || post.sector_slug}
            </Text>
          ) : null}
        </View>
      </View>


      {/* Cuerpo del mensaje */}
      <View style={[styles.bubble, own ? styles.bubbleOwn : styles.bubbleOther]}>
        {post.reply_to_author && post.reply_to_body ? (
          <View style={[styles.quote, own ? styles.quoteOwn : styles.quoteOther]}>
            <Text style={[styles.quoteAuthor, own && styles.quoteAuthorOwn]} numberOfLines={1}>
              @{post.reply_to_author}
            </Text>
            <Text style={[styles.quoteBody, own && styles.quoteBodyOwn]} numberOfLines={2}>
              {post.reply_to_body}
            </Text>
          </View>
        ) : null}
        <Text style={[styles.bodyText, own ? styles.bodyTextOwn : styles.bodyTextOther]}>
          {post.body}
        </Text>
      </View>

      {onReply ? (
        <Pressable
          onPress={() => onReply(post)}
          hitSlop={6}
          style={styles.replyAction}
        >
          <Ionicons name="arrow-undo-outline" size={13} color="#64748b" />
          <Text style={styles.replyActionText}>Responder</Text>
        </Pressable>
      ) : null}

      {/* Menú de opciones / reporte / silenciado */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setMenuVisible(false)}>
          <View style={styles.menuCard}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Mensaje de {authorDisplay}</Text>
            </View>

            {isOwnPost && (onEdit || onDelete) ? (
              <>
                {onEdit ? (
                  <Pressable
                    style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                    onPress={() => {
                      setMenuVisible(false);
                      onEdit(post);
                    }}
                  >
                    <Ionicons name="create-outline" size={18} color="#38bdf8" />
                    <Text style={[styles.menuOptionText, { color: '#38bdf8' }]}>
                      Editar y actualizar
                    </Text>
                  </Pressable>
                ) : null}
                {onDelete ? (
                  <Pressable
                    style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                    onPress={handleConfirmDelete}
                  >
                    <Ionicons name="trash-outline" size={18} color="#ef4444" />
                    <Text style={[styles.menuOptionText, { color: '#ef4444' }]}>
                      Eliminar mi mensaje
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : canModerate && !isTargetAdmin ? (
              <>
                {canAdmin && (
                  <Pressable
                    style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                    onPress={() => handleConfirmSetRole(post.is_moderator ? 'user' : 'moderator')}
                  >
                    <Ionicons
                      name={post.is_moderator ? 'shield-outline' : 'shield-checkmark-outline'}
                      size={18}
                      color={post.is_moderator ? '#94a3b8' : '#38bdf8'}
                    />
                    <Text
                      style={[
                        styles.menuOptionText,
                        { color: post.is_moderator ? '#94a3b8' : '#38bdf8', fontWeight: '700' },
                      ]}
                    >
                      {post.is_moderator
                        ? `Quitar moderador a ${authorDisplay}`
                        : `Hacer moderador a ${authorDisplay}`}
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                  onPress={handleConfirmDelete}
                >
                  <Ionicons name="trash-outline" size={18} color="#ef4444" />
                  <Text style={[styles.menuOptionText, { color: '#ef4444', fontWeight: '700' }]}>
                    Eliminar mensaje (Moderador)
                  </Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                  onPress={() => handleConfirmBan(24)}
                >
                  <Ionicons name="time-outline" size={18} color="#f59e0b" />
                  <Text style={[styles.menuOptionText, { color: '#f59e0b' }]}>
                    Suspender 24 horas a {authorDisplay}
                  </Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                  onPress={() => handleConfirmBan(null)}
                >
                  <Ionicons name="ban-outline" size={18} color="#ef4444" />
                  <Text style={[styles.menuOptionText, { color: '#ef4444' }]}>
                    Banear definitivamente a {authorDisplay}
                  </Text>
                </Pressable>

                {!isOfficialStaff ? (
                  <Pressable
                    style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                    onPress={handlePressMute}
                  >
                    <Ionicons name="volume-mute-outline" size={18} color="#94a3b8" />
                    <Text style={styles.menuOptionText}>
                      Silenciar
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : isOfficialStaff ? (
              <>
                <Pressable
                  style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                  onPress={showOfficialProtectedNotice}
                >
                  <Ionicons name="shield-checkmark-outline" size={18} color="#38bdf8" />
                  <Text style={[styles.menuOptionText, { color: '#38bdf8' }]}>
                    {isTargetAdmin
                      ? 'La cuenta @admin esta protegida'
                      : 'No se puede silenciar ni reportar a la cuenta oficial'}
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                  onPress={handlePressReport}
                >
                  <Ionicons name="flag-outline" size={18} color="#f59e0b" />
                  <Text style={[styles.menuOptionText, { color: '#f59e0b' }]}>
                    Reportar contenido inapropiado
                  </Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.menuOption, pressed && styles.menuOptionPressed]}
                  onPress={handlePressMute}
                >
                  <Ionicons name="volume-mute-outline" size={18} color="#94a3b8" />
                  <Text style={styles.menuOptionText}>
                    Silenciar a {authorDisplay}
                  </Text>
                </Pressable>
              </>
            )}

            <Pressable
              style={({ pressed }) => [styles.menuCancelButton, pressed && styles.menuOptionPressed]}
              onPress={() => setMenuVisible(false)}
            >
              <Text style={styles.menuCancelText}>Cancelar</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <CommunityConfirmModal
        visible={confirmModal.visible}
        type={confirmModal.type}
        title={confirmModal.title}
        description={confirmModal.description}
        snippet={confirmModal.type === 'info' ? null : post.body}
        author={confirmModal.type === 'info' ? null : post.author_label}
        confirmText={confirmModal.confirmText}
        isDestructive={confirmModal.isDestructive}
        hideCancel={confirmModal.type === 'info'}
        onClose={() => setConfirmModal((prev) => ({ ...prev, visible: false }))}
        onConfirm={confirmModal.onConfirm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
    paddingHorizontal: 12,
    maxWidth: '100%',
  },
  containerOwn: {
    alignItems: 'flex-end',
  },
  containerOther: {
    alignItems: 'flex-start',
  },
  metaBlock: {
    marginBottom: 3,
    maxWidth: '100%',
  },
  metaBlockOwn: {
    alignItems: 'flex-end',
  },
  metaBlockOther: {
    alignItems: 'flex-start',
  },
  metaMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  metaMainOwn: {
    flexDirection: 'row-reverse',
  },
  metaMainOther: {},
  metaIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  metaIdentityOwn: {
    flexDirection: 'row-reverse',
  },
  metaSub: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
    maxWidth: '92%',
  },
  metaSubOwn: {
    flexDirection: 'row-reverse',
  },
  sectorInline: {
    fontSize: 11,
    color: '#38bdf8',
    fontWeight: '600',
    flexShrink: 1,
  },
  authorText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  authorTextOwn: {
    color: '#fda4af',
  },
  authorTextOther: {
    color: '#94a3b8',
  },
  moderatorBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  moderatorBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#fbbf24',
    textTransform: 'uppercase',
  },
  sectorBadge: {
    backgroundColor: 'rgba(14, 165, 233, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(14, 165, 233, 0.3)',
  },
  sectorBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#38bdf8',
  },
  timeText: {
    fontSize: 11,
    color: '#64748b',
    flexShrink: 1,
  },
  moreButton: {
    padding: 2,
    marginLeft: 2,
  },
  bubble: {
    maxWidth: '86%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleOwn: {
    backgroundColor: LuzRD.primary,
    borderBottomRightRadius: 4,
    shadowColor: LuzRD.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  bubbleOther: {
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.8)',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  bodyTextOwn: {
    color: '#ffffff',
    fontWeight: '500',
  },
  bodyTextOther: {
    color: '#f1f5f9',
    fontWeight: '400',
  },
  quote: {
    marginBottom: 8,
    paddingLeft: 8,
    paddingVertical: 4,
    borderLeftWidth: 2,
  },
  quoteOwn: {
    borderLeftColor: 'rgba(255,255,255,0.45)',
  },
  quoteOther: {
    borderLeftColor: '#64748b',
  },
  quoteAuthor: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    marginBottom: 2,
  },
  quoteAuthorOwn: {
    color: 'rgba(255,255,255,0.8)',
  },
  quoteBody: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 16,
  },
  quoteBodyOwn: {
    color: 'rgba(255,255,255,0.75)',
  },
  replyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    paddingVertical: 2,
  },
  replyActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },

  // Modal de opciones
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  menuCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.5)',
    overflow: 'hidden',
  },
  menuHeader: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(71, 85, 105, 0.3)',
  },
  menuTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#cbd5e1',
  },
  menuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(71, 85, 105, 0.2)',
  },
  menuOptionPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  menuOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#e2e8f0',
  },
  menuCancelButton: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  menuCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
  },
});
