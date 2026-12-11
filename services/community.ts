import { supabase } from '@/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildReferralPlayStoreUrl } from './referralAttribution';

export interface SectorPost {
  id: string;
  body: string;
  created_at: string;
  updated_at?: string | null;
  edited?: boolean;
  province_slug: string;
  sector_slug: string;
  sector_name: string;
  author_label: string;
  is_own?: boolean;
  is_moderator?: boolean;
  reply_to_id?: string | null;
  reply_to_author?: string | null;
  reply_to_body?: string | null;
}

export interface SectorVoiceConfig {
  enabled: boolean;
  publishEnabled: boolean;
  publishableProvinceSlugs: string[];
  maxLength: number;
  rateLimitPerHour: number;
  nationalReadEnabled: boolean;
}

export type CommunityProfile =
  | {
      ok: true;
      username: string | null;
      has_username: boolean;
      role?: 'user' | 'moderator' | 'admin';
      is_moderator?: boolean;
      is_admin?: boolean;
      can_change_username?: boolean;
      next_change_at?: string | null;
      points_awarded?: number;
      new_trust_score?: number;
    }
  | { ok: false; error: string };

export type ModeratedCommunityUser = {
  user_id: string;
  username: string;
  kind: 'suspended' | 'banned' | 'auto';
  banned_until: string | null;
  ban_reason: string | null;
  banned_by: string | null;
  banned_by_label: string | null;
};

export type PublishSectorPostResult =
  | {
      ok: true;
      post: {
        id: string;
        body: string;
        province_slug: string;
        sector_slug: string;
        created_at: string;
        author_label?: string;
      };
    }
  | {
      ok: false;
      error:
        | 'auth_required'
        | 'feature_disabled'
        | 'publish_disabled'
        | 'zone_not_open'
        | 'unknown_province'
        | 'unknown_sector'
        | 'invalid_sector_name'
        | 'username_required'
        | 'too_long'
        | 'moderation_rejected'
        | 'rate_limited'
        | 'banned'
        | 'unknown';
      reason?: string;
      max?: number;
      strike?: number;
      strikes_needed?: number;
      banned_until?: string;
      ban_minutes?: number;
    };

export type SetUsernameResult =
  | {
      ok: true;
      username: string;
      role?: string;
      is_moderator?: boolean;
      can_change_username?: boolean;
      next_change_at?: string | null;
      points_awarded?: number;
      new_trust_score?: number;
    }
  | {
      ok: false;
      error:
        | 'auth_required'
        | 'invalid_username'
        | 'username_taken'
        | 'moderation_rejected'
        | 'username_cooldown'
        | 'unknown';
      reason?: string;
      next_change_at?: string;
      days_left?: number;
    };

export type EnsureGeoSectorResult =
  | { ok: true; slug: string; name: string }
  | {
      ok: false;
      error:
        | 'auth_required'
        | 'feature_disabled'
        | 'zone_not_open'
        | 'unknown_province'
        | 'invalid_sector_name'
        | 'moderation_rejected'
        | 'unknown';
      reason?: string;
    };

export type ResolvedSector =
  | {
      ok: true;
      province_slug: string;
      province_name: string;
      sector_slug: string;
      sector_name: string;
      distance_km: number;
    }
  | {
      ok: false;
      error:
        | 'invalid_coords'
        | 'feature_disabled'
        | 'zone_not_open'
        | 'no_nearby_sector'
        | 'unknown';
    };

const DEFAULT_CONFIG: SectorVoiceConfig = {
  enabled: true,
  publishEnabled: true,
  publishableProvinceSlugs: [
    'distrito-nacional',
    'santo-domingo-este',
    'santo-domingo-oeste',
    'santo-domingo-norte',
  ],
  maxLength: 280,
  rateLimitPerHour: 15,
  nationalReadEnabled: true,
};

function parseConfig(raw: unknown): SectorVoiceConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_CONFIG;
  const obj = raw as Record<string, unknown>;
  const slugs = Array.isArray(obj.publishable_province_slugs)
    ? obj.publishable_province_slugs.filter((s): s is string => typeof s === 'string')
    : DEFAULT_CONFIG.publishableProvinceSlugs;

  return {
    enabled: obj.enabled !== false,
    publishEnabled: obj.publish_enabled !== false,
    publishableProvinceSlugs: slugs,
    maxLength: typeof obj.max_length === 'number' ? obj.max_length : DEFAULT_CONFIG.maxLength,
    rateLimitPerHour:
      typeof obj.rate_limit_per_hour === 'number'
        ? obj.rate_limit_per_hour
        : DEFAULT_CONFIG.rateLimitPerHour,
    nationalReadEnabled: obj.national_read_enabled !== false,
  };
}

