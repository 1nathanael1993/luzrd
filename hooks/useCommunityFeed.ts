import { useCallback, useEffect, useRef, useState } from 'react';
import { setOAuthReturnRoute } from '@/services/oauthGate';
import { supabase } from '@/lib/supabase';
import {
  type SectorPost,
  type SectorVoiceConfig,
  type CommunityProfile,
  type ModeratedCommunityUser,
  fetchSectorVoiceConfig,
  listSectorPosts,
  listNationalPosts,
  publishSectorPost,
  editSectorPost,
  deleteSectorPost,
  moderateBanUser,
  moderateUnbanUser,
  moderateSetUserRole,
  listModeratedCommunityUsers,
  getMyCommunityProfile,
  ensureCommunitySession,
  autoApplySavedNicknameIfEligible,
  setCommunityUsername,
  getMutedAuthors,
  getHiddenPostIds,
  muteAuthor,
  unmuteAuthor,
  syncCommunityMutes,
  hidePost,
  reportPost,
  resolveSectorFromPoint,
} from '@/services/community';
import {
  signInOrLinkWithGoogle,
  signOutCommunity,
  isUserGoogleAuthenticated,
} from '@/services/googleAuth';
import { isOAuthGated } from '@/services/oauthGate';
import { REGIONS, getSectorBySlug, getProvinceBySlug } from '@/lib/regionsData';
import {
  getPrefetchedCommunity,
  prefetchCommunity,
  rememberCommunityPrefetch,
} from '@/lib/tabPrefetch';

export type FeedTab = 'sector' | 'national';

interface UseCommunityFeedProps {
  gpsLat?: number | null;
  gpsLng?: number | null;
  publishLat?: number | null;
  publishLng?: number | null;
  selectedZoneProvince?: string | null;
  selectedZoneSector?: string | null;
  selectedZoneName?: string | null;
}

