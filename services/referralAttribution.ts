import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';

export const PLAY_STORE_PACKAGE = 'com.nathan.luzrd';
const PLAY_REF_READ_KEY = '@luzrd_play_install_referrer_read';

export function cleanReferralCode(raw: string): string {
  return (raw || '').trim().replace(/^@+/g, '').toLowerCase();
}

function isUsableReferralCode(code: string): boolean {
  if (!/^[a-z0-9_]{3,36}$/.test(code)) return false;
  if (code === 'comunidad' || code === 'vecino') return false;
  if (code.startsWith('vecino_')) return false;
  return true;
}

/** Enlace de Play Store con referrer. Al instalar, Android nos lo devuelve. */
export function buildReferralPlayStoreUrl(code: string): string {
  const clean = cleanReferralCode(code);
  const referrer = `utm_source=luzrd&utm_medium=referral&utm_content=${encodeURIComponent(clean)}`;
  return `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}&referrer=${encodeURIComponent(referrer)}`;
}

export function extractReferralCodeFromReferrer(raw: string | null | undefined): string | null {
  if (!raw) return null;

  let decoded = raw.trim();
  for (let i = 0; i < 2; i += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      break;
    }
  }
  decoded = decoded.replace(/^referrer=/i, '');

  try {
    if (decoded.includes('://')) {
      const url = new URL(decoded);
      const nested =
        url.searchParams.get('utm_content') ||
        url.searchParams.get('ref') ||
        url.searchParams.get('referral') ||
        url.searchParams.get('r');
      if (nested) {
        const clean = cleanReferralCode(nested);
        return isUsableReferralCode(clean) ? clean : null;
      }
      const wrapped = url.searchParams.get('referrer');
      if (wrapped) return extractReferralCodeFromReferrer(wrapped);
    }
  } catch {
    // no era URL
  }

  const params = new URLSearchParams(decoded);
  const fromQuery =
    params.get('utm_content') ||
    params.get('ref') ||
    params.get('luzrd_ref') ||
    params.get('referral');
  if (fromQuery) {
    const clean = cleanReferralCode(fromQuery);
    return isUsableReferralCode(clean) ? clean : null;
  }

  const plain = cleanReferralCode(decoded);
  return isUsableReferralCode(plain) ? plain : null;
}

/** Primera apertura tras instalar desde Play Store. En Expo Go no hay referrer. */
export async function readPlayInstallReferralCode(): Promise<string | null> {
  if (Platform.OS !== 'android') return null;
  try {
    const already = await AsyncStorage.getItem(PLAY_REF_READ_KEY);
    if (already === '1') return null;

    const raw = await Application.getInstallReferrerAsync();
    // Si Play aún no devolvió nada, no marcar como leído: reintentar en la próxima apertura.
    if (!raw || !String(raw).trim()) {
      return null;
    }

    await AsyncStorage.setItem(PLAY_REF_READ_KEY, '1');
    return extractReferralCodeFromReferrer(raw);
  } catch {
    return null;
  }
}