function asPost(row: Record<string, unknown>, currentUserId?: string | null): SectorPost | null {
  if (
    typeof row.id !== 'string' ||
    typeof row.body !== 'string' ||
    typeof row.created_at !== 'string' ||
    typeof row.province_slug !== 'string' ||
    typeof row.sector_slug !== 'string' ||
    typeof row.sector_name !== 'string'
  ) {
    return null;
  }

  const authorLabel =
    typeof row.author_label === 'string' && row.author_label.trim()
      ? row.author_label.trim()
      : 'Vecino';

  const updatedAt = typeof row.updated_at === 'string' ? row.updated_at : null;
  const edited =
    row.edited === true ||
    (updatedAt != null &&
      new Date(updatedAt).getTime() - new Date(row.created_at).getTime() > 2000);

  return {
    id: row.id,
    body: row.body,
    created_at: row.created_at,
    updated_at: updatedAt,
    edited,
    province_slug: row.province_slug,
    sector_slug: row.sector_slug,
    sector_name: row.sector_name,
    author_label: authorLabel,
    is_own: row.is_own === true,
    is_moderator: row.is_moderator === true,
    reply_to_id: typeof row.reply_to_id === 'string' ? row.reply_to_id : null,
    reply_to_author:
      typeof row.reply_to_author === 'string' ? row.reply_to_author : null,
    reply_to_body: typeof row.reply_to_body === 'string' ? row.reply_to_body : null,
  };
}

export async function fetchSectorVoiceConfig(): Promise<SectorVoiceConfig> {
  try {
    const { data, error } = await (supabase.rpc as any)('get_sector_voice_config');
    if (error) {
      console.warn('[community] get_sector_voice_config error:', error.message);
      return DEFAULT_CONFIG;
    }
    return parseConfig(data);
  } catch (err) {
    console.warn('[community] fetchSectorVoiceConfig catch:', err);
    return DEFAULT_CONFIG;
  }
}

export async function listSectorPosts(
  provinceSlug: string,
  sectorSlug: string,
  limit = 50
): Promise<SectorPost[]> {
  try {
    const { data, error } = await (supabase.rpc as any)('list_sector_posts', {
      p_province_slug: provinceSlug,
      p_sector_slug: sectorSlug,
      p_limit: limit,
    });
    if (error) {
      console.warn('[community] list_sector_posts error:', error.message);
      return [];
    }
    return ((data ?? []) as Record<string, unknown>[])
      .map((r) => asPost(r))
      .filter((p): p is SectorPost => p !== null);
  } catch (err) {
    console.warn('[community] listSectorPosts catch:', err);
    return [];
  }
}

export async function listNationalPosts(limit = 60): Promise<SectorPost[]> {
  try {
    const { data, error } = await (supabase.rpc as any)('list_national_posts', {
      p_limit: limit,
    });
    if (error) {
      console.warn('[community] list_national_posts error:', error.message);
      return [];
    }
    return ((data ?? []) as Record<string, unknown>[])
      .map((r) => asPost(r))
      .filter((p): p is SectorPost => p !== null);
  } catch (err) {
    console.warn('[community] listNationalPosts catch:', err);
    return [];
  }
}

