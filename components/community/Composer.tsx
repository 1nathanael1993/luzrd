import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';
import { type CommunityProfile, type SectorPost } from '@/services/community';
import {
  CommunityConfirmModal,
  type ConfirmType,
} from '@/components/community/CommunityConfirmModal';

interface ComposerProps {
  isGoogleAuth: boolean;
  profile: CommunityProfile | null;
  profileLoading?: boolean;
  activeProvince: string;
  activeProvinceName: string;
  activeSector: string;
  activeSectorName: string;
  maxLength?: number;
  replyTo?: SectorPost | null;
  editingPost?: SectorPost | null;
  onCancelReply?: () => void;
  onCancelEdit?: () => void;
  onSend: (
    body: string,
    customProvince?: string,
    customSector?: string,
    replyToId?: string | null
  ) => Promise<{
    ok: boolean;
    error?: string;
    reason?: string;
    strike?: number;
    strikes_needed?: number;
    banned_until?: string;
    ban_minutes?: number;
  }>;
  onRequestGoogleSignIn: () => void;
  onRequestSetUsername: () => void;
  onInputFocus?: () => void;
}

export function Composer({
  isGoogleAuth,
  profile,
  profileLoading = false,
  activeProvince,
  activeProvinceName,
  activeSector,
  activeSectorName,
  maxLength = 280,
  replyTo = null,
  editingPost = null,
  onCancelReply,
  onCancelEdit,
  onSend,
  onRequestGoogleSignIn,
  onRequestSetUsername,
  onInputFocus,
}: ComposerProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const hasUsername = profile?.ok && (profile.has_username || profile.is_admin) && Boolean(profile.username);
  const [notice, setNotice] = useState<{
    visible: boolean;
    type: ConfirmType;
    title: string;
    description: string;
    confirmText: string;
    isDestructive?: boolean;
    snippet?: string | null;
  }>({
    visible: false,
    type: 'warning',
    title: '',
    description: '',
    confirmText: 'Entendido',
    isDestructive: false,
    snippet: null,
  });

  const showNotice = (
    type: ConfirmType,
    title: string,
    description: string,
    opts?: { confirmText?: string; isDestructive?: boolean; snippet?: string | null }
  ) => {
    setNotice({
      visible: true,
      type,
      title,
      description,
      confirmText: opts?.confirmText ?? 'Entendido',
      isDestructive: opts?.isDestructive ?? false,
      snippet: opts?.snippet ?? null,
    });
  };

  useEffect(() => {
    if (editingPost) {
      setText(editingPost.body);
      setTimeout(() => inputRef.current?.focus(), 50);
      return;
    }
    if (replyTo) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [replyTo, editingPost]);

  const handlePressSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    if (trimmed.length > maxLength) {
      showNotice(
        'warning',
        'Mensaje muy largo',
        `El límite es de ${maxLength} caracteres.`,
      );
      return;
    }

    setSending(true);
    try {
      const result = await onSend(trimmed, activeProvince, activeSector, replyTo?.id ?? null);
      if (result.ok) {
        setText('');
        onCancelReply?.();
        onCancelEdit?.();
      } else {
        if (result.error === 'rate_limited') {
          showNotice(
            'info',
            'Límite alcanzado',
            'Has publicado varios mensajes recientemente. Espera unos minutos.',
          );
        } else if (result.error === 'banned') {
          const mins = result.ban_minutes ?? 30;
          const duration =
            mins >= 1440
              ? `${Math.round(mins / 60)} horas`
              : mins >= 60
                ? `${Math.round(mins / 60)} ${Math.round(mins / 60) === 1 ? 'hora' : 'horas'}`
                : `${mins} minutos`;
          const until = result.banned_until
            ? new Date(result.banned_until).toLocaleString()
            : null;
          showNotice(
            'suspend',
            'Cuenta suspendida',
            until
              ? `Suspensión de ${duration}. Podrás publicar de nuevo el ${until}.`
              : `Tu cuenta no puede publicar por ahora (${duration}).`,
            { isDestructive: true },
          );
        } else if (result.error === 'moderation_rejected') {
          const strike = result.strike;
          const needed = result.strikes_needed ?? 3;
          showNotice(
            'warning',
            'Mensaje rechazado',
            typeof strike === 'number'
              ? `Lenguaje no permitido. Intento ${strike}/${needed}. Al llegar a 3 se suspende la cuenta temporalmente.`
              : 'Tu mensaje contiene palabras o términos no permitidos.',
            { snippet: trimmed },
          );
        } else if (result.error === 'auth_required' || result.error === 'username_required') {
          showNotice(
            'info',
            'Identificación requerida',
            'Debes configurar tu apodo antes de publicar.',
          );
        } else if (result.error === 'empty') {
          showNotice('info', 'Mensaje vacío', 'Escribe algo antes de actualizar.');
        } else if (result.error === 'forbidden' || result.error === 'not_found') {
          showNotice(
            'info',
            'No se pudo editar',
            'Este mensaje ya no se puede actualizar.',
          );
        } else {
          showNotice(
            'info',
            editingPost ? 'No se pudo actualizar' : 'No se pudo enviar',
            editingPost
              ? 'Ocurrió un error al actualizar tu mensaje. Intenta de nuevo.'
              : 'Ocurrió un error al publicar tu mensaje. Intenta de nuevo.',
          );
        }
      }
    } catch {
      showNotice('info', 'Sin conexión', 'No se pudo conectar con el servidor.');
    } finally {
      setSending(false);
    }
  };

  // 1. Estado: No autenticado con Google
  if (!isGoogleAuth) {
    return (
      <View style={styles.authGateContainer}>
        <View style={styles.authGateTextContainer}>
          <Text style={styles.authGateTitle}>¿Quieres participar?</Text>
          <Text style={styles.authGateSubtitle}>
            Inicia sesión con Google para comentar y avisar a tus vecinos.
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.googleButton, pressed && styles.googleButtonPressed]}
          onPress={onRequestGoogleSignIn}
        >
          <Ionicons name="logo-google" size={16} color="#ffffff" style={{ marginRight: 8 }} />
          <Text style={styles.googleButtonText}>Entrar con Google</Text>
        </Pressable>
      </View>
    );
  }

  // 1b. Google ok, perfil todavía cargando → no mostrar "Configura tu apodo"
  if (profileLoading || !profile) {
    return (
      <View style={styles.authGateContainer}>
        <ActivityIndicator color={LuzRD.primary} />
        <Text style={[styles.authGateSubtitle, { marginTop: 10, textAlign: 'center' }]}>
          Entrando a tu cuenta…
        </Text>
      </View>
    );
  }

  // 2. Estado: Autenticado pero sin apodo configurado
  if (!hasUsername) {
    return (
      <View style={styles.authGateContainer}>
        <View style={styles.authGateTextContainer}>
          <Text style={styles.authGateTitle}>Configura tu apodo</Text>
          <Text style={styles.authGateSubtitle}>
            Elige el nombre con el que tus vecinos verán tus mensajes.
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.primaryActionBtn, pressed && styles.googleButtonPressed]}
          onPress={onRequestSetUsername}
        >
          <Ionicons name="person-circle-outline" size={18} color="#ffffff" style={{ marginRight: 6 }} />
          <Text style={styles.primaryActionBtnText}>Elegir apodo</Text>
        </Pressable>
      </View>
    );
  }

  // 3. Estado: Autenticado y listo para escribir
  return (
    <View style={styles.composerWrapper}>
      {editingPost ? (
        <View style={styles.replyBar}>
          <View style={styles.replyBarText}>
            <Text style={styles.replyBarLabel} numberOfLines={1}>
              Editando tu mensaje
            </Text>
            <Text style={styles.replyBarSnippet} numberOfLines={1}>
              {editingPost.body}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setText('');
              onCancelEdit?.();
            }}
            hitSlop={10}
          >
            <Ionicons name="close" size={18} color="#94a3b8" />
          </Pressable>
        </View>
      ) : replyTo ? (
        <View style={styles.replyBar}>
          <View style={styles.replyBarText}>
            <Text style={styles.replyBarLabel} numberOfLines={1}>
              Respondiendo a @{replyTo.author_label}
            </Text>
            <Text style={styles.replyBarSnippet} numberOfLines={1}>
              {replyTo.body}
            </Text>
          </View>
          <Pressable onPress={onCancelReply} hitSlop={10}>
            <Ionicons name="close" size={18} color="#94a3b8" />
          </Pressable>
        </View>
      ) : null}
      <View style={styles.topInfoRow}>
        <View style={styles.sectorPickerTrigger}>
          <Ionicons name="location-sharp" size={12} color={LuzRD.primary} />
          <Text style={styles.sectorPickerText} numberOfLines={1}>
            Se publica en tu GPS · {activeSectorName || 'detectando...'}
          </Text>
        </View>

        <Text
          style={[
            styles.charCounter,
            text.length > maxLength && { color: '#ef4444', fontWeight: '700' },
          ]}
        >
          {text.length}/{maxLength}
        </Text>
      </View>

      {/* Input y botón enviar */}
      <View style={styles.inputRow}>
        <TextInput
          ref={inputRef}
          style={styles.textInput}
          value={text}
          onChangeText={setText}
          placeholder={
            editingPost
              ? 'Actualiza tu mensaje...'
              : replyTo
                ? `Responder a @${replyTo.author_label}...`
                : 'Escribe un mensaje para tu zona...'
          }
          placeholderTextColor="#64748b"
          multiline
          maxLength={maxLength + 50}
          onFocus={() => onInputFocus?.()}
        />

        <Pressable
          style={[
            styles.sendButton,
            (!text.trim() || sending) && styles.sendButtonDisabled,
          ]}
          onPress={handlePressSend}
          disabled={!text.trim() || sending}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Ionicons
              name={editingPost ? 'checkmark' : 'send'}
              size={16}
              color="#ffffff"
              style={editingPost ? undefined : { marginLeft: 2 }}
            />
          )}
        </Pressable>
      </View>

      <CommunityConfirmModal
        visible={notice.visible}
        type={notice.type}
        title={notice.title}
        description={notice.description}
        snippet={notice.snippet}
        confirmText={notice.confirmText}
        isDestructive={notice.isDestructive}
        hideCancel
        onClose={() => setNotice((prev) => ({ ...prev, visible: false }))}
        onConfirm={() => setNotice((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  authGateContainer: {
    backgroundColor: '#1e293b',
    borderTopWidth: 1,
    borderTopColor: 'rgba(71, 85, 105, 0.4)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  authGateTextContainer: {
    flex: 1,
  },
  authGateTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 2,
  },
  authGateSubtitle: {
    fontSize: 11,
    color: '#94a3b8',
    lineHeight: 15,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.6)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 20,
  },
  googleButtonPressed: {
    opacity: 0.8,
  },
  googleButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LuzRD.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  primaryActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderLeftWidth: 3,
    borderLeftColor: LuzRD.primary,
  },
  replyBarText: {
    flex: 1,
  },
  replyBarLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fda4af',
  },
  replyBarSnippet: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  composerWrapper: {
    backgroundColor: '#1e293b',
    borderTopWidth: 1,
    borderTopColor: 'rgba(71, 85, 105, 0.4)',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
  },
  topInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  sectorPickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.6)',
    gap: 4,
    maxWidth: '75%',
  },
  sectorPickerText: {
    fontSize: 11,
    color: '#cbd5e1',
    fontWeight: '600',
  },
  charCounter: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    color: '#ffffff',
    maxHeight: 100,
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: LuzRD.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
});