export function useCommunityFeed({
  gpsLat,
  gpsLng,
  publishLat,
  publishLng,
  selectedZoneProvince,
  selectedZoneSector,
  selectedZoneName,
}: UseCommunityFeedProps = {}) {
  const prefetched = getPrefetchedCommunity();
  const [tab, setTab] = useState<FeedTab>('sector');
  const [config, setConfig] = useState<SectorVoiceConfig | null>(
    () => prefetched?.config ?? null,
  );
  const [sectorPosts, setSectorPosts] = useState<SectorPost[]>(
    () => prefetched?.sectorPosts ?? [],
  );
  const [nationalPosts, setNationalPosts] = useState<SectorPost[]>(
    () => prefetched?.nationalPosts ?? [],
  );
  const [loading, setLoading] = useState<boolean>(() => !prefetched);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const sectorPostsRef = useRef<SectorPost[]>(prefetched?.sectorPosts ?? []);
  const nationalPostsRef = useRef<SectorPost[]>(prefetched?.nationalPosts ?? []);
  sectorPostsRef.current = sectorPosts;
  nationalPostsRef.current = nationalPosts;

  const [profile, setProfile] = useState<CommunityProfile | null>(null);
  const [isGoogleAuth, setIsGoogleAuth] = useState<boolean>(false);
  const [profileLoading, setProfileLoading] = useState<boolean>(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const isGoogleAuthRef = useRef(isGoogleAuth);
  const profileRef = useRef(profile);
  isGoogleAuthRef.current = isGoogleAuth;
  profileRef.current = profile;

  const [mutedAuthors, setMutedAuthors] = useState<string[]>([]);
  const [moderatedUsers, setModeratedUsers] = useState<ModeratedCommunityUser[]>([]);
  const [moderatedLoading, setModeratedLoading] = useState(false);
  const [hiddenPostIds, setHiddenPostIds] = useState<string[]>([]);

  // Localización resuelta para publicar
  const [resolvedProvince, setResolvedProvince] = useState<string>(
    selectedZoneProvince || prefetched?.provinceSlug || 'distrito-nacional'
  );
  const [resolvedSector, setResolvedSector] = useState<string>(
    selectedZoneSector || prefetched?.sectorSlug || 'piantini'
  );
  const [resolvedSectorName, setResolvedSectorName] = useState<string>(
    selectedZoneName || prefetched?.sectorName || 'Piantini'
  );
  const [resolvedProvinceName, setResolvedProvinceName] = useState<string>(
    prefetched?.provinceName || 'Distrito Nacional',
  );
  const [publishProvince, setPublishProvince] = useState<string>(resolvedProvince);
  const [publishSector, setPublishSector] = useState<string>(resolvedSector);
  const [publishSectorName, setPublishSectorName] = useState<string>(resolvedSectorName);
  const [publishProvinceName, setPublishProvinceName] = useState<string>('Distrito Nacional');

  const activeProvince = selectedZoneProvince || resolvedProvince;
  const activeSector = selectedZoneSector || resolvedSector;
  const activeSectorName = selectedZoneName || resolvedSectorName;
  const activeProvinceName =
    getProvinceBySlug(activeProvince)?.name || resolvedProvinceName;

  // 1. Cargar configuración de filtros locales (silenciados y reportados)
  const refreshLocalFilters = useCallback(async () => {
    const [muted, hidden] = await Promise.all([getMutedAuthors(), getHiddenPostIds()]);
    setMutedAuthors(muted);
    setHiddenPostIds(hidden);
  }, []);

  const refreshModeratedUsers = useCallback(async () => {
    const canModerate =
      profile?.ok === true &&
      (profile.is_admin === true || profile.is_moderator === true);
    if (!canModerate) {
      setModeratedUsers([]);
      return;
    }
    setModeratedLoading(true);
    try {
      const rows = await listModeratedCommunityUsers();
      setModeratedUsers(rows);
    } finally {
      setModeratedLoading(false);
    }
  }, [profile]);

  // 2. Cargar sesión de Auth y Perfil
  const refreshAuthAndProfile = useCallback(async (sessionFromEvent?: { user?: any } | null) => {
    try {
      let user: any = null;
      if (sessionFromEvent !== undefined) {
        user = sessionFromEvent?.user ?? null;
      } else {
        const { data } = await supabase.auth.getSession();
        user = data.session?.user ?? null;
      }
      setCurrentUser(user);
      const isAuth = isUserGoogleAuthenticated(user);
      setIsGoogleAuth(isAuth);
      isGoogleAuthRef.current = isAuth;

      if (isAuth) {
        // No pintar "Elegir apodo" mientras el perfil aún no llegó.
        setProfileLoading(true);
        await ensureCommunitySession();
        const profWithNick = await autoApplySavedNicknameIfEligible();
        if (profWithNick.ok) {
          setProfile(profWithNick);
          profileRef.current = profWithNick;
        } else {
          const fallback = await getMyCommunityProfile();
          if (fallback.ok) {
            setProfile(fallback);
            profileRef.current = fallback;
          }
        }
        setProfileLoading(false);
        await syncCommunityMutes();
        await refreshLocalFilters();
      } else {
        setProfile(null);
        profileRef.current = null;
        setProfileLoading(false);
        // Sesion anonima / hardware no es "estar logeado" en Comunidad.
        // No limpiar is_own durante el candado OAuth: un blip de sesion
        // al volver de Google dejaba todos los mensajes a la izquierda.
        if (!isOAuthGated()) {
          setSectorPosts((prev) =>
            prev.some((p) => p.is_own) ? prev.map((p) => ({ ...p, is_own: false })) : prev,
          );
          setNationalPosts((prev) =>
            prev.some((p) => p.is_own) ? prev.map((p) => ({ ...p, is_own: false })) : prev,
          );
        }
      }
    } catch (err) {
      console.warn('[useCommunityFeed] refreshAuth error:', err);
      setProfileLoading(false);
    }
  }, [refreshLocalFilters]);

  // 3. Resolver sector cercano según las coordenadas del contexto activo
  useEffect(() => {
    if (selectedZoneSector && selectedZoneProvince) {
      setResolvedProvince(selectedZoneProvince);
      setResolvedSector(selectedZoneSector);
      if (selectedZoneName) setResolvedSectorName(selectedZoneName);
      return;
    }

    if (gpsLat != null && gpsLng != null) {
      resolveSectorFromPoint(gpsLat, gpsLng)
        .then((res) => {
          if (!res.ok) return;
          setResolvedProvince((prev) =>
            prev === res.province_slug ? prev : res.province_slug,
          );
          setResolvedSector((prev) =>
            prev === res.sector_slug ? prev : res.sector_slug,
          );
          setResolvedSectorName((prev) =>
            prev === res.sector_name ? prev : res.sector_name,
          );
          setResolvedProvinceName((prev) =>
            prev === res.province_name ? prev : res.province_name,
          );
        })
        .catch(() => {});
    }
  }, [gpsLat, gpsLng, selectedZoneSector, selectedZoneProvince, selectedZoneName]);

  useEffect(() => {
    const lat = publishLat ?? gpsLat;
    const lng = publishLng ?? gpsLng;
    if (lat == null || lng == null) return;
    resolveSectorFromPoint(lat, lng)
      .then((res) => {
        if (res.ok) {
          setPublishProvince(res.province_slug);
          setPublishSector(res.sector_slug);
          setPublishSectorName(res.sector_name);
          setPublishProvinceName(res.province_name);
        }
      })
      .catch(() => {});
  }, [publishLat, publishLng, gpsLat, gpsLng]);

  // 4. Cargar publicaciones
  const loadFeeds = useCallback(async (isSilent = false) => {
    const alreadyHasPosts =
      nationalPostsRef.current.length > 0 ||
      sectorPostsRef.current.length > 0 ||
      Boolean(getPrefetchedCommunity());
    if (!isSilent && !alreadyHasPosts) setLoading(true);
    try {
      const authNow = isGoogleAuthRef.current;
      const profileNow = profileRef.current;
      const myUsername =
        authNow && profileNow?.ok && profileNow.username
          ? profileNow.username.replace(/^@/, '').toLowerCase()
          : null;
      // Confiar primero en is_own del RPC (auth.uid). No exigir isGoogleAuth
      // del state de React: tras login el closure/refresco puede ir atrasado
      // y borraba el alineado hasta el pull-to-refresh.
      const markPosts = (list: SectorPost[]): SectorPost[] =>
        list.map((p) => {
          const author = (p.author_label || '').replace(/^@/, '').toLowerCase();
          return {
            ...p,
            is_own: Boolean(
              p.is_own === true ||
                (authNow && myUsername != null && author === myUsername),
            ),
          };
        });

      if (!alreadyHasPosts) {
        await prefetchCommunity();
        const pre = getPrefetchedCommunity();
        if (pre) {
          setConfig(pre.config);
          setNationalPosts(markPosts(pre.nationalPosts));
          if (
            !activeSector ||
            (pre.sectorSlug === activeSector &&
              pre.provinceSlug === activeProvince)
          ) {
            setSectorPosts(markPosts(pre.sectorPosts));
            if (pre.provinceSlug) setResolvedProvince(pre.provinceSlug);
            if (pre.sectorSlug) setResolvedSector(pre.sectorSlug);
            if (pre.sectorName) setResolvedSectorName(pre.sectorName);
            if (pre.provinceName) setResolvedProvinceName(pre.provinceName);
            setLoading(false);
            return;
          }
        }
      }

      const [cfg, secPosts, natPosts] = await Promise.all([
        fetchSectorVoiceConfig(),
        activeProvince && activeSector
          ? listSectorPosts(activeProvince, activeSector, 50)
          : Promise.resolve([]),
        listNationalPosts(60),
      ]);

      setConfig(cfg);

      const nextSector = markPosts(secPosts);
      const nextNational = markPosts(natPosts);
      setSectorPosts(nextSector);
      setNationalPosts(nextNational);
      rememberCommunityPrefetch({
        config: cfg,
        sectorPosts: nextSector,
        nationalPosts: nextNational,
        provinceSlug: activeProvince,
        sectorSlug: activeSector,
        sectorName: activeSectorName,
        provinceName: activeProvinceName,
        ready: true,
      });
    } catch (err) {
      console.warn('[useCommunityFeed] loadFeeds error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeProvince, activeSector, activeSectorName, activeProvinceName]);

  // Inicialización
  useEffect(() => {
    void refreshLocalFilters();
    void refreshAuthAndProfile();
  }, [refreshLocalFilters, refreshAuthAndProfile]);

  useEffect(() => {
    void refreshModeratedUsers();
  }, [refreshModeratedUsers]);

  useEffect(() => {
    void loadFeeds(
      nationalPostsRef.current.length > 0 ||
        sectorPostsRef.current.length > 0 ||
        Boolean(getPrefetchedCommunity()),
    );
  }, [loadFeeds]);

  // 5. Suscripción en Tiempo Real (Supabase Realtime)
  useEffect(() => {
    const channel = supabase
      .channel('public:sector_posts')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sector_posts',
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as any)?.id;
            if (deletedId) {
              setSectorPosts((prev) => prev.filter((p) => p.id !== deletedId));
              setNationalPosts((prev) => prev.filter((p) => p.id !== deletedId));
            }
          } else if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            void loadFeeds(true);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadFeeds]);

  // Cuando Google/perfil llegan despues del feed, remarcar is_own al instante
  // (sin esperar pull-to-refresh). NO pisar is_own del servidor: el label
  // visible (community_display_name) puede no coincidir con profile.username
  // (p.ej. admin sintetico "admin" vs label real en community_accounts).
  useEffect(() => {
    const myUsername =
      isGoogleAuth && profile?.ok && profile.username
        ? profile.username.replace(/^@/, '').toLowerCase()
        : null;

    const remapOwn = (list: SectorPost[]): SectorPost[] => {
      // Perfil aun cargando: no tocar alineado que ya vino del RPC.
      if (isGoogleAuth && myUsername == null && profileLoading) {
        return list;
      }

      let changed = false;
      const next = list.map((p) => {
        const author = (p.author_label || '').replace(/^@/, '').toLowerCase();
        const isOwn = Boolean(
          p.is_own === true ||
            (isGoogleAuth && myUsername != null && author === myUsername),
        );
        if (p.is_own === isOwn) return p;
        changed = true;
        return { ...p, is_own: isOwn };
      });
      return changed ? next : list;
    };

    setSectorPosts((prev) => remapOwn(prev));
    setNationalPosts((prev) => remapOwn(prev));
  }, [
    isGoogleAuth,
    profileLoading,
    profile?.ok === true ? profile.username ?? null : null,
  ]);

  // Escuchar cambios de autenticación
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // Usar la session del evento; getSession() aqui puede devolver estado viejo.
      void refreshAuthAndProfile(session);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshAuthAndProfile]);

  // Acciones
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshLocalFilters();
    await loadFeeds(true);
  }, [refreshLocalFilters, loadFeeds]);

  const handlePublish = useCallback(
    async (
      body: string,
      customProvince?: string,
      customSector?: string,
      replyToId?: string | null
    ) => {
      const prov = customProvince || publishProvince;
      const sec = customSector || publishSector;
      const result = await publishSectorPost(prov, sec, body, replyToId);
      if (result.ok) {
        await loadFeeds(true);
      }
      return result;
    },
    [publishProvince, publishSector, loadFeeds]
  );

  const handleEdit = useCallback(
    async (postId: string, body: string) => {
      const result = await editSectorPost(postId, body);
      if (result.ok) {
        const nextBody = result.post.body;
        const stamp = (list: SectorPost[]) =>
          list.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  body: nextBody,
                  updated_at: new Date().toISOString(),
                  edited: true,
                }
              : p.reply_to_id === postId
                ? { ...p, reply_to_body: nextBody.slice(0, 140) }
                : p,
          );
        setSectorPosts(stamp);
        setNationalPosts(stamp);
        await loadFeeds(true);
      }
      return result;
    },
    [loadFeeds]
  );

  const handleDelete = useCallback(
    async (postId: string) => {
      setSectorPosts((prev) => prev.filter((p) => p.id !== postId));
      setNationalPosts((prev) => prev.filter((p) => p.id !== postId));
      const res = await deleteSectorPost(postId);
      if (!res.ok) {
        await loadFeeds(true);
      }
      return res;
    },
    [loadFeeds]
  );

  const handleBanUser = useCallback(
    async (postId: string, durationHours?: number | null, reason?: string) => {
      setSectorPosts((prev) => prev.filter((p) => p.id !== postId));
      setNationalPosts((prev) => prev.filter((p) => p.id !== postId));
      const res = await moderateBanUser(postId, durationHours, reason);
      await loadFeeds(true);
      void refreshModeratedUsers();
      return res;
    },
    [loadFeeds, refreshModeratedUsers]
  );

  const handleUnbanUser = useCallback(
    async (userId: string) => {
      const res = await moderateUnbanUser(userId);
      if (res.ok) {
        setModeratedUsers((prev) => prev.filter((u) => u.user_id !== userId));
      }
      await refreshModeratedUsers();
      return res;
    },
    [refreshModeratedUsers]
  );

  const handleSetUserRole = useCallback(
    async (postId: string, role: 'moderator' | 'user') => {
      const res = await moderateSetUserRole({ postId, role });
      await loadFeeds(true);
      return res;
    },
    [loadFeeds]
  );

  const handleReport = useCallback(
    async (post: SectorPost, reason: string) => {
      await reportPost(post.id, post.author_label, reason, post.body);
      await refreshLocalFilters();
    },
    [refreshLocalFilters]
  );

  const handleMute = useCallback(
    async (authorLabel: string) => {
      await muteAuthor(authorLabel);
      await refreshLocalFilters();
    },
    [refreshLocalFilters]
  );

  const handleUnmute = useCallback(
    async (authorLabel: string) => {
      await unmuteAuthor(authorLabel);
      await refreshLocalFilters();
    },
    [refreshLocalFilters]
  );

  const handleSetUsername = useCallback(
    async (newUsername: string) => {
      const res = await setCommunityUsername(newUsername);
      if (res.ok) {
        await refreshAuthAndProfile();
        await loadFeeds(true);
      }
      return res;
    },
    [refreshAuthAndProfile, loadFeeds]
  );

  const handleSignInGoogle = useCallback(async () => {
    setProfileLoading(true);
    setOAuthReturnRoute('/(tabs)/community');
    const res = await signInOrLinkWithGoogle();
    if (res.ok) {
      setIsGoogleAuth(true);
      isGoogleAuthRef.current = true;
      // Pintar perfil al instante si el OAuth ya lo trajo (evita flash "Elegir apodo").
      if (res.profile?.ok) {
        setProfile(res.profile);
        profileRef.current = res.profile;
        setProfileLoading(false);
      }
      await refreshAuthAndProfile();
      await loadFeeds(true);
    } else {
      setProfileLoading(false);
    }
    return res;
  }, [refreshAuthAndProfile, loadFeeds]);

  const handleSignOut = useCallback(async () => {
    await signOutCommunity();
    await refreshAuthAndProfile();
    await loadFeeds(true);
  }, [refreshAuthAndProfile, loadFeeds]);

  // Filtrado de publicaciones activas excluyendo silenciados y reportados
  const filterList = useCallback(
    (list: SectorPost[]) => {
      return list.filter((p) => {
        if (hiddenPostIds.includes(p.id)) return false;
        const authorClean = p.author_label.toLowerCase().trim();
        if (mutedAuthors.includes(authorClean)) return false;
        return true;
      });
    },
    [hiddenPostIds, mutedAuthors]
  );

  const visibleSectorPosts = filterList(sectorPosts);
  const visibleNationalPosts = filterList(nationalPosts);
  const activePosts = tab === 'sector' ? visibleSectorPosts : visibleNationalPosts;

  return {
    tab,
    setTab,
    config,
    activePosts,
    sectorPosts: visibleSectorPosts,
    nationalPosts: visibleNationalPosts,
    loading,
    refreshing,
    onRefresh,
    profile,
    profileLoading,
    isGoogleAuth,
    currentUser,
    activeProvince,
    activeProvinceName,
    activeSector,
    activeSectorName,
    publishProvince,
    publishProvinceName,
    publishSector,
    publishSectorName,
    publish: handlePublish,
    editPost: handleEdit,
    deletePost: handleDelete,
    banUser: handleBanUser,
    unbanUser: handleUnbanUser,
    refreshModeratedUsers,
    moderatedUsers,
    moderatedLoading,
    setUserRole: handleSetUserRole,
    reportPost: handleReport,
    mutedAuthors,
    muteUser: handleMute,
    unmuteUser: handleUnmute,
    setUsername: handleSetUsername,
    signInGoogle: handleSignInGoogle,
    signOut: handleSignOut,
    refreshAuthAndProfile,
  };
}