export async function publishSectorPost(
  provinceSlug: string,
  sectorSlug: string,
  body: string,
  replyToId?: string | null
): Promise<PublishSectorPostResult> {
  try {
    const { data, error } = await (supabase.rpc as any)('publish_sector_post', {
      p_province_slug: provinceSlug,
      p_sector_slug: sectorSlug,
      p_body: body,
      p_reply_to_id: replyToId || null,
    });
    if (error) {
      console.warn('[community] publish_sector_post error:', error.message);
      return { ok: false, error: 'unknown' };
    }
    const raw = data as Record<string, unknown>;
    if (raw?.ok === true && raw.post && typeof raw.post === 'object') {
      const { notifyRecentMissionAward } = await import('@/services/missionAwards');
      void notifyRecentMissionAward();
      const p = raw.post as Record<string, unknown>;
      return {
        ok: true,
        post: {
          id: String(p.id),
          body: String(p.body),
          province_slug: String(p.province_slug),
          sector_slug: String(p.sector_slug),
          created_at: String(p.created_at),
          author_label: typeof p.author_label === 'string' ? p.author_label : undefined,
        },
      };
    }
    return {
      ok: false,
      error: (raw?.error as any) || 'unknown',
      reason: typeof raw?.reason === 'string' ? raw.reason : undefined,
      max: typeof raw?.max === 'number' ? raw.max : undefined,
      strike: typeof raw?.strike === 'number' ? raw.strike : undefined,
      strikes_needed:
        typeof raw?.strikes_needed === 'number' ? raw.strikes_needed : undefined,
      banned_until:
        typeof raw?.banned_until === 'string' ? raw.banned_until : undefined,
      ban_minutes:
        typeof raw?.ban_minutes === 'number' ? raw.ban_minutes : undefined,
    };
  } catch (err) {
    console.warn('[community] publishSectorPost catch:', err);
    return { ok: false, error: 'unknown' };
  }
}

export async function editSectorPost(
  postId: string,
  body: string
): Promise<PublishSectorPostResult> {
  try {
    const { data, error } = await (supabase.rpc as any)('edit_sector_post', {
      p_post_id: postId,
      p_body: body,
    });
    if (error) {
      console.warn('[community] edit_sector_post error:', error.message);
      return { ok: false, error: 'unknown' };
    }
    const raw = data as Record<string, unknown>;
    if (raw?.ok === true && raw.post && typeof raw.post === 'object') {
      const p = raw.post as Record<string, unknown>;
      return {
        ok: true,
        post: {
          id: String(p.id),
          body: String(p.body),
          province_slug: typeof p.province_slug === 'string' ? p.province_slug : '',
          sector_slug: typeof p.sector_slug === 'string' ? p.sector_slug : '',
          created_at: String(p.created_at ?? new Date().toISOString()),
          author_label: typeof p.author_label === 'string' ? p.author_label : undefined,
        },
      };
    }
    return {
      ok: false,
      error: (raw?.error as any) || 'unknown',
      reason: typeof raw?.reason === 'string' ? raw.reason : undefined,
      max: typeof raw?.max === 'number' ? raw.max : undefined,
      strike: typeof raw?.strike === 'number' ? raw.strike : undefined,
      strikes_needed:
        typeof raw?.strikes_needed === 'number' ? raw.strikes_needed : undefined,
      banned_until:
        typeof raw?.banned_until === 'string' ? raw.banned_until : undefined,
      ban_minutes:
        typeof raw?.ban_minutes === 'number' ? raw.ban_minutes : undefined,
    };
  } catch (err) {
    console.warn('[community] editSectorPost catch:', err);
    return { ok: false, error: 'unknown' };
  }
}

export async function deleteSectorPost(
  postId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data, error } = await (supabase.rpc as any)('delete_sector_post', {
      p_post_id: postId,
    });
    if (error) {
      console.warn('[community] delete_sector_post error:', error.message);
      return { ok: false, error: error.message };
    }
    const raw = data as Record<string, unknown>;
    if (raw?.ok === true) return { ok: true };
    return { ok: false, error: typeof raw?.error === 'string' ? raw.error : 'unknown' };
  } catch (err) {
    return { ok: false, error: 'unknown' };
  }
}

export async function moderateBanUser(
  postId: string,
  durationHours?: number | null,
  reason?: string
): Promise<{ ok: boolean; error?: string; is_permanent?: boolean; banned_until?: string }> {
  try {
    const { data, error } = await (supabase.rpc as any)('moderate_ban_user', {
      p_post_id: postId,
      p_duration_hours: durationHours ?? null,
      p_reason: reason || 'Violación de normas comunitarias',
    });
    if (error) {
      console.warn('[community] moderate_ban_user error:', error.message);
      return { ok: false, error: error.message };
    }
    const raw = data as Record<string, unknown>;
    if (raw?.ok === true) {
      return {
        ok: true,
        is_permanent: raw.is_permanent === true,
        banned_until: typeof raw.banned_until === 'string' ? raw.banned_until : undefined,
      };
    }
    return { ok: false, error: typeof raw?.error === 'string' ? raw.error : 'unknown' };
  } catch (err) {
    return { ok: false, error: 'unknown' };
  }
}

