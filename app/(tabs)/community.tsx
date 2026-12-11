import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Pressable,
  RefreshControl,
  Keyboard,
  Platform,
  Alert,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  useAnimatedKeyboard,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';
import { useCommunityFeed, type FeedTab } from '@/hooks/useCommunityFeed';
import { ChatBubble } from '@/components/community/ChatBubble';
import { Composer } from '@/components/community/Composer';
import { UsernameModal } from '@/components/community/UsernameModal';
import { ReportModal } from '@/components/community/ReportModal';
import { GoogleAuthWebView } from '@/components/community/GoogleAuthWebView';
import { CommunityConfirmModal } from '@/components/community/CommunityConfirmModal';
import { MutedAuthorsModal } from '@/components/community/MutedAuthorsModal';
import { ModeratedUsersModal } from '@/components/community/ModeratedUsersModal';
import type { ModeratedCommunityUser } from '@/services/community';
import {
  CommunityZonePicker,
  type CommunityTargetId,
} from '@/components/community/CommunityZonePicker';
import { type SectorPost } from '@/services/community';
import {
  completeOAuthFromUrl,
  isExpoGo,
  prepareGoogleOAuth,
} from '@/services/googleAuth';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  getLastKnownCoords,
  isLastKnownFresh,
  setLastKnownCoords,
  shouldAcceptGpsFix,
} from '@/lib/lastKnownLocation';
import {
  useSavedZones,
  getCachedSavedZones,
  getCachedDefaultZoneId,
} from '@/hooks/useUserSavedZones';
import AsyncStorage from '@react-native-async-storage/async-storage';

const COMMUNITY_TARGET_KEY = 'luzrd_community_feed_target';

