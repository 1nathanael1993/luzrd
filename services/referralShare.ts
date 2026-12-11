import { Share } from 'react-native';
import { getMyReferralStats } from '@/services/community';
import { buildReferralPlayStoreUrl, PLAY_STORE_PACKAGE } from '@/services/referralAttribution';

export const REFERRAL_POINTS_PER_NEIGHBOR = 15;
export const REFERRAL_WELCOME_POINTS = 5;

const GENERIC_PLAY_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`;

let cachedLink: string | null = null;

export function referralInviteMessage(link: string): string {
  return (
    `⚡ ¡Baja LuzRD con mi enlace!\n\n` +
    `Instálala desde Google Play y, cuando reportes la luz en tu casa (con GPS), ` +
    `los dos sumamos puntos.\n\n` +
    link
  );
}

/** Enlace de Play Store con el código fijo del usuario (no depende del apodo). */
export async function getMyReferralLink(): Promise<string> {
  const res = await getMyReferralStats();
  if (res.ok && res.stats.referral_code) {
    cachedLink = buildReferralPlayStoreUrl(res.stats.referral_code);
    return cachedLink;
  }
  return cachedLink ?? GENERIC_PLAY_URL;
}

export async function shareReferralInvite(): Promise<void> {
  const link = await getMyReferralLink();
  try {
    await Share.share({
      message: referralInviteMessage(link),
      title: 'LuzRD - Invita a tus vecinos',
    });
  } catch {
    // cancelado
  }
}