export async function moderateUnbanUser(
  targetUserId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data, error } = await (supabase.rpc as any)('moderate_unban_user', {
      p_target_user_id: targetUserId,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    const raw = data as Record<string, unknown>;
    if (raw?.ok === true) return { ok: true };
    return { ok: false, error: typeof raw?.error === 'string' ? raw.error : 'unknown' };
  } catch (err) {
    return { ok: false, error: 'unknown' };
  }
}

export async function listModeratedCommunityUsers(): Promise<ModeratedCommunityUser[]> {
  try {
    const { data, error } = await (supabase.rpc as any)('list_moderated_community_users');
    if (error) {
      console.warn('[community] list_moderated_community_users error:', error.message);
      return [];
    }
    if (!Array.isArray(data)) return [];
    return data
      .map((row: Record<string, unknown>) => {
        if (typeof row.user_id !== 'string') return null;
        const kind =
          row.kind === 'banned' ? 'banned' : row.kind === 'auto' ? 'auto' : 'suspended';
        return {
          user_id: row.user_id,
          username:
            typeof row.username === 'string' && row.username.trim()
              ? row.username.replace(/^@/, '')
              : 'usuario',
          kind,
          banned_until: typeof row.banned_until === 'string' ? row.banned_until : null,
          ban_reason: typeof row.ban_reason === 'string' ? row.ban_reason : null,
          banned_by: typeof row.banned_by === 'string' ? row.banned_by : null,
          banned_by_label:
            typeof row.banned_by_label === 'string' && row.banned_by_label.trim()
              ? row.banned_by_label.replace(/^@/, '')
              : null,
        } satisfies ModeratedCommunityUser;
      })
      .filter((row: ModeratedCommunityUser | null): row is ModeratedCommunityUser => row != null);
  } catch (err) {
    console.warn('[community] listModeratedCommunityUsers catch:', err);
    return [];
  }
}

export async function moderateSetUserRole(
  params: {
    postId?: string | null;
    targetUserId?: string | null;
    targetUsername?: string | null;
    role: 'moderator' | 'user';
  }
): Promise<{ ok: boolean; error?: string; role?: string; is_moderator?: boolean }> {
  try {
    const targetName = (params.targetUsername || '').replace(/^@/, '').toLowerCase().trim();
    if (targetName === 'admin') {
      return { ok: false, error: 'cannot_modify_owner' };
    }
    const { data, error } = await (supabase.rpc as any)('moderate_set_user_role', {
      p_post_id: params.postId || null,
      p_target_user_id: params.targetUserId || null,
      p_target_username: params.targetUsername || null,
      p_role: params.role,
    });
    if (error) {
      console.warn('[community] moderate_set_user_role error:', error.message);
      return { ok: false, error: error.message };
    }
    const raw = data as Record<string, unknown>;
    if (raw?.ok === true) {
      return {
        ok: true,
        role: typeof raw.role === 'string' ? raw.role : params.role,
        is_moderator: raw.is_moderator === true,
      };
    }
    return { ok: false, error: typeof raw?.error === 'string' ? raw.error : 'unknown' };
  } catch (err) {
    return { ok: false, error: 'unknown' };
  }
}

/** Perfiles creados por hardware: user_18d9852c… No cuentan como apodo elegido. */
export function isPlaceholderCommunityUsername(username: string | null | undefined): boolean {
  if (!username) return true;
  return /^user_[0-9a-f-]{6,}$/i.test(username.trim());
}

function normalizeCommunityProfile(raw: Record<string, unknown>): CommunityProfile {
  const username = typeof raw.username === 'string' ? raw.username.trim() : null;
  const role =
    raw.role === 'admin' || raw.role === 'moderator' || raw.role === 'user'
      ? (raw.role as 'user' | 'moderator' | 'admin')
      : 'user';
  const isAdmin = raw.is_admin === true || role === 'admin';
  const chosen = Boolean(username) && !isPlaceholderCommunityUsername(username);
  const nextChangeAt =
    typeof raw.next_change_at === 'string' && raw.next_change_at.trim()
      ? raw.next_change_at
      : null;
  return {
    ok: true,
    username: chosen ? username : isAdmin ? 'admin' : null,
    has_username: chosen || isAdmin,
    role,
    is_moderator: raw.is_moderator === true || role !== 'user' || isAdmin,
    is_admin: isAdmin,
    can_change_username: raw.can_change_username !== false,
    next_change_at: nextChangeAt,
    points_awarded: typeof raw.points_awarded === 'number' ? raw.points_awarded : undefined,
    new_trust_score: typeof raw.new_trust_score === 'number' ? raw.new_trust_score : undefined,
  };
}

