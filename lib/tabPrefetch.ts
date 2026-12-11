import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLastKnownCoords } from '@/lib/lastKnownLocation';
import { supabase } from '@/lib/supabase';
import {
  fetchSectorVoiceConfig,
  listNationalPosts,
  listSectorPosts,
  resolveSectorFromPoint,
  fetchCommunityLeaderboard,
  autoApplySavedNicknameIfEligible,
  getMyCommunityProfile,
  getMyReferralStats,
  type SectorPost,
  type SectorVoiceConfig,
  type LeaderboardUser,
  type CommunityProfile,
  type ReferralStats,
} from '@/services/community';
import {
  fetchAllUpcomingMaintenances,
  type DetailedMaintenanceEvent,
} from '@/services/scheduledMaintenance';

export type PrefetchedCommunity = {
  config: SectorVoiceConfig | null;
  nationalPosts: SectorPost[];
  sectorPosts: SectorPost[];
  provinceSlug: string | null;
  sectorSlug: string | null;
  sectorName: string | null;
  provinceName: string | null;
  ready: boolean;
};

const community: PrefetchedCommunity = {
  config: null,
  nationalPosts: [],
  sectorPosts: [],
  provinceSlug: null,
  sectorSlug: null,
  sectorName: null,
  provinceName: null,
  ready: false,
};

const maintenances = {
  events: [] as DetailedMaintenanceEvent[],
  ready: false,
};

export type PrefetchedRanking = {
  leaderboard: LeaderboardUser[];
  total: number;
  profile: CommunityProfile | null;
  referralStats: ReferralStats | null;
  ready: boolean;
};

const ranking: PrefetchedRanking = {
  leaderboard: [],
  total: 0,
  profile: null,
  referralStats: null,
  ready: false,
};

const STORAGE_KEY_RANKING_CACHE = '@luzrd_cached_ranking';

// Cargar cache persistente de AsyncStorage en memoria de inmediato
void AsyncStorage.getItem(STORAGE_KEY_RANKING_CACHE).then((raw) => {
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.leaderboard) && parsed.leaderboard.length > 0) {
        ranking.leaderboard = parsed.leaderboard;
        ranking.total = parsed.total || parsed.leaderboard.length;
        ranking.profile = parsed.profile || null;
        ranking.referralStats = parsed.referralStats || null;
        ranking.ready = true;
      }
    } catch {}
  }
});

let communityPromise: Promise<void> | null = null;
let maintenancesPromise: Promise<DetailedMaintenanceEvent[]> | null = null;
let rankingPromise: Promise<PrefetchedRanking> | null = null;

export function getPrefetchedMaintenances(): DetailedMaintenanceEvent[] | null {
  return maintenances.ready ? maintenances.events : null;
}

export function getPrefetchedCommunity(): PrefetchedCommunity | null {
  return community.ready ? community : null;
}

export function getPrefetchedRanking(): PrefetchedRanking | null {
  return ranking.ready ? ranking : null;
}

export function rememberRankingPrefetch(next: Partial<PrefetchedRanking>): void {
  Object.assign(ranking, next);
  if (ranking.leaderboard.length > 0 || ranking.profile != null) {
    ranking.ready = true;
    void AsyncStorage.setItem(
      STORAGE_KEY_RANKING_CACHE,
      JSON.stringify({
        leaderboard: ranking.leaderboard,
        total: ranking.total,
        profile: ranking.profile,
        referralStats: ranking.referralStats,
      }),
    ).catch(() => {});
  }
}

export function rememberMaintenancesPrefetch(
  events: DetailedMaintenanceEvent[],
): void {
  maintenances.events = events;
  maintenances.ready = true;
}

export function rememberCommunityPrefetch(
  next: Partial<PrefetchedCommunity>,
): void {
  Object.assign(community, next);
  community.ready =
    community.ready ||
    community.nationalPosts.length > 0 ||
    community.sectorPosts.length > 0 ||
    community.config != null;
}

export function prefetchMaintenances(): Promise<DetailedMaintenanceEvent[]> {
  if (!maintenancesPromise) {
    maintenancesPromise = fetchAllUpcomingMaintenances(168)
      .then((events) => {
        rememberMaintenancesPrefetch(events);
        return events;
      })
      .catch(() => {
        maintenances.ready = true;
        return maintenances.events;
      });
  }
  return maintenancesPromise;
}

export async function refreshMaintenances(): Promise<DetailedMaintenanceEvent[]> {
  const events = await fetchAllUpcomingMaintenances(168);
  rememberMaintenancesPrefetch(events);
  maintenancesPromise = Promise.resolve(events);
  return events;
}

export function prefetchCommunity(): Promise<void> {
  if (!communityPromise) {
    communityPromise = (async () => {
      const gps = getLastKnownCoords();
      const [config, national, sectorHit] = await Promise.all([
        fetchSectorVoiceConfig(),
        listNationalPosts(60),
        gps
          ? resolveSectorFromPoint(gps.lat, gps.lng).then(async (res) => {
              if (!res.ok) return null;
              const posts = await listSectorPosts(
                res.province_slug,
                res.sector_slug,
                50,
              );
              return { res, posts };
            })
          : Promise.resolve(null),
      ]);

      rememberCommunityPrefetch({
        config,
        nationalPosts: national,
        sectorPosts: sectorHit?.posts ?? community.sectorPosts,
        provinceSlug: sectorHit?.res.province_slug ?? community.provinceSlug,
        sectorSlug: sectorHit?.res.sector_slug ?? community.sectorSlug,
        sectorName: sectorHit?.res.sector_name ?? community.sectorName,
        provinceName: sectorHit?.res.province_name ?? community.provinceName,
        ready: true,
      });
    })().catch(() => {
      community.ready =
        community.nationalPosts.length > 0 || community.config != null;
    });
  }
  return communityPromise;
}

export function prefetchRanking(force = false): Promise<PrefetchedRanking> {
  if (!rankingPromise || force) {
    rankingPromise = (async () => {
      try {
        const { ensureAppSession } = await import('@/services/sessionReady');
        await ensureAppSession();

        const [resBoard, prof, refRes] = await Promise.all([
          fetchCommunityLeaderboard(25, 0, 'community'),
          autoApplySavedNicknameIfEligible(),
          getMyReferralStats(),
        ]);

        const nextData: Partial<PrefetchedRanking> = {};
        if (resBoard.ok) {
          nextData.leaderboard = resBoard.leaderboard;
          nextData.total = resBoard.total;
        }
        if (prof.ok) {
          nextData.profile = prof;
        } else {
          const directProf = await getMyCommunityProfile();
          if (directProf.ok) nextData.profile = directProf;
        }
        if (refRes.ok) {
          nextData.referralStats = refRes.stats;
        }

        rememberRankingPrefetch(nextData);
      } catch (e) {
        console.warn('[tabPrefetch] prefetchRanking error:', e);
      }
      return ranking;
    })();
  }
  return rankingPromise;
}

/** Arranque: Inicio ya visible; Avisos, Comunidad y Ranking se calientan en segundo plano. */
export function prefetchAppTabs(): void {
  void prefetchMaintenances();
  void prefetchCommunity();
  void prefetchRanking();
}
