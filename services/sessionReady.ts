import { DeviceEventEmitter } from 'react-native';
import { supabase } from '@/lib/supabase';
import { getHardwareId } from '@/lib/hardwareIdentity';

/** Hay sesión usable (anónima o con cuenta). La cola puede enviar. */
export const SESSION_READY_EVENT = 'luzrd_session_ready';

/** Hardware ya migró al user_id actual. El récord mensual es el correcto. */
export const IDENTITY_SETTLED_EVENT = 'luzrd_identity_settled';

const AUTH_TIMEOUT_MS = 6_000;
const SESSION_TIMEOUT_MS = 4_000;

let inflight: Promise<{ id: string } | null> | null = null;
let lastUserId: string | null = null;
let authListenerStarted = false;
const hardwareSyncedFor = new Set<string>();

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`[timeout] ${label} > ${ms}ms`)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

export async function getCachedSessionUserId(): Promise<string | null> {
  try {
    const { data } = await withTimeout(
      supabase.auth.getSession(),
      SESSION_TIMEOUT_MS,
      'getSession',
    );
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function syncHardwareIdentity(userId: string): Promise<boolean> {
  if (hardwareSyncedFor.has(userId)) return true;
  try {
    const deviceHash = await getHardwareId();
    const { error } = (await withTimeout(
      (supabase.rpc as any)('sync_user_by_hardware', {
        p_device_hash: deviceHash,
        p_new_user_id: userId,
      }),
      AUTH_TIMEOUT_MS,
      'sync_user_by_hardware',
    )) as { error: { message: string } | null };
    if (error) {
      console.warn('[sessionReady] hardware sync:', error.message);
      await (supabase.from('profiles') as any).upsert(
        { id: userId, username: `user_${userId.slice(0, 8)}`, trust_score: 50 },
        { onConflict: 'id', ignoreDuplicates: true },
      );
      return false;
    }
    hardwareSyncedFor.add(userId);
    return true;
  } catch (err) {
    console.warn('[sessionReady] hardware sync failed:', err);
    return false;
  }
}

function emitSessionReady(userId: string) {
  lastUserId = userId;
  DeviceEventEmitter.emit(SESSION_READY_EVENT, { userId });
}

function emitIdentitySettled(userId: string) {
  DeviceEventEmitter.emit(IDENTITY_SETTLED_EVENT, { userId });
}

/**
 * Una sola fuente de sesión: reutiliza la actual o crea anónima.
 * Varios callers (reporte, layout, ranking) comparten la misma promesa.
 */
export async function ensureAppSession(): Promise<{ id: string } | null> {
  startSessionAuthListener();
  if (inflight) return inflight;
  inflight = (async () => {
    const existing = await getCachedSessionUserId();
    if (existing) {
      emitSessionReady(existing);
      // No bloquear reportes por RPC de identidad: con señal floja se colgaba
      // el botón 20s+ y parecía que no se enviaba sin red.
      void syncHardwareIdentity(existing).then((ok) => {
        if (ok) emitIdentitySettled(existing);
      });
      return { id: existing };
    }

    try {
      const { data, error } = await withTimeout(
        supabase.auth.signInAnonymously(),
        AUTH_TIMEOUT_MS,
        'signInAnonymously',
      );
      if (error) {
        console.warn('[sessionReady] anonymous sign-in:', error.message);
      }
      const user = data?.user;
      if (!user) return null;
      emitSessionReady(user.id);
      void syncHardwareIdentity(user.id).then((ok) => {
        if (ok) emitIdentitySettled(user.id);
      });
      return { id: user.id };
    } catch (err) {
      console.warn('[sessionReady] ensure failed:', err);
      return null;
    }
  })();

  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

/**
 * Tras login con Google: el user_id puede cambiar.
 * Re-sincroniza hardware para que horas y reportes sigan al mismo teléfono.
 */
export async function settleIdentityAfterLogin(userId: string): Promise<void> {
  hardwareSyncedFor.delete(userId);
  if (lastUserId && lastUserId !== userId) {
    hardwareSyncedFor.delete(lastUserId);
  }
  emitSessionReady(userId);
  const ok = await syncHardwareIdentity(userId);
  if (ok) emitIdentitySettled(userId);
}

export function startSessionAuthListener() {
  if (authListenerStarted) return;
  authListenerStarted = true;

  supabase.auth.onAuthStateChange((event, session) => {
    const userId = session?.user?.id;
    if (!userId) return;

    if (event !== 'SIGNED_IN' && event !== 'USER_UPDATED') return;

    const identityChanged = lastUserId != null && lastUserId !== userId;
    emitSessionReady(userId);

    if (identityChanged) {
      hardwareSyncedFor.delete(userId);
      void syncHardwareIdentity(userId).then((ok) => {
        if (ok) emitIdentitySettled(userId);
      });
    }
  });
}