export async function getMyCommunityProfile(): Promise<CommunityProfile> {
  try {
    const { data, error } = await (supabase.rpc as any)('get_my_community_profile');
    if (error || !data || typeof data !== 'object') {
      return { ok: false, error: error?.message || 'unknown' };
    }
    const raw = data as Record<string, unknown>;
    if (raw.ok === true) {
      return normalizeCommunityProfile(raw);
    }
    return { ok: false, error: typeof raw.error === 'string' ? raw.error : 'unknown' };
  } catch (err) {
    return { ok: false, error: 'unknown' };
  }
}

export async function ensureCommunitySession(): Promise<CommunityProfile> {
  try {
    const { data, error } = await (supabase.rpc as any)('ensure_community_session');
    if (error || !data || typeof data !== 'object') {
      return { ok: false, error: error?.message || 'unknown' };
    }
    const raw = data as Record<string, unknown>;
    if (raw.ok === true) {
      return normalizeCommunityProfile(raw);
    }
    return { ok: false, error: typeof raw.error === 'string' ? raw.error : 'unknown' };
  } catch (err) {
    return { ok: false, error: 'unknown' };
  }
}

export async function setCommunityUsername(username: string): Promise<SetUsernameResult> {
  try {
    const { data, error } = await (supabase.rpc as any)('set_community_username', {
      p_username: username,
    });
    if (error || !data || typeof data !== 'object') {
      return { ok: false, error: 'unknown' };
    }
    const raw = data as Record<string, unknown>;
    if (raw.ok === true && typeof raw.username === 'string') {
      void saveChosenNickname(raw.username);
      return {
        ok: true,
        username: raw.username,
        role: typeof raw.role === 'string' ? raw.role : undefined,
        is_moderator: raw.is_moderator === true,
        can_change_username: raw.can_change_username !== false,
        next_change_at:
          typeof raw.next_change_at === 'string' ? raw.next_change_at : null,
        points_awarded: typeof raw.points_awarded === 'number' ? raw.points_awarded : undefined,
        new_trust_score: typeof raw.new_trust_score === 'number' ? raw.new_trust_score : undefined,
      };
    }
    return {
      ok: false,
      error: (raw.error as any) || 'unknown',
      reason: typeof raw.reason === 'string' ? raw.reason : undefined,
      next_change_at:
        typeof raw.next_change_at === 'string' ? raw.next_change_at : undefined,
      days_left: typeof raw.days_left === 'number' ? raw.days_left : undefined,
    };
  } catch (err) {
    return { ok: false, error: 'unknown' };
  }
}

export async function resolveSectorFromPoint(
  lat: number,
  lng: number,
  maxKm = 8
): Promise<ResolvedSector> {
  try {
    const { data, error } = await (supabase.rpc as any)('resolve_sector_from_point', {
      p_lat: lat,
      p_lng: lng,
      p_max_km: maxKm,
    });
    if (error || !data || typeof data !== 'object') {
      return { ok: false, error: 'unknown' };
    }
    const raw = data as Record<string, unknown>;
    if (
      raw.ok === true &&
      typeof raw.province_slug === 'string' &&
      typeof raw.province_name === 'string' &&
      typeof raw.sector_slug === 'string' &&
      typeof raw.sector_name === 'string'
    ) {
      return {
        ok: true,
        province_slug: raw.province_slug,
        province_name: raw.province_name,
        sector_slug: raw.sector_slug,
        sector_name: raw.sector_name,
        distance_km:
          typeof raw.distance_km === 'number' ? raw.distance_km : Number(raw.distance_km) || 0,
      };
    }
    return { ok: false, error: (raw.error as any) || 'unknown' };
  } catch (err) {
    return { ok: false, error: 'unknown' };
  }
}

export async function ensureGeoSector(
  provinceSlug: string,
  sectorName: string
): Promise<EnsureGeoSectorResult> {
  try {
    const { data, error } = await (supabase.rpc as any)('ensure_geo_sector', {
      p_province_slug: provinceSlug,
      p_sector_name: sectorName,
    });
    if (error || !data || typeof data !== 'object') {
      return { ok: false, error: 'unknown' };
    }
    const raw = data as Record<string, unknown>;
    if (raw.ok === true && typeof raw.slug === 'string' && typeof raw.name === 'string') {
      return { ok: true, slug: raw.slug, name: raw.name };
    }
    return {
      ok: false,
      error: (raw.error as any) || 'unknown',
      reason: typeof raw.reason === 'string' ? raw.reason : undefined,
    };
  } catch (err) {
    return { ok: false, error: 'unknown' };
  }
}

