import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Share,
  Image,
  DeviceEventEmitter,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { LuzRD } from '@/constants/Colors';
import { TRUST_RANKS, getTrustRank } from '@/constants/TrustRanks';
import {
  LeaderboardUser,
  fetchCommunityLeaderboard,
  getMyCommunityProfile,
  setCommunityUsername,
  autoApplySavedNicknameIfEligible,
  isPlaceholderCommunityUsername,
  CommunityProfile,
  getMyReferralStats,
  ReferralStats,
} from '@/services/community';
import { useTrustScore } from '@/hooks/useTrustScore';
import { UsernameModal } from '@/components/community/UsernameModal';
import { GoogleAuthWebView } from '@/components/community/GoogleAuthWebView';
import { PointCelebrationModal } from '@/components/community/PointCelebrationModal';
import { CustomAlert } from '@/components/CustomAlert';
import {
  completeOAuthFromUrl,
  isExpoGo,
  prepareGoogleOAuth,
  signInOrLinkWithGoogle,
  isUserGoogleAuthenticated,
} from '@/services/googleAuth';
import { beginOAuthGate, endOAuthGate, setOAuthReturnRoute } from '@/services/oauthGate';
import { supabase } from '@/lib/supabase';
import { SHARE_APP_MESSAGE } from '@/constants/ShareMessages';
import { buildReferralPlayStoreUrl } from '@/services/referralAttribution';
import { referralInviteMessage, shareReferralInvite } from '@/services/referralShare';
import {
  getPrefetchedRanking,
  rememberRankingPrefetch,
} from '@/lib/tabPrefetch';
import {
  claimCommunityJoinMission,
  COMMUNITY_JOIN_POINTS,
  fetchMyMissionProgress,
  MISSION_AWARDED_EVENT,
  type MissionProgress,
} from '@/services/missionAwards';
import { useCommunityLinks } from '@/hooks/useCommunityLinks';
import { openExternalUrl } from '@/lib/openExternalUrl';

function getAvatarInitial(name: string): string {
  const clean = (name || '').replace(/^@/, '').trim();
  return clean ? clean.charAt(0).toUpperCase() : 'V';
}

const GRADIENT_PALETTES = [
  ['#38bdf8', '#2563eb'],
  ['#f97316', '#ec4899'],
  ['#10b981', '#059669'],
  ['#8b5cf6', '#6d28d9'],
  ['#f59e0b', '#d97706'],
  ['#ec4899', '#be185d'],
  ['#06b6d4', '#0e7490'],
];

function getPaletteForUser(name: string, rankNum?: number): [string, string] {
  if (rankNum === 1) return ['#00d2ff', '#3a7bd5']; // Cyan a azul rey vibrante
  if (rankNum === 2) return ['#ff7e5f', '#feb47b']; // Coral anaranjado
  if (rankNum === 3) return ['#f59e0b', '#b45309']; // Ámbar dorado
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % GRADIENT_PALETTES.length;
  return GRADIENT_PALETTES[idx] as [string, string];
}