export default function CommunityScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const flatListRef = useRef<FlatList>(null);

  const keyboard = useAnimatedKeyboard({
    isStatusBarTranslucentAndroid: true,
    isNavigationBarTranslucentAndroid: true,
  });

  const animatedChatAreaStyle = useAnimatedStyle(() => ({
    // La barra de pestañas se queda visible (si no, al bajar el teclado
    // reaparece de golpe y el recuadro pestañea). Solo se levanta la
    // diferencia entre teclado y tabs.
    paddingBottom: Math.max(0, keyboard.height.value - tabBarHeight),
  }));

  // Zonas guardadas y ubicación
  const { zones: savedZones } = useSavedZones();
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number } | null>(
    () => {
      const cached = getLastKnownCoords();
      return cached ? { lat: cached.lat, lng: cached.lng } : null;
    }
  );
  const coordsRef = useRef(currentCoords);
  coordsRef.current = currentCoords;
  const zoneList = savedZones.length > 0 ? savedZones : getCachedSavedZones();

  const obtainLocation = useCallback(async (opts?: { force?: boolean }) => {
    try {
      const cached = getLastKnownCoords();
      const baseline = coordsRef.current ?? cached;
      if (!opts?.force && Platform.OS === 'web' && cached && isLastKnownFresh()) {
        if (!coordsRef.current) {
          setCurrentCoords({ lat: cached.lat, lng: cached.lng });
        }
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;

      let loc: Location.LocationObject | null = null;
      try {
        loc = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<null>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
        ]);
      } catch {
        loc = null;
      }

      if (!loc) {
        loc = await Location.getLastKnownPositionAsync();
      }

      if (!loc) return;
      const { latitude, longitude, accuracy } = loc.coords;
      const next = { lat: latitude, lng: longitude, accuracyM: accuracy };
      if (!opts?.force && !shouldAcceptGpsFix(baseline, next)) {
        return;
      }
      setCurrentCoords({ lat: latitude, lng: longitude });
      setLastKnownCoords(latitude, longitude, accuracy);
    } catch {
      // Fallback silencioso
    }
  }, []);

  useEffect(() => {
    void obtainLocation();
  }, [obtainLocation]);

  useFocusEffect(
    useCallback(() => {
      // En web, volver a la pestaña no debe disparar GPS otra vez (pestañeo + sector falso).
      if (Platform.OS === 'web') return;
      if (isLastKnownFresh()) return;
      void obtainLocation();
    }, [obtainLocation])
  );

  const [feedTargetId, setFeedTargetId] = useState<CommunityTargetId>('gps');
  const [zonePickerVisible, setZonePickerVisible] = useState(false);

  // Comunidad siempre arranca en GPS real. Las zonas guardadas solo si el usuario las elige.
  // Limpiamos preferencias viejas (ej. "Casa" → Prado Oriental) que confundían la ubicación.
  useEffect(() => {
    AsyncStorage.setItem(COMMUNITY_TARGET_KEY, 'gps').catch(() => {});
    setFeedTargetId('gps');
  }, []);

  const selectFeedTarget = (id: CommunityTargetId) => {
    setFeedTargetId(id);
    AsyncStorage.setItem(COMMUNITY_TARGET_KEY, id).catch(() => {});
  };

  const selectedSavedZone = useMemo(
    () => (feedTargetId && feedTargetId !== 'gps' ? zoneList.find((z) => z.id === feedTargetId) ?? null : null),
    [feedTargetId, zoneList]
  );

  const feedLat = selectedSavedZone?.lat ?? currentCoords?.lat ?? null;
  const feedLng = selectedSavedZone?.lng ?? currentCoords?.lng ?? null;
  const canPickZone = zoneList.length > 0;
  const viewingLabel = selectedSavedZone?.name ?? 'Mi ubicación';

  // Hook del feed
  const {
    tab,
    setTab,
    config,
    activePosts,
    sectorPosts,
    nationalPosts,
    loading,
    refreshing,
    onRefresh: onFeedRefresh,
    profile,
    profileLoading,
    isGoogleAuth,
    activeProvince,
    activeProvinceName,
    activeSector,
    activeSectorName,
    publishProvince,
    publishProvinceName,
    publishSector,
    publishSectorName,
    publish,
    editPost,
    deletePost,
    banUser,
    unbanUser,
    refreshModeratedUsers,
    moderatedUsers,
    moderatedLoading,
    setUserRole,
    reportPost,
    mutedAuthors,
    muteUser,
    unmuteUser,
    setUsername,
    signInGoogle,
    signOut,
    refreshAuthAndProfile,
  } = useCommunityFeed({
    gpsLat: feedLat,
    gpsLng: feedLng,
    publishLat: currentCoords?.lat ?? null,
    publishLng: currentCoords?.lng ?? null,
  });

  const onRefresh = useCallback(async () => {
    await obtainLocation({ force: true });
    await onFeedRefresh();
  }, [obtainLocation, onFeedRefresh]);

  const [mutedModalVisible, setMutedModalVisible] = useState(false);
  const [moderatedModalVisible, setModeratedModalVisible] = useState(false);
  const [unbanBusyId, setUnbanBusyId] = useState<string | null>(null);
  const [usernameModalVisible, setUsernameModalVisible] = useState(false);
  const [profileMenuVisible, setProfileMenuVisible] = useState(false);
  const [reportingPost, setReportingPost] = useState<SectorPost | null>(null);
  const [googleAuthUrl, setGoogleAuthUrl] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<SectorPost | null>(null);
  const [editingPost, setEditingPost] = useState<SectorPost | null>(null);

  // Más recientes primero: la lista invertida los pinta abajo, como un chat.
  const chronologicalPosts = useMemo(() => {
    return activePosts;
  }, [activePosts]);

  const stickToLatestRef = useRef(true);
  const lastItemIdRef = useRef<string | null>(null);
  const scrollRetryTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const scrollToLatest = useCallback((animated = false) => {
    const run = () => {
      // Lista invertida: offset 0 es el mensaje más reciente (abajo en pantalla).
      flatListRef.current?.scrollToOffset({ offset: 0, animated });
    };
    run();
    scrollRetryTimers.current.forEach(clearTimeout);
    scrollRetryTimers.current = [40, 160, 320].map((ms) => setTimeout(run, ms));
  }, []);

  useEffect(() => {
    return () => {
      scrollRetryTimers.current.forEach(clearTimeout);
    };
  }, []);

  const handleRevealLatest = useCallback(() => {
    stickToLatestRef.current = true;
    scrollToLatest(true);
  }, [scrollToLatest]);

  // Al cargar, al cambiar de pestaña o al iniciar sesión: ir al último mensaje
  useEffect(() => {
    if (loading || chronologicalPosts.length === 0) return;
    const lastId = chronologicalPosts[0]?.id ?? null;
    const tailChanged = lastId !== lastItemIdRef.current;
    lastItemIdRef.current = lastId;
    if (tailChanged) {
      stickToLatestRef.current = true;
    }
    if (stickToLatestRef.current) {
      scrollToLatest(false);
    }
  }, [chronologicalPosts, loading, tab, isGoogleAuth, scrollToLatest]);

  useFocusEffect(
    useCallback(() => {
      stickToLatestRef.current = true;
      scrollToLatest(false);
    }, [scrollToLatest]),
  );

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => {
        handleRevealLatest();
      },
    );
    return () => {
      showSub.remove();
    };
  }, [handleRevealLatest]);

  const handleListScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    // Invertida: el último mensaje está en offset 0.
    stickToLatestRef.current = event.nativeEvent.contentOffset.y < 80;
  };

  const promptedUsernameRef = useRef(false);
  useEffect(() => {
    if (!isGoogleAuth || profileLoading) return;
    if (profile?.ok) {
      if (profile.has_username || profile.is_admin) {
        setUsernameModalVisible(false);
      } else if (!promptedUsernameRef.current) {
        promptedUsernameRef.current = true;
        setUsernameModalVisible(true);
      }
    }
  }, [isGoogleAuth, profile, profileLoading]);

  const [signOutConfirmVisible, setSignOutConfirmVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const isProtectedAdminAuthor = (authorLabel?: string | null) =>
    (authorLabel || '').replace(/^@/, '').toLowerCase().trim() === 'admin';

  const handleConfirmReport = async (post: SectorPost, reason: string) => {
    if (isProtectedAdminAuthor(post.author_label) || post.is_moderator) {
      setToastMessage('No se puede reportar a la cuenta oficial ni a moderadores.');
      return;
    }
    await reportPost(post, reason);
    setToastMessage('Reporte enviado. Hemos ocultado este mensaje.');
  };

  const handleModerateBan = async (post: SectorPost, durationHours: number | null) => {
    if (isProtectedAdminAuthor(post.author_label)) {
      setToastMessage('La cuenta @admin esta protegida. No se puede suspender ni banear.');
      return;
    }
    const res = await banUser(post.id, durationHours);
    if (res.ok) {
      setToastMessage(
        durationHours
          ? `Se suspendió a @${post.author_label} por ${durationHours}h.`
          : `Se baneó a @${post.author_label} definitivamente.`
      );
    } else {
      setToastMessage(res.error || 'No se pudo completar la acción.');
    }
  };

  const handleModerateSetRole = async (post: SectorPost, role: 'moderator' | 'user') => {
    if (isProtectedAdminAuthor(post.author_label)) {
      setToastMessage('La cuenta @admin esta protegida. No se puede cambiar su rol.');
      return;
    }
    const res = await setUserRole(post.id, role);
    if (res.ok) {
      setToastMessage(
        role === 'moderator'
          ? `¡@${post.author_label} ahora es moderador!`
          : `Se quitaron los permisos de moderador a @${post.author_label}.`
      );
    } else {
      setToastMessage(res.error || 'No se pudo actualizar el rol.');
    }
  };

  const handleMuteAuthor = async (authorLabel: string) => {
    if (isProtectedAdminAuthor(authorLabel)) {
      setToastMessage('No se puede silenciar a la cuenta @admin.');
      return;
    }
    await muteUser(authorLabel);
    setToastMessage(`Silenciaste a @${authorLabel}.`);
  };

  const handleUnmuteAuthor = async (authorLabel: string) => {
    await unmuteUser(authorLabel);
    setToastMessage(`Ya puedes ver los mensajes de @${authorLabel}.`);
  };

  const isStaff = Boolean(
    isGoogleAuth && profile?.ok && (profile.is_admin || profile.is_moderator)
  );

  const handleOpenModerated = () => {
    setModeratedModalVisible(true);
    void refreshModeratedUsers();
  };

  const handleUnbanUser = async (user: ModeratedCommunityUser) => {
    setUnbanBusyId(user.user_id);
    try {
      const res = await unbanUser(user.user_id);
      if (res.ok) {
        setToastMessage(`Desbloqueaste a @${user.username}.`);
      } else {
        setToastMessage(res.error || 'No se pudo desbloquear.');
      }
    } finally {
      setUnbanBusyId(null);
    }
  };

  const handleRequestSignOut = () => {
    setSignOutConfirmVisible(true);
  };

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, 16) }]}>
      {/* 1. Header principal */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeft}>
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                Comunidad
              </Text>
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>EN VIVO</Text>
              </View>
            </View>
          </View>

          <View style={styles.headerRight}>
            <Pressable
              style={styles.rankingIconBtn}
              onPress={() => router.push('/ranking')}
              accessibilityLabel="Ver Ranking"
            >
              <Ionicons name="trophy-outline" size={16} color="#f59e0b" />
            </Pressable>

            <Pressable
              style={styles.mutedIconBtn}
              onPress={() => setMutedModalVisible(true)}
              accessibilityLabel="Ver silenciados"
            >
            <Ionicons name="volume-mute-outline" size={16} color="#cbd5e1" />
            {mutedAuthors.length > 0 ? (
              <View style={styles.mutedBadge}>
                <Text style={styles.mutedBadgeText}>
                  {mutedAuthors.length > 9 ? '9+' : String(mutedAuthors.length)}
                </Text>
              </View>
            ) : null}
          </Pressable>
          {isStaff ? (
            <Pressable
              style={styles.mutedIconBtn}
              onPress={handleOpenModerated}
              accessibilityLabel="Ver bloqueados y suspendidos"
            >
              <Ionicons name="shield-checkmark-outline" size={16} color="#fda4af" />
              {moderatedUsers.length > 0 ? (
                <View style={[styles.mutedBadge, styles.moderatedBadge]}>
                  <Text style={styles.mutedBadgeText}>
                    {moderatedUsers.length > 9 ? '9+' : String(moderatedUsers.length)}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
          {isGoogleAuth && profile?.ok && profile.has_username ? (
            <Pressable
              style={styles.profileChip}
              onPress={() => setProfileMenuVisible(true)}
              accessibilityLabel="Opciones de perfil"
            >
              <Text style={styles.profileChipText} numberOfLines={1} ellipsizeMode="tail">
                @{profile.username}
              </Text>
              <Ionicons name="chevron-down" size={14} color="#94a3b8" />
            </Pressable>
          ) : isGoogleAuth && profileLoading ? (
            <View style={styles.profileChip}>
              <ActivityIndicator size="small" color="#94a3b8" />
            </View>
          ) : isGoogleAuth ? (
            <Pressable
              style={styles.profileChip}
              onPress={() => setUsernameModalVisible(true)}
              accessibilityLabel="Elegir apodo"
            >
              <Text style={styles.profileChipText} numberOfLines={1}>
                Elegir apodo
              </Text>
              <Ionicons name="person-outline" size={14} color="#94a3b8" />
            </Pressable>
          ) : (
            <Pressable
              style={styles.refreshIconBtn}
              onPress={() => void onRefresh()}
              disabled={refreshing}
            >
              <Ionicons
                name="refresh"
                size={18}
                color="#cbd5e1"
                style={refreshing ? styles.refreshingIcon : undefined}
              />
            </Pressable>
          )}
        </View>
        </View>
        <Text style={styles.headerSubtitle} numberOfLines={1}>
          Vecinos reportando y conversando en tiempo real
        </Text>
      </View>

      {/* 2. Selector de vista: Tus zonas vs Todo el País */}
      <View style={styles.tabsContainer}>
        <Pressable
          style={[styles.tabButton, tab === 'sector' && styles.tabButtonActive]}
          onPress={() => setTab('sector')}
        >
          <Ionicons
            name="location"
            size={14}
            color={tab === 'sector' ? '#ffffff' : '#94a3b8'}
          />
          <Text
            style={[styles.tabText, tab === 'sector' && styles.tabTextActive]}
            numberOfLines={1}
          >
            Sector
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabButton, tab === 'national' && styles.tabButtonActive]}
          onPress={() => setTab('national')}
        >
          <Ionicons
            name="globe-outline"
            size={14}
            color={tab === 'national' ? '#ffffff' : '#94a3b8'}
          />
          <Text
            style={[styles.tabText, tab === 'national' && styles.tabTextActive]}
          >
            Todo el país
          </Text>
        </Pressable>
      </View>

      {tab === 'sector' ? (
        <Pressable
          style={[styles.viewingRow, canPickZone && styles.viewingRowTappable]}
          onPress={canPickZone ? () => setZonePickerVisible(true) : undefined}
          disabled={!canPickZone}
        >
          <Ionicons
            name={selectedSavedZone ? 'bookmark' : 'navigate'}
            size={13}
            color="#fda4af"
          />
          <Text style={styles.viewingText} numberOfLines={1}>
            Viendo {viewingLabel}
            {activeSectorName && activeSectorName !== viewingLabel
              ? ` · ${activeSectorName}`
              : ''}
          </Text>
          {canPickZone ? (
            <Ionicons name="swap-horizontal" size={14} color="#94a3b8" />
          ) : null}
        </Pressable>
      ) : null}

      {toastMessage ? (
        <View style={styles.toastCard}>
          <Ionicons name="checkmark-circle" size={16} color="#34d399" />
          <Text style={styles.toastCardText} numberOfLines={2}>
            {toastMessage}
          </Text>
          <Pressable onPress={() => setToastMessage(null)} hitSlop={8}>
            <Ionicons name="close" size={14} color="#94a3b8" />
          </Pressable>
        </View>
      ) : null}

      {/* 3. Lista de mensajes / Chat */}
      <Animated.View style={[styles.chatArea, animatedChatAreaStyle]}>
        {loading && !refreshing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={LuzRD.primary} />
            <Text style={styles.loadingText}>Cargando mensajes de la comunidad...</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={chronologicalPosts}
            inverted
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            onScroll={handleListScroll}
            scrollEventThrottle={16}
            onContentSizeChange={() => {
              if (stickToLatestRef.current) {
                scrollToLatest(false);
              }
            }}
            maintainVisibleContentPosition={{
              minIndexForVisible: 0,
              autoscrollToTopThreshold: 80,
            }}
            initialNumToRender={24}
            windowSize={12}
            removeClippedSubviews={false}
            renderItem={({ item }) => (
              <ChatBubble
                post={item}
                showSectorTag={tab === 'national'}
                isViewerModerator={Boolean(
                  isGoogleAuth &&
                    profile?.ok &&
                    (profile.is_admin || profile.is_moderator),
                )}
                isViewerAdmin={Boolean(isGoogleAuth && profile?.ok && profile.is_admin)}
                onDelete={
                  isGoogleAuth && profile?.ok
                    ? (id) => void deletePost(id)
                    : undefined
                }
                onModerateBan={
                  isGoogleAuth && profile?.ok && (profile.is_admin || profile.is_moderator)
                    ? (post, duration) => void handleModerateBan(post, duration)
                    : undefined
                }
                onModerateSetRole={
                  isGoogleAuth && profile?.ok && profile.is_admin
                    ? (post, role) => void handleModerateSetRole(post, role)
                    : undefined
                }
                onReport={(post) => setReportingPost(post)}
                onMute={(author) => void handleMuteAuthor(author)}
                onEdit={
                  isGoogleAuth && profile?.ok && (profile.has_username || profile.is_admin)
                    ? (post) => {
                        setReplyTo(null);
                        setEditingPost(post);
                      }
                    : undefined
                }
                onReply={
                  isGoogleAuth && profile?.ok && profile.has_username
                    ? (post) => {
                        setEditingPost(null);
                        setReplyTo(post);
                      }
                    : undefined
                }
              />
            )}
            contentContainerStyle={[
              styles.listContent,
              chronologicalPosts.length === 0 && styles.listContentEmpty,
            ]}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={LuzRD.primary}
                colors={[LuzRD.primary]}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons
                    name={tab === 'sector' ? 'chatbubble-ellipses-outline' : 'earth-outline'}
                    size={32}
                    color="#64748b"
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {tab === 'sector'
                    ? `Sin mensajes en ${activeSectorName || viewingLabel}`
                    : 'Sin publicaciones recientes'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {tab === 'sector'
                    ? 'Sé el primero en avisar si hay luz o consultar el estado con tus vecinos.'
                    : 'Los reportes y comentarios de todo el país aparecerán aquí en vivo.'}
                </Text>
              </View>
            }
          />
        )}

        {/* 4. Barra de composición inferior */}
        <Composer
          isGoogleAuth={isGoogleAuth}
          profile={profile}
          profileLoading={profileLoading}
          activeProvince={publishProvince}
          activeProvinceName={publishProvinceName}
          activeSector={publishSector}
          activeSectorName={publishSectorName}
          maxLength={config?.maxLength ?? 280}
          replyTo={replyTo}
          editingPost={editingPost}
          onCancelReply={() => setReplyTo(null)}
          onCancelEdit={() => setEditingPost(null)}
          onSend={async (body, province, sector, replyToId) => {
            if (editingPost) {
              const res = await editPost(editingPost.id, body);
              if (res.ok) {
                setEditingPost(null);
                setToastMessage('Mensaje actualizado.');
              }
              return res;
            }
            return publish(body, province, sector, replyToId);
          }}
          onRequestGoogleSignIn={() => {
            void (async () => {
              if (isExpoGo()) {
                const { beginOAuthGate, endOAuthGate } = await import('@/services/oauthGate');
                beginOAuthGate();
                const prep = await prepareGoogleOAuth();
                if (!prep.ok) {
                  endOAuthGate(2_000);
                  Alert.alert('No se pudo entrar con Google', prep.error || 'Inténtalo de nuevo.');
                  return;
                }
                setGoogleAuthUrl(prep.authUrl);
                return;
              }
              const res = await signInGoogle();
              if (!res.ok) {
                Alert.alert(
                  'No se pudo entrar con Google',
                  res.error || 'Inténtalo de nuevo.'
                );
                return;
              }
              if (res.profile?.ok && !res.profile.has_username && !res.profile.is_admin) {
                setUsernameModalVisible(true);
              }
            })();
          }}
          onRequestSetUsername={() => setUsernameModalVisible(true)}
          onInputFocus={handleRevealLatest}
        />
      </Animated.View>

      {/* 5. Modales de Apodo y Reporte */}
      <MutedAuthorsModal
        visible={mutedModalVisible}
        authors={mutedAuthors}
        onClose={() => setMutedModalVisible(false)}
        onUnmute={(author) => void handleUnmuteAuthor(author)}
      />

      <ModeratedUsersModal
        visible={moderatedModalVisible}
        users={moderatedUsers}
        loading={moderatedLoading}
        busyUserId={unbanBusyId}
        onClose={() => setModeratedModalVisible(false)}
        onUnban={(user) => void handleUnbanUser(user)}
      />

      <UsernameModal
        visible={usernameModalVisible}
        currentUsername={
          profile?.ok && profile.has_username ? profile.username : null
        }
        canChange={
          !profile?.ok ||
          !profile.has_username ||
          profile.can_change_username !== false ||
          Boolean(profile.is_admin || profile.is_moderator)
        }
        nextChangeAt={profile?.ok ? profile.next_change_at ?? null : null}
        onClose={() => setUsernameModalVisible(false)}
        onSave={async (name) => {
          const wasEdit = Boolean(profile?.ok && profile.has_username);
          const res = await setUsername(name);
          if (res.ok) {
            const isStaff =
              profile?.ok === true &&
              Boolean(profile.is_admin || profile.is_moderator);
            setToastMessage(
              wasEdit
                ? isStaff
                  ? 'Apodo actualizado.'
                  : 'Apodo actualizado. El próximo cambio es en 30 días.'
                : 'Apodo guardado.',
            );
          }
          return res;
        }}
      />

      <Modal
        visible={profileMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileMenuVisible(false)}
      >
        <Pressable
          style={styles.profileMenuOverlay}
          onPress={() => setProfileMenuVisible(false)}
        >
          <Pressable style={styles.profileMenuCard} onPress={() => {}}>
            <Text style={styles.profileMenuTitle}>
              @{profile?.ok ? profile.username : 'vecino'}
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.profileMenuOption,
                pressed && styles.profileMenuOptionPressed,
              ]}
              onPress={() => {
                setProfileMenuVisible(false);
                router.push('/ranking');
              }}
            >
              <Ionicons name="trophy-outline" size={18} color="#f59e0b" />
              <Text style={[styles.profileMenuOptionText, { color: '#f59e0b' }]}>
                Ranking de Puntos
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.profileMenuOption,
                pressed && styles.profileMenuOptionPressed,
              ]}
              onPress={() => {
                setProfileMenuVisible(false);
                setUsernameModalVisible(true);
              }}
            >
              <Ionicons name="pencil-outline" size={18} color="#38bdf8" />
              <Text style={[styles.profileMenuOptionText, { color: '#38bdf8' }]}>
                Cambiar apodo
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.profileMenuOption,
                pressed && styles.profileMenuOptionPressed,
              ]}
              onPress={() => {
                setProfileMenuVisible(false);
                handleRequestSignOut();
              }}
            >
              <Ionicons name="log-out-outline" size={18} color="#fda4af" />
              <Text style={[styles.profileMenuOptionText, { color: '#fda4af' }]}>
                Cerrar sesión
              </Text>
            </Pressable>
            <Pressable
              style={styles.profileMenuCancel}
              onPress={() => setProfileMenuVisible(false)}
            >
              <Text style={styles.profileMenuCancelText}>Cancelar</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <ReportModal
        visible={reportingPost !== null}
        post={reportingPost}
        onClose={() => setReportingPost(null)}
        onConfirmReport={handleConfirmReport}
      />

      <CommunityZonePicker
        visible={zonePickerVisible}
        onClose={() => setZonePickerVisible(false)}
        savedZones={zoneList}
        selectedId={feedTargetId === 'gps' || feedTargetId == null ? 'gps' : feedTargetId}
        gpsLabel={
          feedTargetId === 'gps' || feedTargetId == null
            ? activeSectorName || 'Sector según tu GPS'
            : 'Sector según tu GPS'
        }
        onSelect={selectFeedTarget}
      />

      {googleAuthUrl ? (
        <GoogleAuthWebView
          authUrl={googleAuthUrl}
          onClose={() => {
            setGoogleAuthUrl(null);
            void import('@/services/oauthGate').then((m) => m.endOAuthGate(2_000));
          }}
          onCaptured={(url) => {
            setGoogleAuthUrl(null);
            void (async () => {
              const res = await completeOAuthFromUrl(url);
              const { endOAuthGate } = await import('@/services/oauthGate');
              await import('@/services/backgroundOutageDetector')
                .then((m) => m.resyncDetectorSensorsQuiet())
                .catch(() => {});
              endOAuthGate();
              if (!res.ok) {
                setToastMessage(res.error || 'No se pudo entrar con Google.');
                return;
              }
              await refreshAuthAndProfile();
              await onFeedRefresh();
              if (res.profile?.ok && !res.profile.has_username && !res.profile.is_admin) {
                setUsernameModalVisible(true);
              }
            })();
          }}
        />
      ) : null}

      <CommunityConfirmModal
        visible={signOutConfirmVisible}
        type="mute"
        title="Cerrar sesión"
        description="¿Deseas desconectar tu cuenta de Google de la comunidad?"
        cancelText="Cancelar"
        confirmText="Cerrar sesión"
        isDestructive={false}
        onClose={() => setSignOutConfirmVisible(false)}
        onConfirm={() => {
          setSignOutConfirmVisible(false);
          void signOut();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(71, 85, 105, 0.25)',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    paddingRight: 4,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    minWidth: 0,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
    flexShrink: 0,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(225, 29, 72, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(225, 29, 72, 0.35)',
    gap: 4,
    flexShrink: 0,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: LuzRD.primary,
  },
  liveText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#fda4af',
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    marginTop: 6,
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 16,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  rankingIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  mutedIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(30, 41, 59, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  mutedBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: LuzRD.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  mutedBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  moderatedBadge: {
    backgroundColor: '#be123c',
  },
  profileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.5)',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 4,
    maxWidth: 104,
    flexShrink: 1,
  },
  profileChipText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#fda4af',
    maxWidth: 76,
  },
  profileMenuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  profileMenuCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.55)',
  },
  profileMenuTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fda4af',
    textAlign: 'center',
    marginBottom: 8,
  },
  profileMenuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  profileMenuOptionPressed: {
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
  },
  profileMenuOptionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  profileMenuCancel: {
    marginTop: 6,
    paddingVertical: 10,
    alignItems: 'center',
  },
  profileMenuCancelText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8',
  },
  refreshIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(30, 41, 59, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  refreshingIcon: {
    opacity: 0.5,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    padding: 4,
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.3)',
    gap: 4,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 9,
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: LuzRD.primary,
    shadowColor: LuzRD.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  viewingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.35)',
  },
  viewingRowTappable: {
    borderColor: 'rgba(225, 29, 72, 0.28)',
  },
  viewingText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  chatArea: {
    flex: 1,
  },
  listContent: {
    paddingTop: 20,
    paddingBottom: 12,
    paddingHorizontal: 4,
    flexGrow: 1,
  },
  listContentEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 40,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(30, 41, 59, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  toastCardText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#6ee7b7',
  },
});