// -------------------------------------------------------------------------
// Moderación UGC Local: Reportes & Silenciado (Cumplimiento Play Store)
// -------------------------------------------------------------------------

export const STORAGE_CHOSEN_NICKNAME = '@luzrd_chosen_nickname';
const STORAGE_MUTED_USERS = '@luzrd_muted_authors';
const STORAGE_HIDDEN_POSTS = '@luzrd_hidden_posts';

export async function getSavedNickname(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_CHOSEN_NICKNAME);
    if (!raw) return null;
    const clean = raw.trim().replace(/^@/, '');
    return clean && !isPlaceholderCommunityUsername(clean) ? clean : null;
  } catch {
    return null;
  }
}

export async function saveChosenNickname(username: string): Promise<void> {
  try {
    const clean = (username || '').trim().replace(/^@/, '');
    if (clean && !isPlaceholderCommunityUsername(clean)) {
      await AsyncStorage.setItem(STORAGE_CHOSEN_NICKNAME, clean);
    }
  } catch (err) {
    console.warn('[community] saveChosenNickname error:', err);
  }
}

export async function clearSavedNickname(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_CHOSEN_NICKNAME);
  } catch {}
}

export async function autoApplySavedNicknameIfEligible(): Promise<CommunityProfile> {
  const profile = await getMyCommunityProfile();
  if (!profile.ok) return profile;

  // Si ya tiene apodo personalizado en su cuenta remota, guardarlo localmente
  if (profile.has_username && profile.username && !isPlaceholderCommunityUsername(profile.username)) {
    await saveChosenNickname(profile.username);
    return profile;
  }

  // Si no tiene apodo asignado pero tenía uno guardado antes de iniciar sesión
  const savedNick = await getSavedNickname();
  if (savedNick && savedNick.length >= 3 && !isPlaceholderCommunityUsername(savedNick)) {
    try {
      const res = await setCommunityUsername(savedNick);
      if (res.ok) {
        const fresh = await getMyCommunityProfile();
        return fresh.ok ? fresh : profile;
      }
    } catch (e) {
      console.warn('[community] autoApplySavedNickname catch:', e);
    }
  }

  return profile;
}

function cleanAuthorLabel(authorLabel: string): string {
  return authorLabel.toLowerCase().trim().replace(/^@+/, '');
}

function uniqueAuthorLabels(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const clean = cleanAuthorLabel(String(item ?? ''));
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

async function readLocalMuted(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_MUTED_USERS);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? uniqueAuthorLabels(list) : [];
  } catch {
    return [];
  }
}

async function writeLocalMuted(list: string[]): Promise<void> {
  await AsyncStorage.setItem(
    STORAGE_MUTED_USERS,
    JSON.stringify(uniqueAuthorLabels(list)),
  );
}

async function hasSyncableCommunitySession(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  return Boolean(user) && user?.is_anonymous !== true;
}

export async function getMutedAuthors(): Promise<string[]> {
  return readLocalMuted();
}

/** Sube silenciados locales y baja los de la cuenta (app + web). */
export async function syncCommunityMutes(): Promise<string[]> {
  const local = await readLocalMuted();
  if (!(await hasSyncableCommunitySession())) {
    return local;
  }
  try {
    const { data, error } = await (supabase.rpc as any)('sync_community_mutes', {
      p_authors: local,
    });
    if (error) {
      console.warn('[community] syncCommunityMutes error:', error.message);
      return local;
    }
    const remote = Array.isArray(data) ? uniqueAuthorLabels(data as string[]) : local;
    await writeLocalMuted(remote);
    return remote;
  } catch {
    return local;
  }
}