export default function RankingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { trustScore, refetch: refetchTrustScore } = useTrustScore();
  const { config: communityConfig, showCommunity } = useCommunityLinks();

  const prefetched = getPrefetchedRanking();
  const hasPrefetched = Boolean(prefetched && prefetched.leaderboard.length > 0);

  const [activeTab, setActiveTab] = useState<'leaderboard' | 'missions'>('leaderboard');
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>(prefetched?.leaderboard ?? []);
  const [totalParticipants, setTotalParticipants] = useState<number>(prefetched?.total ?? 0);
  const [loading, setLoading] = useState(!hasPrefetched);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profile, setProfile] = useState<CommunityProfile | null>(prefetched?.profile ?? null);
  const [referralStats, setReferralStats] = useState<ReferralStats | null>(prefetched?.referralStats ?? null);
  const [missionProgress, setMissionProgress] = useState<MissionProgress | null>(null);
  const [isGoogleAuth, setIsGoogleAuth] = useState<boolean>(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Modals & OAuth state
  const [usernameModalVisible, setUsernameModalVisible] = useState(false);
  const [googleAuthUrl, setGoogleAuthUrl] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<{
    visible: boolean;
    title: string;
    points: number;
    totalPoints?: number;
    message: string;
  } | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else if (leaderboard.length === 0) {
      setLoading(true);
    }
    setLoadError(null);

    try {
      const { ensureAppSession } = await import('@/services/sessionReady');
      const sessionUser = await ensureAppSession();
      const { data: sessionRes } = await supabase.auth.getSession();
      const user = sessionRes.session?.user ?? (sessionUser ? { id: sessionUser.id } as any : null);

      const userId = user?.id || null;
      setCurrentUserId(userId);
      const isGoogle = isUserGoogleAuthenticated(user);
      setIsGoogleAuth(isGoogle);

      // 2. Cargar tabla pública, perfil y estadísticas de referidos
      const [resBoard, prof, refRes] = await Promise.all([
        fetchCommunityLeaderboard(25, 0, 'community'),
        autoApplySavedNicknameIfEligible(),
        getMyReferralStats(),
      ]);

      const nextData: Parameters<typeof rememberRankingPrefetch>[0] = {};

      if (resBoard.ok) {
        setLeaderboard(resBoard.leaderboard);
        setTotalParticipants(resBoard.total);
        nextData.leaderboard = resBoard.leaderboard;
        nextData.total = resBoard.total;
      } else {
        console.warn('[RankingScreen] fetchLeaderboard error:', resBoard.error);
        if (leaderboard.length === 0) {
          setLoadError(resBoard.error || 'No se pudo cargar el ranking.');
        }
      }

      if (prof.ok) {
        setProfile(prof);
        nextData.profile = prof;
        if (prof.points_awarded && prof.points_awarded > 0) {
          setCelebration({
            visible: true,
            title: isGoogle ? '¡Cuenta Google Vinculada!' : '¡Misión Cumplida!',
            points: prof.points_awarded,
            totalPoints: prof.new_trust_score,
            message: `¡Sumaste +${prof.points_awarded} puntos de confianza a tu perfil!`,
          });
        }
      } else {
        const directProf = await getMyCommunityProfile();
        if (directProf.ok) {
          setProfile(directProf);
          nextData.profile = directProf;
          if (directProf.points_awarded && directProf.points_awarded > 0) {
            setCelebration({
              visible: true,
              title: isGoogle ? '¡Cuenta Google Vinculada!' : '¡Misión Cumplida!',
              points: directProf.points_awarded,
              totalPoints: directProf.new_trust_score,
              message: `¡Sumaste +${directProf.points_awarded} puntos de confianza a tu perfil!`,
            });
          }
        }
      }

      if (refRes.ok) {
        setReferralStats(refRes.stats);
        nextData.referralStats = refRes.stats;
      }

      const progress = await fetchMyMissionProgress();
      if (progress) setMissionProgress(progress);

      rememberRankingPrefetch(nextData);
    } catch (err: any) {
      console.warn('[RankingScreen] loadData catch error:', err);
      if (leaderboard.length === 0) {
        setLoadError('Error de conexión al cargar los líderes comunitarios.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [leaderboard.length]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(MISSION_AWARDED_EVENT, (award?: { mission_key?: string }) => {
      void fetchMyMissionProgress().then((p) => {
        if (p) setMissionProgress(p);
      });
      if (award?.mission_key?.startsWith('referral_')) {
        void getMyReferralStats().then((res) => {
          if (res.ok) setReferralStats(res.stats);
        });
      }
      refetchTrustScore();
    });
    return () => sub.remove();
  }, [refetchTrustScore]);

  const handleRefresh = () => {
    refetchTrustScore();
    loadData(true);
  };

  const handleGoogleSignIn = async () => {
    try {
      setOAuthReturnRoute('/ranking');
      beginOAuthGate();
      if (Platform.OS === 'web' || isExpoGo()) {
        const prep = await prepareGoogleOAuth();
        if (prep.ok && prep.authUrl) {
          setGoogleAuthUrl(prep.authUrl);
        } else {
          endOAuthGate();
          const msg = !prep.ok
            ? prep.error
            : 'No se pudo generar la URL de autenticación.';
          CustomAlert.alert('Google Sign-In', msg || 'No se pudo generar la URL de autenticación.');
        }
        return;
      }
      const res = await signInOrLinkWithGoogle();
      if (res.ok) {
        refetchTrustScore();
        await loadData(true);
      } else if (res.error && !res.error.toLowerCase().includes('cancelado')) {
        CustomAlert.alert('Google Sign-In', res.error || 'No se pudo iniciar sesión con Google.');
      }
    } catch (err: any) {
      endOAuthGate();
      console.warn('[RankingScreen] handleGoogleSignIn error:', err);
    }
  };

  const handleSaveUsername = async (newUsername: string) => {
    const res = await setCommunityUsername(newUsername);
    if (res.ok) {
      refetchTrustScore();
      await loadData(true);
      if (res.points_awarded && res.points_awarded > 0) {
        setCelebration({
          visible: true,
          title: '¡Apodo Registrado Exitosamente!',
          points: res.points_awarded,
          totalPoints: res.new_trust_score,
          message: `¡Sumaste +${res.points_awarded} puntos de confianza por elegir tu apodo en LuzRD!`,
        });
      }
    }
    return res;
  };

  const handleShareApp = async () => {
    try {
      await Share.share({
        message: SHARE_APP_MESSAGE,
        title: 'LuzRD - Monitoreo Comunitario',
      });
    } catch {
      // cancelado
    }
  };

  const hasCustomUsername = Boolean(
    profile &&
    profile.ok &&
    profile.has_username &&
    profile.username &&
    !isPlaceholderCommunityUsername(profile.username)
  );

  const referralShareLink = referralStats?.referral_code
    ? buildReferralPlayStoreUrl(referralStats.referral_code)
    : 'https://play.google.com/store/apps/details?id=com.nathan.luzrd';

  const joiningCommunityRef = useRef(false);
  const handleJoinCommunity = async () => {
    if (joiningCommunityRef.current) return;
    joiningCommunityRef.current = true;
    try {
      if (!missionProgress?.community_done) {
        const award = await Promise.race([
          claimCommunityJoinMission(),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
        ]);
        if (award) {
          setMissionProgress((p) => (p ? { ...p, community_done: true } : p));
        }
      }
      openExternalUrl(communityConfig.whatsapp.url);
    } finally {
      joiningCommunityRef.current = false;
    }
  };

  const handleShareReferralLink = async () => {
    if (referralStats?.referral_code) {
      try {
        await Share.share({
          message: referralInviteMessage(referralShareLink),
          title: 'LuzRD - Invita a tus vecinos',
        });
      } catch {
        // cancelado
      }
      return;
    }
    await shareReferralInvite();
  };

  const top1 = leaderboard[0];
  const top2 = leaderboard[1];
  const top3 = leaderboard[2];
  const restList = leaderboard.slice(3);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header Bar */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 20) }]}>
        <Pressable
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityLabel="Volver"
        >
          <Ionicons name="chevron-back" size={26} color="#ffffff" />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>🏆 Ranking Comunitario</Text>
          <Text style={styles.headerSubtitle}>
            {totalParticipants > 0 ? `Top 25 de ${totalParticipants} vecinos` : 'Top 25 Vecinos de LuzRD'}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* Segmented Control Tabs */}
      <View style={styles.tabsRowContainer}>
        <View style={styles.tabsRow}>
          <Pressable
            style={[styles.tabButton, activeTab === 'leaderboard' && styles.tabButtonActive]}
            onPress={() => setActiveTab('leaderboard')}
          >
            <Ionicons
              name="trophy"
              size={16}
              color={activeTab === 'leaderboard' ? '#ffffff' : '#94a3b8'}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.tabButtonText, activeTab === 'leaderboard' && styles.tabButtonTextActive]}>
              Líderes Top 25
            </Text>
          </Pressable>

          <Pressable
            style={[styles.tabButton, activeTab === 'missions' && styles.tabButtonActive]}
            onPress={() => setActiveTab('missions')}
          >
            <Ionicons
              name="flash"
              size={16}
              color={activeTab === 'missions' ? '#f59e0b' : '#94a3b8'}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.tabButtonText, activeTab === 'missions' && styles.tabButtonTextActive]}>
              Misiones & Puntos
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.contentContainer, { paddingBottom: Math.max(insets.bottom + 24, 32) }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={LuzRD.primary}
            colors={[LuzRD.primary]}
          />
        }
      >
        {/* -------------------- TAB 1: TABLA DE LÍDERES -------------------- */}
        {activeTab === 'leaderboard' && (
          <>
            {/* Tarjeta de Bienvenida / Motivacional (Solo si no tiene apodo personalizado) */}
            {!hasCustomUsername && (
              <LinearGradient
                colors={['#1e293b', '#0f172a']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.welcomeCard}
              >
                <View style={styles.welcomeCardHeader}>
                  <View style={styles.welcomePillHeader}>
                    <Ionicons name="sparkles" size={12} color="#f59e0b" style={{ marginRight: 5 }} />
                    <Text style={styles.welcomePillHeaderText}>PERFIL DE VECINO</Text>
                  </View>
                  <Text style={styles.welcomeCardTitle}>Destaca en tu Comunidad</Text>
                  <Text style={styles.welcomeCardSubtitle}>
                    Sin apodo sales como Vecino #…. Elige cómo te ven en el podio (+5 pts). No hace falta Google.
                  </Text>
                </View>

                <View style={styles.welcomeCardActions}>
                  <Pressable
                    style={({ pressed }) => [styles.welcomeActionRowPrimary, pressed && styles.pressed]}
                    onPress={() => setUsernameModalVisible(true)}
                  >
                    <View style={styles.welcomeBtnLeft}>
                      <View style={styles.welcomeBtnIconCirclePrimary}>
                        <Ionicons name="at" size={16} color="#ffffff" />
                      </View>
                      <Text style={styles.welcomePrimaryBtnText}>Elegir mi Apodo</Text>
                    </View>
                    <View style={styles.welcomePointsBadgePrimary}>
                      <Text style={styles.welcomePointsBadgePrimaryText}>+5 pts</Text>
                    </View>
                  </Pressable>

                  {!isGoogleAuth && (
                    <Pressable
                      style={({ pressed }) => [styles.welcomeActionRowSecondary, pressed && styles.pressed]}
                      onPress={handleGoogleSignIn}
                    >
                      <View style={styles.welcomeBtnLeft}>
                        <View style={styles.welcomeBtnIconCircleSecondary}>
                          <Ionicons name="logo-google" size={15} color="#38bdf8" />
                        </View>
                        <Text style={styles.welcomeSecondaryBtnText}>Conectar con Google</Text>
                      </View>
                      <View style={styles.welcomePointsBadgeSecondary}>
                        <Text style={styles.welcomePointsBadgeSecondaryText}>+10 pts</Text>
                      </View>
                    </Pressable>
                  )}
                </View>
              </LinearGradient>
            )}

            {(() => {
              const score = missionProgress?.trust_score ?? trustScore;
              const rank = missionProgress?.my_rank ?? null;
              const total = missionProgress?.leaderboard_total ?? totalParticipants;
              const onBoard = missionProgress?.on_leaderboard === true;
              const staff = missionProgress?.community_role && missionProgress.community_role !== 'user';
              if (score == null) return null;
              return (
                <View style={styles.myRankCard}>
                  <View style={styles.myRankLeft}>
                    <Text style={styles.myRankLabel}>Tu reputación</Text>
                    <Text style={styles.myRankScore}>⚡ {score} pts</Text>
                    <Text style={styles.myRankHint}>
                      {staff
                        ? 'Cuenta staff: tus puntos se pagan igual; el Top 25 es de vecinos.'
                        : onBoard && rank
                          ? rank <= 25
                            ? `Vas #${rank} de ${total} vecinos`
                            : `Vas #${rank} de ${total}. El podio muestra el Top 25.`
                          : total > 0
                            ? `Hay ${total} vecinos en el ranking. Completa misiones para subir.`
                            : 'Completa misiones para aparecer en el ranking.'}
                    </Text>
                  </View>
                  <View style={styles.myRankBadge}>
                    <Text style={styles.myRankBadgeText}>
                      {onBoard && rank ? `#${rank}` : '—'}
                    </Text>
                  </View>
                </View>
              );
            })()}

            {/* Loading Spinner */}
            {loading && leaderboard.length === 0 && (
              <View style={styles.loadingWrap}>
                <ActivityIndicator size="large" color={LuzRD.primary} />
                <Text style={styles.loadingText}>Cargando líderes comunitarios...</Text>
              </View>
            )}

            {/* Error Fallback */}
            {loadError && leaderboard.length === 0 && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={36} color="#f43f5e" />
                <Text style={styles.errorTitle}>No pudimos cargar el ranking</Text>
                <Text style={styles.errorSubtitle}>{loadError}</Text>
                <Pressable
                  style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
                  onPress={() => loadData(true)}
                >
                  <Ionicons name="refresh" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.retryBtnText}>Reintentar</Text>
                </Pressable>
              </View>
            )}

            {!loading && !loadError && leaderboard.length === 0 && (
              <View style={styles.emptyBoard}>
                <Ionicons name="people-outline" size={36} color="#64748b" />
                <Text style={styles.emptyBoardTitle}>Aún no hay líderes</Text>
                <Text style={styles.emptyBoardText}>
                  Completa una misión y serás de los primeros en el ranking.
                </Text>
              </View>
            )}

            {/* Podium for Top 3 */}
            {leaderboard.length > 0 && (
              <>
                <View style={styles.podiumHeader}>
                  <Text style={styles.podiumHeaderLabel}>PODIO DE HONOR</Text>
                  <Text style={styles.podiumHeaderTitle}>Los 3 Máximos Líderes</Text>
                </View>

                <View style={styles.podiumContainer}>
                  {/* #2 Left (Silver) */}
                  <View style={[styles.podiumSpot, styles.podiumSpot2]}>
                    {top2 ? (
                      <>
                        <View style={styles.podiumPill2}>
                          <Text style={styles.podiumPillText2}>2do Lugar 🥈</Text>
                        </View>
                        <LinearGradient
                          colors={getPaletteForUser(top2.display_name, 2)}
                          style={[styles.avatarCircle, { borderColor: '#94a3b8' }]}
                        >
                          {top2.avatar_url ? (
                            <Image source={{ uri: top2.avatar_url }} style={styles.avatarImage} />
                          ) : (
                            <Text style={styles.avatarInitial}>{getAvatarInitial(top2.display_name)}</Text>
                          )}
                          <View style={[styles.avatarBadgeBox, { backgroundColor: '#64748b' }]}>
                            <Text style={styles.avatarBadgeText}>#2</Text>
                          </View>
                        </LinearGradient>
                        <Text style={styles.podiumName} numberOfLines={1}>
                          {top2.display_name}
                        </Text>
                        <Text style={styles.podiumSector} numberOfLines={1}>
                          📍 {top2.sector_name || 'Comunidad RD'}
                        </Text>
                        <View style={[styles.scoreBadge, { backgroundColor: '#1e293b', borderColor: '#475569', borderWidth: 1 }]}>
                          <Text style={[styles.scoreBadgeText, { color: '#f59e0b' }]}>⚡ {top2.trust_score} pts</Text>
                        </View>
                        <View style={styles.podiumBar2}>
                          <Text style={styles.podiumNumberBig}>2</Text>
                        </View>
                      </>
                    ) : (
                      <View style={styles.podiumEmpty} />
                    )}
                  </View>

                  {/* #1 Center (Gold / Trophy) */}
                  <View style={[styles.podiumSpot, styles.podiumSpot1]}>
                    {top1 ? (
                      <>
                        <View style={styles.podiumPill1}>
                          <Text style={styles.podiumPillText1}>👑 Líder Absoluto</Text>
                        </View>
                        <LinearGradient
                          colors={getPaletteForUser(top1.display_name, 1)}
                          style={[styles.avatarCircle, styles.avatarCircle1, { borderColor: '#f59e0b' }]}
                        >
                          {top1.avatar_url ? (
                            <Image source={{ uri: top1.avatar_url }} style={styles.avatarImage} />
                          ) : (
                            <Text style={[styles.avatarInitial, styles.avatarInitial1]}>{getAvatarInitial(top1.display_name)}</Text>
                          )}
                          <View style={[styles.avatarBadgeBox, { backgroundColor: '#d97706' }]}>
                            <Text style={styles.avatarBadgeText}>#1</Text>
                          </View>
                        </LinearGradient>
                        <Text style={[styles.podiumName, styles.podiumName1]} numberOfLines={1}>
                          {top1.display_name}
                        </Text>
                        <Text style={[styles.podiumSector, { color: '#fbbf24' }]} numberOfLines={1}>
                          📍 {top1.sector_name || 'Comunidad RD'}
                        </Text>
                        <View style={[styles.scoreBadge, { backgroundColor: '#1e293b', borderColor: '#d97706', borderWidth: 1 }]}>
                          <Text style={[styles.scoreBadgeText, { color: '#f59e0b', fontWeight: '900' }]}>⚡ {top1.trust_score} pts</Text>
                        </View>
                        <View style={styles.podiumBar1}>
                          <Text style={styles.podiumNumberBig}>1</Text>
                        </View>
                      </>
                    ) : (
                      <View style={styles.podiumEmpty} />
                    )}
                  </View>

                  {/* #3 Right (Bronze) */}
                  <View style={[styles.podiumSpot, styles.podiumSpot3]}>
                    {top3 ? (
                      <>
                        <View style={styles.podiumPill3}>
                          <Text style={styles.podiumPillText3}>3er Lugar 🥉</Text>
                        </View>
                        <LinearGradient
                          colors={getPaletteForUser(top3.display_name, 3)}
                          style={[styles.avatarCircle, { borderColor: '#d97706' }]}
                        >
                          {top3.avatar_url ? (
                            <Image source={{ uri: top3.avatar_url }} style={styles.avatarImage} />
                          ) : (
                            <Text style={styles.avatarInitial}>{getAvatarInitial(top3.display_name)}</Text>
                          )}
                          <View style={[styles.avatarBadgeBox, { backgroundColor: '#b45309' }]}>
                            <Text style={styles.avatarBadgeText}>#3</Text>
                          </View>
                        </LinearGradient>
                        <Text style={styles.podiumName} numberOfLines={1}>
                          {top3.display_name}
                        </Text>
                        <Text style={styles.podiumSector} numberOfLines={1}>
                          📍 {top3.sector_name || 'Comunidad RD'}
                        </Text>
                        <View style={[styles.scoreBadge, { backgroundColor: '#1e293b', borderColor: '#78350f', borderWidth: 1 }]}>
                          <Text style={[styles.scoreBadgeText, { color: '#f59e0b' }]}>⚡ {top3.trust_score} pts</Text>
                        </View>
                        <View style={styles.podiumBar3}>
                          <Text style={styles.podiumNumberBig}>3</Text>
                        </View>
                      </>
                    ) : (
                      <View style={styles.podiumEmpty} />
                    )}
                  </View>
                </View>

                {/* Header for list #4 - #25 */}
                <View style={styles.listHeaderRow}>
                  <View style={styles.listHeaderLeft}>
                    <Text style={styles.listHeaderTitle}>Tabla General</Text>
                    <View style={styles.listHeaderPill}>
                      <Text style={styles.listHeaderPillText}>#4 al #25</Text>
                    </View>
                  </View>
                  <Text style={styles.listHeaderSubtitle}>
                    {restList.length} Vecinos
                  </Text>
                </View>

                {/* List items #4 to #25 */}
                <View style={styles.listContainer}>
                  {restList.map((item) => {
                    const isMe = item.user_id === currentUserId;
                    const rankObj = getTrustRank(item.trust_score);
                    const palette = getPaletteForUser(item.display_name, item.rank_num);

                    return (
                      <View
                        key={item.user_id}
                        style={[
                          styles.listItem,
                          isMe && styles.listItemMe,
                        ]}
                      >
                        <View style={styles.rankNumBox}>
                          <Text style={[styles.rankNumText, isMe && { color: LuzRD.primary }]}>
                            #{item.rank_num}
                          </Text>
                        </View>

                        <LinearGradient
                          colors={palette}
                          style={styles.listAvatarCircle}
                        >
                          {item.avatar_url ? (
                            <Image source={{ uri: item.avatar_url }} style={styles.listAvatarImage} />
                          ) : (
                            <Text style={styles.listAvatarInitial}>{getAvatarInitial(item.display_name)}</Text>
                          )}
                        </LinearGradient>

                        <View style={styles.listMainInfo}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={[styles.listDisplayName, isMe && styles.listDisplayNameMe]}>
                              {item.display_name}
                            </Text>
                            {isMe && (
                              <View style={styles.meTag}>
                                <Text style={styles.meTagText}>TÚ</Text>
                              </View>
                            )}
                          </View>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <Text style={styles.listSectorTag} numberOfLines={1}>
                              📍 {item.sector_name || 'Comunidad RD'}
                            </Text>
                            <Text style={[styles.listRankTag, { color: rankObj.color }]}>
                              • Nivel {rankObj.name}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.listScoreBox}>
                          <Text style={[styles.listScoreValue, isMe && { color: LuzRD.primary }]}>
                            {item.trust_score}
                          </Text>
                          <Text style={styles.listScoreLabel}>pts</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </>
        )}

        {/* -------------------- TAB 2: MISIONES Y PUNTOS -------------------- */}
        {activeTab === 'missions' && (
          <View style={styles.missionsContainer}>
            <View style={styles.missionsHeaderCard}>
              <View style={styles.missionsHeaderTop}>
                <Ionicons name="medal" size={26} color="#f59e0b" />
                <Text style={styles.missionsHeaderTitle}>Misiones de Confianza</Text>
              </View>
                  <Text style={styles.missionsHeaderDesc}>
                Cada misión suma los puntos que ves. El premio aparece al instante y tu puntuación se actualiza en este ranking.
              </Text>
            </View>

            {/* Grupo VIP: Embajadores y Referidos */}
            <Text style={styles.missionGroupLabel}>🤝 PROGRAMA DE EMBAJADORES Y REFERIDOS</Text>

            {/* Tarjeta de Enlace Único y Estadísticas en Vivo */}
            <View style={styles.referralHeroCard}>
              <View style={styles.referralHeroTop}>
                <View style={styles.referralHeroIcon}>
                  <Ionicons name="link" size={20} color="#38bdf8" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.referralHeroTitle}>Tu enlace de Google Play</Text>
                  <Text style={styles.referralHeroLink} numberOfLines={1}>
                    {referralShareLink}
                  </Text>
                </View>
              </View>

              {/* Estadísticas de Invitaciones */}
              <View style={styles.referralStatsGrid}>
                <View style={styles.referralStatItem}>
                  <Text style={styles.referralStatNum}>{referralStats?.total_registered ?? 0}</Text>
                  <Text style={styles.referralStatLabel}>Registrados</Text>
                </View>
                <View style={styles.referralStatDivider} />
                <View style={styles.referralStatItem}>
                  <Text style={[styles.referralStatNum, { color: '#10b981' }]}>
                    {referralStats?.total_verified ?? 0}
                  </Text>
                  <Text style={styles.referralStatLabel}>Activos (1er reporte)</Text>
                </View>
                <View style={styles.referralStatDivider} />
                <View style={styles.referralStatItem}>
                  <Text style={[styles.referralStatNum, { color: '#f59e0b' }]}>
                    +{referralStats?.points_earned ?? 0}
                  </Text>
                  <Text style={styles.referralStatLabel}>Pts Ganados</Text>
                </View>
              </View>

              <Pressable
                style={({ pressed }) => [styles.referralShareBtn, pressed && styles.pressed]}
                onPress={handleShareReferralLink}
              >
                <Ionicons name="share-social" size={16} color="#0f172a" style={{ marginRight: 6 }} />
                <Text style={styles.referralShareBtnText}>Compartir mi enlace de vecino</Text>
              </Pressable>
            </View>

            {/* Misión: Embajador de Sector */}
            <View style={styles.missionCard}>
              <View style={styles.missionCardTop}>
                <View style={[styles.missionIconBadge, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
                  <Ionicons name="people-circle" size={22} color="#38bdf8" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.missionTitleRow}>
                    <Text style={styles.missionTitle}>Embajador de Sector</Text>
                    <View style={[styles.missionRewardPill, { backgroundColor: 'rgba(56, 189, 248, 0.18)', borderColor: 'rgba(56, 189, 248, 0.35)' }]}>
                      <Text style={[styles.missionRewardPillText, { color: '#38bdf8' }]}>+15 pts c/u</Text>
                    </View>
                  </View>
                  <Text style={styles.missionDesc}>
                    Comparte tu enlace de Google Play. Cuando tu vecino instale LuzRD con ese enlace y confirme su primer «Se fue» o «Volvió» con GPS, sumas +15.
                  </Text>
                </View>
              </View>
              <View style={styles.missionFooter}>
                {(referralStats?.total_verified ?? 0) > 0 && (
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#10b981" style={{ marginRight: 4 }} />
                    <Text style={styles.completedBadgeText}>
                      {referralStats?.total_verified} activo(s) (+{(referralStats?.total_verified ?? 0) * 15} pts)
                    </Text>
                  </View>
                )}
                <Pressable
                  style={({ pressed }) => [styles.missionActionBtn, { backgroundColor: '#0284c7', marginLeft: 8 }, pressed && styles.pressed]}
                  onPress={handleShareReferralLink}
                >
                  <Ionicons name="paper-plane" size={14} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.missionActionBtnText}>Invitar Vecino</Text>
                </Pressable>
              </View>
            </View>

            {/* Misión: Líder de Circuito (5 vecinos) */}
            <View style={[styles.missionCard, (referralStats?.bonus_5_unlocked || (referralStats?.total_verified ?? 0) >= 5) && { borderColor: 'rgba(245, 158, 11, 0.6)' }]}>
              <View style={styles.missionCardTop}>
                <View style={[styles.missionIconBadge, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                  <Ionicons name="trophy" size={22} color="#f59e0b" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.missionTitleRow}>
                    <Text style={styles.missionTitle}>Líder de Circuito (5 vecinos)</Text>
                    <View style={styles.missionRewardPill}>
                      <Text style={styles.missionRewardPillText}>+50 pts bonus</Text>
                    </View>
                  </View>
                  <Text style={styles.missionDesc}>
                    Alcanza 5 vecinos activos traídos por ti que hayan reportado su estado de luz.
                  </Text>

                  {/* Barra de Progreso */}
                  <View style={styles.progressBarContainer}>
                    <View style={styles.progressBarBg}>
                      <View
                        style={[
                          styles.progressBarFill,
                          { width: `${Math.min(100, (((referralStats?.total_verified ?? 0) / 5) * 100))}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.progressBarText}>
                      {Math.min(5, referralStats?.total_verified ?? 0)} / 5 vecinos activos
                    </Text>
                  </View>
                </View>
              </View>
              <View style={styles.missionFooter}>
                {referralStats?.bonus_5_unlocked || (referralStats?.total_verified ?? 0) >= 5 ? (
                  <View style={[styles.completedBadge, { backgroundColor: 'rgba(245, 158, 11, 0.2)' }]}>
                    <Ionicons name="star" size={16} color="#f59e0b" style={{ marginRight: 4 }} />
                    <Text style={[styles.completedBadgeText, { color: '#f59e0b', fontWeight: '900' }]}>
                      ¡Bonus Desbloqueado! (+50 pts)
                    </Text>
                  </View>
                ) : (
                  <Pressable
                    style={({ pressed }) => [styles.missionActionBtn, { backgroundColor: '#f59e0b' }, pressed && styles.pressed]}
                    onPress={handleShareReferralLink}
                  >
                    <Ionicons name="people" size={14} color="#0f172a" style={{ marginRight: 6 }} />
                    <Text style={[styles.missionActionBtnText, { color: '#0f172a', fontWeight: '900' }]}>
                      Faltan {Math.max(0, 5 - (referralStats?.total_verified ?? 0))} para el Bonus
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Grupo 1: Identidad y Cuenta */}
            <Text style={styles.missionGroupLabel}>🚀 IDENTIDAD Y SEGURIDAD</Text>

            {/* Misión: Vincular Google */}
            <View style={styles.missionCard}>
              <View style={styles.missionCardTop}>
                <View style={[styles.missionIconBadge, { backgroundColor: 'rgba(59, 130, 246, 0.15)' }]}>
                  <Ionicons name="logo-google" size={20} color="#38bdf8" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.missionTitleRow}>
                    <Text style={styles.missionTitle}>Vincular cuenta con Google</Text>
                    <View style={styles.missionRewardPill}>
                      <Text style={styles.missionRewardPillText}>+10 pts</Text>
                    </View>
                  </View>
                  <Text style={styles.missionDesc}>
                    Respalda tus puntos en la nube y desbloquea el chat comunitario de tu sector.
                  </Text>
                </View>
              </View>
              <View style={styles.missionFooter}>
                {isGoogleAuth || missionProgress?.google_done ? (
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#10b981" style={{ marginRight: 4 }} />
                    <Text style={styles.completedBadgeText}>Completada (+10 pts)</Text>
                  </View>
                ) : (
                  <Pressable
                    style={({ pressed }) => [styles.missionActionBtn, { backgroundColor: '#2563eb' }, pressed && styles.pressed]}
                    onPress={handleGoogleSignIn}
                  >
                    <Ionicons name="logo-google" size={14} color="#ffffff" style={{ marginRight: 6 }} />
                    <Text style={styles.missionActionBtnText}>Conectar Google</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Misión: Elegir Apodo */}
            <View style={styles.missionCard}>
              <View style={styles.missionCardTop}>
                <View style={[styles.missionIconBadge, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                  <Ionicons name="at" size={20} color="#f59e0b" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.missionTitleRow}>
                    <Text style={styles.missionTitle}>Elegir Apodo Comunitario</Text>
                    <View style={styles.missionRewardPill}>
                      <Text style={styles.missionRewardPillText}>+5 pts</Text>
                    </View>
                  </View>
                  <Text style={styles.missionDesc}>
                    Sin apodo sales como Vecino #…. Elige el tuyo (+5 pts) para el podio y el chat. No hace falta Google.
                  </Text>
                </View>
              </View>
              <View style={styles.missionFooter}>
                {hasCustomUsername ? (
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#10b981" style={{ marginRight: 4 }} />
                    <Text style={styles.completedBadgeText}>
                      Completada (@{profile?.ok ? profile.username : ''})
                    </Text>
                  </View>
                ) : (
                  <Pressable
                    style={({ pressed }) => [styles.missionActionBtn, { backgroundColor: LuzRD.primary }, pressed && styles.pressed]}
                    onPress={() => setUsernameModalVisible(true)}
                  >
                    <Ionicons name="pencil" size={14} color="#ffffff" style={{ marginRight: 6 }} />
                    <Text style={styles.missionActionBtnText}>Elegir Apodo</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Grupo 2: Aportes en el Mapa */}
            <Text style={styles.missionGroupLabel}>⚡ MONITOREO Y ALERTAS EN VIVO</Text>

            {/* Misión: Confirmar Apagón */}
            <View style={styles.missionCard}>
              <View style={styles.missionCardTop}>
                <View style={[styles.missionIconBadge, { backgroundColor: 'rgba(225, 29, 72, 0.15)' }]}>
                  <Ionicons name="flash-off" size={20} color={LuzRD.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.missionTitleRow}>
                    <Text style={styles.missionTitle}>Confirmar un Apagón</Text>
                    <View style={styles.missionRewardPill}>
                      <Text style={styles.missionRewardPillText}>+10 pts</Text>
                    </View>
                  </View>
                  <Text style={styles.missionDesc}>
                    En el mapa, con GPS, pulsa «Se fue» cuando te quedes sin luz. +10 la primera vez del día: da igual si tú pintas el hexágono o si confirmas uno que ya está. El resto del vaivén entra al mapa, sin más puntos.
                  </Text>
                </View>
              </View>
              {missionProgress?.outage_done_12h ? (
                <View style={styles.missionFooter}>
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#10b981" style={{ marginRight: 4 }} />
                    <Text style={styles.completedBadgeText}>Ya sumaste +10 hoy. Si se va otra vez, el mapa lo registra.</Text>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Misión: Confirmar Regreso */}
            <View style={styles.missionCard}>
              <View style={styles.missionCardTop}>
                <View style={[styles.missionIconBadge, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                  <Ionicons name="checkmark-done" size={20} color="#10b981" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.missionTitleRow}>
                    <Text style={styles.missionTitle}>Confirmar Regreso de Luz</Text>
                    <View style={styles.missionRewardPill}>
                      <Text style={styles.missionRewardPillText}>+5 pts</Text>
                    </View>
                  </View>
                  <Text style={styles.missionDesc}>
                    En el mapa, con GPS, pulsa «Volvió» cuando regrese. +5 la primera vez del día si en tu zona ya había apagón. No hace falta que tú solo dejes el mapa en verde: la colmena decide. El resto del día es aviso, sin más puntos.
                  </Text>
                </View>
              </View>
              {missionProgress?.restore_done_12h ? (
                <View style={styles.missionFooter}>
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#10b981" style={{ marginRight: 4 }} />
                    <Text style={styles.completedBadgeText}>Ya sumaste +5 hoy. Sigue avisando si vuelve; es gracias, no más puntos.</Text>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Misión: Comunidad y Chat */}
            <View style={styles.missionCard}>
              <View style={styles.missionCardTop}>
                <View style={[styles.missionIconBadge, { backgroundColor: 'rgba(139, 92, 246, 0.15)' }]}>
                  <Ionicons name="chatbubbles" size={20} color="#a78bfa" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.missionTitleRow}>
                    <Text style={styles.missionTitle}>Voz de tu Sector</Text>
                    <View style={styles.missionRewardPill}>
                      <Text style={styles.missionRewardPillText}>+3 pts</Text>
                    </View>
                  </View>
                  <Text style={styles.missionDesc}>
                    +3 pts por tu primera publicación o respuesta del día en el chat de tu sector.
                  </Text>
                </View>
              </View>
              <View style={styles.missionFooter}>
                {missionProgress?.chat_done_today ? (
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#10b981" style={{ marginRight: 4 }} />
                    <Text style={styles.completedBadgeText}>Completada hoy (+3 pts)</Text>
                  </View>
                ) : null}
                <Pressable
                  style={({ pressed }) => [styles.missionActionBtn, styles.missionActionSecondary, pressed && styles.pressed]}
                  onPress={() => router.push('/(tabs)/community')}
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={14} color="#a78bfa" style={{ marginRight: 6 }} />
                  <Text style={[styles.missionActionBtnText, { color: '#a78bfa' }]}>Ir al Chat</Text>
                </Pressable>
              </View>
            </View>

            {showCommunity && (
              <View style={styles.missionCard}>
                <View style={styles.missionCardTop}>
                  <View style={[styles.missionIconBadge, { backgroundColor: 'rgba(37, 211, 102, 0.15)' }]}>
                    <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.missionTitleRow}>
                      <Text style={styles.missionTitle}>Comunidad LuzRD</Text>
                      <View style={styles.missionRewardPill}>
                        <Text style={styles.missionRewardPillText}>+{COMMUNITY_JOIN_POINTS} pts</Text>
                      </View>
                    </View>
                    <Text style={styles.missionDesc}>
                      +{COMMUNITY_JOIN_POINTS} pts una sola vez al unirte al grupo de WhatsApp de LuzRD.
                    </Text>
                  </View>
                </View>
                <View style={styles.missionFooter}>
                  {missionProgress?.community_done ? (
                    <View style={styles.completedBadge}>
                      <Ionicons name="checkmark-circle" size={16} color="#10b981" style={{ marginRight: 4 }} />
                      <Text style={styles.completedBadgeText}>Completada (+{COMMUNITY_JOIN_POINTS} pts)</Text>
                    </View>
                  ) : null}
                  <Pressable
                    style={({ pressed }) => [styles.missionActionBtn, styles.missionActionSecondary, pressed && styles.pressed]}
                    onPress={handleJoinCommunity}
                  >
                    <Ionicons name="logo-whatsapp" size={14} color="#25D366" style={{ marginRight: 6 }} />
                    <Text style={[styles.missionActionBtnText, { color: '#25D366' }]}>
                      {missionProgress?.community_done ? 'Abrir grupo' : 'Unirme'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            <Text style={styles.missionGroupLabel}>LÍMITES DE AVISOS</Text>

            <View style={[styles.missionCard, { borderColor: 'rgba(244, 63, 94, 0.4)' }]}>
              <View style={styles.missionCardTop}>
                <View style={[styles.missionIconBadge, { backgroundColor: 'rgba(244, 63, 94, 0.15)' }]}>
                  <Ionicons name="warning" size={20} color="#f43f5e" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.missionTitleRow}>
                    <Text style={[styles.missionTitle, { color: '#fda4af' }]}>Tope de avisos a distancia</Text>
                    <View style={[styles.missionRewardPill, { backgroundColor: 'rgba(244, 63, 94, 0.2)' }]}>
                      <Text style={[styles.missionRewardPillText, { color: '#f43f5e' }]}>Pausa</Text>
                    </View>
                  </View>
                  <Text style={styles.missionDesc}>
                    Avisar casa, mamá o el trabajo no te quita puntos. Si mandas demasiados remotos seguidos, se pausan un rato. El vaivén en el lugar nunca se penaliza.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Username Edit Modal */}
      <UsernameModal
        visible={usernameModalVisible}
        currentUsername={
          hasCustomUsername && profile?.ok ? profile.username ?? undefined : undefined
        }
        canChange={profile?.ok ? profile.can_change_username : undefined}
        nextChangeAt={profile?.ok ? profile.next_change_at : undefined}
        onClose={() => setUsernameModalVisible(false)}
        onSave={handleSaveUsername}
      />

      {/* Point Celebration Modal */}
      {celebration ? (
        <PointCelebrationModal
          visible={celebration.visible}
          title={celebration.title}
          points={celebration.points}
          totalPoints={celebration.totalPoints}
          message={celebration.message}
          onClose={() => setCelebration(null)}
        />
      ) : null}

      {/* Google Auth WebView for Web/ExpoGo */}
      {googleAuthUrl ? (
        <GoogleAuthWebView
          authUrl={googleAuthUrl}
          onClose={() => {
            setGoogleAuthUrl(null);
            endOAuthGate();
          }}
          onCaptured={async (url) => {
            setGoogleAuthUrl(null);
            const res = await completeOAuthFromUrl(url);
            if (res.ok) {
              refetchTrustScore();
              await loadData(true);
            }
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: LuzRD.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: LuzRD.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
  },
  headerSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  tabsRowContainer: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 4,
    gap: 6,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'transparent',
  },
  tabButtonActive: {
    backgroundColor: '#334155',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  tabButtonText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '700',
  },
  tabButtonTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 120,
  },

  loadingWrap: {
    paddingVertical: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
  },

  errorBox: {
    backgroundColor: '#1e293b',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    gap: 8,
    marginVertical: 20,
  },
  errorTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LuzRD.primary,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Podium Styles */
  podiumHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  podiumHeaderLabel: {
    color: '#f59e0b',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  podiumHeaderTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  podiumContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginBottom: 26,
    paddingHorizontal: 2,
    gap: 8,
  },
  podiumSpot: {
    flex: 1,
    alignItems: 'center',
  },
  podiumSpot1: {
    zIndex: 2,
  },
  podiumSpot2: {
    zIndex: 1,
  },
  podiumSpot3: {
    zIndex: 1,
  },
  podiumEmpty: {
    height: 120,
  },
  podiumPill1: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: '#f59e0b',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginBottom: 6,
  },
  podiumPillText1: {
    color: '#fbbf24',
    fontSize: 10,
    fontWeight: '900',
  },
  podiumPill2: {
    backgroundColor: 'rgba(148, 163, 184, 0.2)',
    borderColor: '#94a3b8',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginBottom: 6,
  },
  podiumPillText2: {
    color: '#e2e8f0',
    fontSize: 10,
    fontWeight: '900',
  },
  podiumPill3: {
    backgroundColor: 'rgba(180, 83, 9, 0.25)',
    borderColor: '#d97706',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginBottom: 6,
  },
  podiumPillText3: {
    color: '#f59e0b',
    fontSize: 10,
    fontWeight: '900',
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    marginBottom: 6,
    overflow: 'visible',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 34,
  },
  avatarCircle1: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3,
  },
  avatarInitial: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
  },
  avatarInitial1: {
    fontSize: 28,
  },
  avatarBadgeBox: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#0f172a',
  },
  avatarBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
  },
  podiumName: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 2,
    width: '100%',
  },
  podiumName1: {
    fontSize: 13,
    fontWeight: '900',
  },
  podiumRankTag: {
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 2,
    textAlign: 'center',
  },
  podiumSector: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 4,
    width: '100%',
  },
  scoreBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginBottom: 6,
  },
  scoreBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  podiumBar1: {
    width: '100%',
    height: 92,
    backgroundColor: '#d97706',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  podiumBar2: {
    width: '100%',
    height: 68,
    backgroundColor: '#475569',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  podiumBar3: {
    width: '100%',
    height: 52,
    backgroundColor: '#78350f',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  podiumNumberBig: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 24,
    fontWeight: '900',
  },

  /* List Styles */
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  listHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  listHeaderTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
  listHeaderPill: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  listHeaderPillText: {
    color: '#38bdf8',
    fontSize: 10,
    fontWeight: '900',
  },
  listHeaderSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  listContainer: {
    gap: 8,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  listItemMe: {
    borderColor: LuzRD.primary,
    backgroundColor: 'rgba(225, 29, 72, 0.12)',
    borderWidth: 1.5,
  },
  rankNumBox: {
    width: 34,
    alignItems: 'center',
  },
  rankNumText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '900',
  },
  listAvatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    overflow: 'hidden',
  },
  listAvatarImage: {
    width: '100%',
    height: '100%',
  },
  listAvatarInitial: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
  listMainInfo: {
    flex: 1,
  },
  listDisplayName: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  listDisplayNameMe: {
    color: '#ffffff',
    fontWeight: '900',
  },
  meTag: {
    backgroundColor: LuzRD.primary,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  meTagText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  listRankTag: {
    fontSize: 11,
    fontWeight: '700',
  },
  listSectorTag: {
    fontSize: 11,
    color: '#94a3b8',
    maxWidth: 130,
  },
  listScoreBox: {
    alignItems: 'flex-end',
    paddingLeft: 8,
  },
  listScoreValue: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  listScoreLabel: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '700',
  },

  /* Missions Tab Styles */
  missionsContainer: {
    gap: 12,
  },
  missionsHeaderCard: {
    backgroundColor: '#1e293b',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    gap: 6,
    marginBottom: 6,
  },
  missionsHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  missionsHeaderTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  missionsHeaderDesc: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 18,
  },
  missionGroupLabel: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 8,
    marginBottom: 2,
    paddingHorizontal: 4,
  },
  missionCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: LuzRD.border,
    gap: 10,
  },
  missionCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  missionIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  missionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  missionTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
  },
  missionRewardPill: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  missionRewardPillText: {
    color: '#f59e0b',
    fontSize: 11,
    fontWeight: '900',
  },
  missionDesc: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 17,
  },
  missionFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    paddingTop: 10,
  },
  missionActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  missionActionSecondary: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  missionActionBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  completedBadgeText: {
    color: '#10b981',
    fontSize: 12,
    fontWeight: '700',
  },

  /* Referral Hero Card & Stats */
  referralHeroCard: {
    backgroundColor: '#1e293b',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    gap: 14,
    marginBottom: 4,
  },
  referralHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  referralHeroIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  referralHeroTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  referralHeroLink: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  referralStatsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  referralStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  referralStatNum: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  referralStatLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'center',
  },
  referralStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  referralShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#38bdf8',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  referralShareBtnText: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '900',
  },

  /* Progress Bar */
  progressBarContainer: {
    marginTop: 8,
    gap: 4,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#0f172a',
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#f59e0b',
    borderRadius: 4,
  },
  progressBarText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
  },

  /* Welcome / Motivational Card */
  myRankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
    marginBottom: 16,
    gap: 12,
  },
  myRankLeft: {
    flex: 1,
    gap: 2,
  },
  myRankLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  myRankScore: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '900',
  },
  myRankHint: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    marginTop: 2,
  },
  myRankBadge: {
    minWidth: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  myRankBadgeText: {
    color: '#fbbf24',
    fontSize: 16,
    fontWeight: '900',
  },
  emptyBoard: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyBoardTitle: {
    color: '#e2e8f0',
    fontSize: 16,
    fontWeight: '800',
  },
  emptyBoardText: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  welcomeCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    gap: 14,
    marginBottom: 20,
  },
  welcomeCardHeader: {
    gap: 4,
  },
  welcomePillHeader: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    marginBottom: 6,
  },
  welcomePillHeaderText: {
    color: '#fbbf24',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  welcomeCardTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  welcomeCardSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 18,
  },
  welcomeCardActions: {
    gap: 10,
    paddingTop: 4,
  },
  welcomeActionRowPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LuzRD.primary,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  welcomeBtnLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  welcomeBtnIconCirclePrimary: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  welcomePrimaryBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  welcomePointsBadgePrimary: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  welcomePointsBadgePrimaryText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '900',
  },
  welcomeActionRowSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  welcomeBtnIconCircleSecondary: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  welcomeSecondaryBtnText: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '800',
  },
  welcomePointsBadgeSecondary: {
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  welcomePointsBadgeSecondaryText: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.8,
  },
});
