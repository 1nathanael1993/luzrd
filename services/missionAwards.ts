import { DeviceEventEmitter } from 'react-native';
import { supabase } from '@/lib/supabase';

export const MISSION_AWARDED_EVENT = 'luzrd_mission_awarded';

export type MissionKey =
  | 'outage_confirm'
  | 'restore_confirm'
  | 'sector_voice'
  | 'contradiction'
  | 'google'
  | 'username'
  | 'community_join'
  | 'referral_verified'
  | 'referral_welcome'
  | 'referral_leader_bonus';

export const COMMUNITY_JOIN_POINTS = 3;

export interface MissionAward {
  id: string;
  mission_key: MissionKey | string;
  points: number;
  new_trust_score: number;
  /** Premios que aún esperan mostrarse tras este. */
  pending?: number;
}

export interface MissionProgress {
  trust_score: number;
  google_done: boolean;
  username_done: boolean;
  outage_done_12h: boolean;
  restore_done_12h: boolean;
  chat_done_today: boolean;
  community_done: boolean;
  referrals_verified: number;
  my_rank: number | null;
  leaderboard_total: number;
  on_leaderboard: boolean;
  community_role: string;
}

export function missionCopy(key: string, points: number): { title: string; message: string } {
  switch (key) {
    case 'outage_confirm':
      return {
        title: 'Apagón confirmado',
        message: `Sumaste +${points} puntos por tu primera confirmación de hoy. Si se va otra vez, el mapa lo registra igual.`,
      };
    case 'restore_confirm':
      return {
        title: 'Retorno confirmado',
        message: `Sumaste +${points} puntos por avisar que volvió la luz. Si se va otra vez, el mapa lo cuenta igual.`,
      };
    case 'sector_voice':
      return {
        title: 'Voz de tu sector',
        message: `Sumaste +${points} puntos por tu primera publicación de hoy.`,
      };
    case 'contradiction':
      return {
        title: 'Ajuste de confianza',
        message: 'Se ajustaron puntos de confianza por un abuso de reportes.',
      };
    case 'google':
      return {
        title: 'Cuenta Google vinculada',
        message: `Sumaste +${points} puntos. Tus puntos quedan respaldados en la nube.`,
      };
    case 'username':
      return {
        title: 'Apodo registrado',
        message: `Sumaste +${points} puntos por elegir cómo te ven tus vecinos.`,
      };
    case 'community_join':
      return {
        title: 'Bienvenido a la comunidad',
        message: `Sumaste +${points} puntos por unirte al grupo de LuzRD.`,
      };
    case 'referral_verified':
      return {
        title: '¡Tu vecino ya está reportando!',
        message: `Un vecino que invitaste confirmó su primer reporte. Sumaste +${points} puntos.`,
      };
    case 'referral_welcome':
      return {
        title: 'Bono de bienvenida',
        message: `Llegaste por invitación de un vecino y ya reportaste. Sumaste +${points} puntos.`,
      };
    case 'referral_leader_bonus':
      return {
        title: '¡Líder de Circuito!',
        message: `Ya tienes 5 vecinos activos. Sumaste +${points} puntos extra.`,
      };
    default:
      return {
        title: points < 0 ? 'Ajuste de confianza' : 'Misión cumplida',
        message:
          points < 0
            ? `Se ajustaron ${points} puntos de confianza.`
            : `Sumaste +${points} puntos de confianza.`,
      };
  }
}

export function emitMissionAward(award: MissionAward) {
  DeviceEventEmitter.emit(MISSION_AWARDED_EVENT, award);
  DeviceEventEmitter.emit('trust_should_refresh');
}

function parseAward(data: unknown): MissionAward | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Record<string, unknown>;
  if (raw.ok !== true) return null;
  if (typeof raw.points !== 'number' || typeof raw.id !== 'string') return null;
  return {
    id: raw.id,
    mission_key: String(raw.mission_key ?? ''),
    points: raw.points,
    new_trust_score:
      typeof raw.new_trust_score === 'number' ? raw.new_trust_score : 50,
    pending: typeof raw.pending === 'number' ? raw.pending : 0,
  };
}

/** Siguiente premio sin ver (incluye referidos ganados con la app cerrada). Lo marca como visto. */
export async function claimNextMissionAward(): Promise<MissionAward | null> {
  try {
    const { data, error } = await (supabase.rpc as any)('claim_next_mission_award');
    if (error) return null;
    return parseAward(data);
  } catch {
    return null;
  }
}

let lastEmittedAwardId: string | null = null;
let claimInFlight: Promise<MissionAward | null> | null = null;

export async function notifyRecentMissionAward(): Promise<MissionAward | null> {
  if (claimInFlight) return claimInFlight;
  claimInFlight = (async () => {
    const award = await claimNextMissionAward();
    if (!award || award.id === lastEmittedAwardId) return null;
    lastEmittedAwardId = award.id;
    emitMissionAward(award);
    return award;
  })();
  try {
    return await claimInFlight;
  } finally {
    claimInFlight = null;
  }
}

/** +3 una sola vez al tocar "Unirme" al grupo de WhatsApp. */
export async function claimCommunityJoinMission(): Promise<MissionAward | null> {
  try {
    const { data, error } = await (supabase.rpc as any)('claim_community_join_mission');
    if (error) return null;
    const award = parseAward(data);
    if (award && award.id !== lastEmittedAwardId) {
      lastEmittedAwardId = award.id;
      emitMissionAward(award);
    }
    return award;
  } catch {
    return null;
  }
}

export async function fetchMyMissionProgress(): Promise<MissionProgress | null> {
  try {
    const { data, error } = await (supabase.rpc as any)('get_my_mission_progress');
    if (error || !data || typeof data !== 'object') return null;
    const raw = data as Record<string, unknown>;
    if (raw.ok !== true) return null;
    return {
      trust_score: typeof raw.trust_score === 'number' ? raw.trust_score : 50,
      google_done: raw.google_done === true,
      username_done: raw.username_done === true,
      outage_done_12h: raw.outage_done_12h === true,
      restore_done_12h: raw.restore_done_12h === true,
      chat_done_today: raw.chat_done_today === true,
      community_done: raw.community_done === true,
      referrals_verified:
        typeof raw.referrals_verified === 'number' ? raw.referrals_verified : 0,
      my_rank: typeof raw.my_rank === 'number' ? raw.my_rank : null,
      leaderboard_total:
        typeof raw.leaderboard_total === 'number' ? raw.leaderboard_total : 0,
      on_leaderboard: raw.on_leaderboard === true,
      community_role: typeof raw.community_role === 'string' ? raw.community_role : 'user',
    };
  } catch {
    return null;
  }
}