export async function muteAuthor(authorLabel: string): Promise<void> {
  const cleanGuard = (authorLabel || '').replace(/^@/, '').toLowerCase().trim();
  if (cleanGuard === 'admin') {
    console.warn('[community] muteAuthor blocked: protected @admin');
    return;
  }
  try {
    const clean = cleanAuthorLabel(authorLabel);
    if (!clean) return;
    const current = await readLocalMuted();
    if (!current.includes(clean)) {
      await writeLocalMuted([...current, clean]);
    }
    if (await hasSyncableCommunitySession()) {
      const { error } = await (supabase.rpc as any)('mute_community_author', {
        p_author: clean,
      });
      if (error) {
        console.warn('[community] muteAuthor rpc error:', error.message);
      }
    }
  } catch (e) {
    console.warn('[community] muteAuthor error:', e);
  }
}

export async function unmuteAuthor(authorLabel: string): Promise<void> {
  try {
    const clean = cleanAuthorLabel(authorLabel);
    const current = await readLocalMuted();
    await writeLocalMuted(current.filter((a) => a !== clean));
    if (await hasSyncableCommunitySession()) {
      const { error } = await (supabase.rpc as any)('unmute_community_author', {
        p_author: clean,
      });
      if (error) {
        console.warn('[community] unmuteAuthor rpc error:', error.message);
      }
    }
  } catch (e) {
    console.warn('[community] unmuteAuthor error:', e);
  }
}

export async function getHiddenPostIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_HIDDEN_POSTS);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function hidePost(postId: string): Promise<void> {
  try {
    const current = await getHiddenPostIds();
    if (!current.includes(postId)) {
      current.push(postId);
      await AsyncStorage.setItem(STORAGE_HIDDEN_POSTS, JSON.stringify(current));
    }
  } catch (e) {
    console.warn('[community] hidePost error:', e);
  }
}

export async function reportPost(
  postId: string,
  authorLabel: string,
  reason: string,
  bodySnippet: string
): Promise<boolean> {
  try {
    // 1. Ocultar localmente de inmediato para que el usuario reportador no lo vea más
    await hidePost(postId);

    // 2. Registrar evento en user_events para moderación en backend
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData?.session?.user?.id;

    await (supabase.from('user_events') as any).insert({
      user_id: userId ?? null,
      event_name: 'post_reported',
      event_metadata: {
        post_id: postId,
        author_label: authorLabel,
        reason,
        body_snippet: bodySnippet.slice(0, 100),
        reported_at: new Date().toISOString(),
      },
    });

    return true;
  } catch (err) {
    console.warn('[community] reportPost error:', err);
    return true; // Éxito local de todos modos
  }
}

export interface LeaderboardUser {
  rank_num: number;
  user_id: string;
  username: string;
  display_name: string;
  is_custom_username: boolean;
  trust_score: number;
  community_role: string;
  created_at: string;
  community_last_seen_at?: string | null;
  total_count: number;
  sector_name?: string | null;
  avatar_url?: string | null;
}

export async function fetchCommunityLeaderboard(
  limit = 25,
  offset = 0,
  roleFilter = 'community'
): Promise<{ ok: true; leaderboard: LeaderboardUser[]; total: number } | { ok: false; error: string }> {
  try {
    const { data, error } = await (supabase.rpc as any)('get_community_leaderboard', {
      p_limit: limit,
      p_offset: offset,
      p_role_filter: roleFilter,
    });

    if (error) {
      console.warn('[community] get_community_leaderboard error:', error.message);
      return { ok: false, error: error.message };
    }

    const rows = (data ?? []) as Record<string, unknown>[];
    const leaderboard: LeaderboardUser[] = rows.map((r) => ({
      rank_num: Number(r.rank_num ?? 0),
      user_id: String(r.user_id ?? ''),
      username: String(r.username ?? ''),
      display_name: String(r.display_name ?? 'Vecino'),
      is_custom_username: Boolean(r.is_custom_username),
      trust_score: Number(r.trust_score ?? 50),
      community_role: String(r.community_role ?? 'user'),
      created_at: String(r.created_at ?? ''),
      community_last_seen_at: typeof r.community_last_seen_at === 'string' ? r.community_last_seen_at : null,
      total_count: Number(r.total_count ?? 0),
      sector_name:
        typeof r.sector_name === 'string' && r.sector_name.trim()
          ? r.sector_name.trim()
          : typeof r.sec_name === 'string' && r.sec_name.trim()
          ? r.sec_name.trim()
          : null,
      avatar_url: typeof r.avatar_url === 'string' && r.avatar_url.trim() ? r.avatar_url.trim() : null,
    }));

    const total = leaderboard[0]?.total_count ?? leaderboard.length;
    return { ok: true, leaderboard, total };
  } catch (err: any) {
    console.warn('[community] fetchCommunityLeaderboard catch:', err);
    return { ok: false, error: err?.message || 'Error al obtener el ranking' };
  }
}

