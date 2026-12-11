import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';
import {
  ensureCommunitySession,
  getMyCommunityProfile,
  autoApplySavedNicknameIfEligible,
  type CommunityProfile,
} from './community';
import { beginOAuthGate, endOAuthGate } from './oauthGate';
import { ensureAppSession, settleIdentityAfterLogin } from './sessionReady';

WebBrowser.maybeCompleteAuthSession();

export interface GoogleAuthResult {
  ok: boolean;
  error?: string;
  profile?: CommunityProfile;
}

/**
 * Redirect nativo sin ruta de Expo Router (`/auth/callback` sacaba de Comunidad
 * y a veces dejaba el stack en Inicio). `oauth` lo captura openAuthSessionAsync
 * y, si el intent llega al router, `app/oauth.tsx` hace `back()`.
 */
const NATIVE_OAUTH_REDIRECT = 'luzrdapp://oauth';
const WEB_OAUTH_REDIRECT = 'https://luzrd.com/auth/complete';

export function isExpoGo(): boolean {
  return (
    Constants.appOwnership === 'expo' ||
    Constants.executionEnvironment === 'storeClient'
  );
}

export function isOAuthCallbackUrl(url: string): boolean {
  if (!url) return false;
  const hasAuthPayload =
    url.includes('code=') || url.includes('access_token=') || url.includes('error=');
  if (!hasAuthPayload) return false;
  return (
    url.startsWith('https://luzrd.com/auth/complete') ||
    url.startsWith('https://luzrd.com/auth/callback') ||
    url.startsWith('https://luzrd.com/?') ||
    url.startsWith('https://luzrd.com?') ||
    url.startsWith('luzrdapp://oauth') ||
    url.startsWith('luzrdapp://auth/callback') ||
    url.startsWith('luzrdapp://') ||
    url.startsWith('exp://')
  );
}

function extractParams(url: string): {
  code?: string;
  accessToken?: string;
  refreshToken?: string;
  error?: string;
} {
  const parsed = Linking.parse(url);
  const qCode = typeof parsed.queryParams?.code === 'string' ? parsed.queryParams.code : undefined;
  const qError = typeof parsed.queryParams?.error === 'string' ? parsed.queryParams.error : undefined;

  let accessToken =
    typeof parsed.queryParams?.access_token === 'string' ? parsed.queryParams.access_token : undefined;
  let refreshToken =
    typeof parsed.queryParams?.refresh_token === 'string' ? parsed.queryParams.refresh_token : undefined;
  let hashCode: string | undefined;

  const hashIdx = url.indexOf('#');
  if (hashIdx !== -1) {
    const hash = url.substring(hashIdx + 1);
    for (const pair of hash.split('&')) {
      const [k, v] = pair.split('=');
      if (!k || !v) continue;
      const decodedKey = decodeURIComponent(k);
      const decodedVal = decodeURIComponent(v);
      if (decodedKey === 'access_token') accessToken = decodedVal;
      if (decodedKey === 'refresh_token') refreshToken = decodedVal;
      if (decodedKey === 'code') hashCode = decodedVal;
    }
  }

  return {
    code: qCode || hashCode,
    accessToken,
    refreshToken,
    error: qError,
  };
}

async function applySessionFromRedirect(url: string): Promise<{ ok: boolean; error?: string }> {
  const { code, accessToken, refreshToken, error: urlError } = extractParams(url);

  if (urlError) {
    return { ok: false, error: urlError };
  }

  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  return {
    ok: false,
    error: 'Google autorizó, pero no devolvió la sesión a la app.',
  };
}

export async function completeOAuthFromUrl(url: string): Promise<GoogleAuthResult> {
  const applied = await applySessionFromRedirect(url);
  if (!applied.ok) {
    const { data } = await supabase.auth.getSession();
    if (data.session && isUserGoogleAuthenticated(data.session.user)) {
      await settleIdentityAfterLogin(data.session.user.id);
      const profile = await autoApplySavedNicknameIfEligible();
      return { ok: true, profile };
    }
    return { ok: false, error: applied.error };
  }

  await settleGoogleIdentity();
  await ensureCommunitySession();
  const profile = await autoApplySavedNicknameIfEligible();
  return { ok: true, profile };
}

async function settleGoogleIdentity() {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user?.id;
  if (userId) {
    await settleIdentityAfterLogin(userId);
  }
}

async function getGoogleAuthUrl(redirectTo: string): Promise<{ ok: true; authUrl: string } | { ok: false; error: string }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const currentUser = sessionData?.session?.user;

  if (currentUser?.is_anonymous) {
    const { data, error } = await supabase.auth.linkIdentity({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });

    if (!error && data?.url) {
      return { ok: true, authUrl: data.url };
    }
    if (error) {
      console.log('[googleAuth] linkIdentity note (falling back to oauth):', error.message);
    }
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });

  if (error || !data?.url) {
    return { ok: false, error: error?.message || 'No se pudo iniciar la sesión con Google.' };
  }
  return { ok: true, authUrl: data.url };
}

/** Expo Go: open Google inside an in-app WebView and intercept the HTTPS return. */
export async function prepareGoogleOAuth(): Promise<{ ok: true; authUrl: string } | { ok: false; error: string }> {
  return getGoogleAuthUrl(WEB_OAUTH_REDIRECT);
}

/**
 * Installed APK: Custom Tabs + app scheme.
 * Do not use this from Expo Go — the Play Store build steals luzrdapp://.
 */
export async function signInOrLinkWithGoogle(): Promise<GoogleAuthResult> {
  beginOAuthGate();
  try {
    const prepared = await getGoogleAuthUrl(NATIVE_OAUTH_REDIRECT);
    if (!prepared.ok) {
      endOAuthGate(2_000);
      return prepared;
    }

    console.log('[googleAuth] Opening auth session', NATIVE_OAUTH_REDIRECT);

    try {
      await WebBrowser.warmUpAsync();
    } catch {
      // ignore
    }

    const result = await WebBrowser.openAuthSessionAsync(prepared.authUrl, NATIVE_OAUTH_REDIRECT, {
      showInRecents: false,
    });

    try {
      await WebBrowser.coolDownAsync();
    } catch {
      // ignore
    }

    if (result.type !== 'success' || !result.url) {
      endOAuthGate(2_000);
      return { ok: false, error: 'Inicio de sesión cancelado.' };
    }

    const authResult = await completeOAuthFromUrl(result.url);
    // Evita que un “blip” de WiFi al cerrar Custom Tabs dispare aviso de apagón.
    await import('./backgroundOutageDetector')
      .then((m) => m.resyncDetectorSensorsQuiet())
      .catch(() => {});
    endOAuthGate();
    return authResult;
  } catch (err: any) {
    endOAuthGate(2_000);
    console.warn('[googleAuth] catch error:', err);
    return { ok: false, error: err?.message || 'Ocurrió un error inesperado al conectar con Google.' };
  }
}

export const signInGoogle = signInOrLinkWithGoogle;

export async function signOutCommunity(): Promise<void> {
  try {
    await supabase.auth.signOut();
    await ensureAppSession();
  } catch (err) {
    console.warn('[googleAuth] signOut error:', err);
  }
}

export function isUserGoogleAuthenticated(user: any): boolean {
  if (!user) return false;
  if (user.is_anonymous === true) return false;
  const provider = user.app_metadata?.provider;
  if (provider === 'google') return true;
  if (Array.isArray(user.identities) && user.identities.some((i: any) => i.provider === 'google')) {
    return true;
  }
  return Boolean(user.email);
}