// ---------------------------------------------------------------------------
// Sistema de Referidos Comunitarios & Misiones
// ---------------------------------------------------------------------------

export const STORAGE_PENDING_REFERRER = '@luzrd_pending_referrer';

export interface ReferralStats {
  username: string | null;
  referral_code: string;
  referral_link: string;
  total_registered: number;
  total_verified: number;
  points_earned: number;
  bonus_5_unlocked: boolean;
}

/**
 * Guarda localmente el código de referido pendiente recibido de un enlace profundo o invitación.
 */
export async function savePendingReferrer(code: string): Promise<void> {
  try {
    const clean = (code || '').trim().replace(/^@+/g, '').toLowerCase();
    if (clean && !isPlaceholderCommunityUsername(clean)) {
      await AsyncStorage.setItem(STORAGE_PENDING_REFERRER, clean);
    }
  } catch (err) {
    console.warn('[community] savePendingReferrer error:', err);
  }
}

/**
 * Obtiene el código de referido pendiente guardado localmente.
 */
export async function getPendingReferrer(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(STORAGE_PENDING_REFERRER);
  } catch {
    return null;
  }
}

/**
 * Limpia el código de referido pendiente una vez procesado.
 */
export async function clearPendingReferrer(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_PENDING_REFERRER);
  } catch {}
}

/**
 * Registra al usuario actual como referido del referente indicado (anti-fraude por hardware_id).
 */
export async function recordUserReferral(
  referrerCode: string,
  deviceHash?: string
): Promise<{ ok: boolean; referrer_username?: string; error?: string }> {
  try {
    const cleanCode = (referrerCode || '').trim().replace(/^@/, '');
    if (!cleanCode) return { ok: false, error: 'Código inválido' };

    const { data, error } = await (supabase.rpc as any)('record_user_referral', {
      p_referrer_code: cleanCode,
      p_device_hash: deviceHash || null,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    if (data && data.ok) {
      await clearPendingReferrer();
      return { ok: true, referrer_username: data.referrer_username };
    }

    return { ok: false, error: data?.error || 'No se pudo vincular el referido' };
  } catch (err: any) {
    console.warn('[community] recordUserReferral catch:', err);
    return { ok: false, error: err?.message || 'Error de red' };
  }
}

/**
 * Procesa el referido pendiente si existe en almacenamiento local tras iniciar sesión.
 */
export async function processPendingReferralIfAny(deviceHash?: string): Promise<void> {
  try {
    const pending = await getPendingReferrer();
    if (!pending) return;

    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.user) return;

    await recordUserReferral(pending, deviceHash);
  } catch (err) {
    console.warn('[community] processPendingReferralIfAny catch:', err);
  }
}

/**
 * Verifica si el usuario actual fue referido y otorga los puntos al referente al confirmar el primer estado de luz.
 */
export async function checkAndRewardReferralOnReport(userId: string): Promise<void> {
  try {
    if (!userId) return;
    await (supabase.rpc as any)('check_and_reward_referral_on_report', {
      p_user_id: userId,
    });
  } catch (err) {
    // Silencioso en background para no interrumpir el reporte
    if (__DEV__) console.warn('[community] checkAndRewardReferralOnReport error:', err);
  }
}

/**
 * Obtiene las estadísticas de referidos del usuario actual para la pestaña de Misiones.
 */
export async function getMyReferralStats(): Promise<{ ok: true; stats: ReferralStats } | { ok: false; error: string }> {
  try {
    const { data, error } = await (supabase.rpc as any)('get_my_referral_stats');
    if (error) {
      return { ok: false, error: error.message };
    }

    const code = (data?.referral_code || '').replace(/^@/, '');
    const link = code
      ? buildReferralPlayStoreUrl(code)
      : 'https://play.google.com/store/apps/details?id=com.nathan.luzrd';

    const stats: ReferralStats = {
      username: data?.username || null,
      referral_code: code,
      referral_link: link,
      total_registered: Number(data?.total_registered ?? 0),
      total_verified: Number(data?.total_verified ?? 0),
      points_earned: Number(data?.points_earned ?? 0),
      bonus_5_unlocked: Boolean(data?.bonus_5_unlocked),
    };

    return { ok: true, stats };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Error al obtener estadísticas de referidos' };
  }
}
