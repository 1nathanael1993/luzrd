import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';

export const MI_ZONA_WIDGET_NAME = 'MiZona';
export const MI_ZONA_SNAPSHOT_KEY = 'luzrd_mi_zona_widget_v1';

export type WidgetZoneKind =
  | 'loading'
  | 'stable'
  | 'pending'
  | 'active'
  | 'unstable'
  | 'conflict'
  | 'resolving'
  | 'restored'
  | 'local_has_power'
  | 'unknown';

export type WidgetActionIntent = 'SIN_LUZ' | 'CON_LUZ';

export interface MiZonaWidgetSnapshot {
  version: 1;
  updatedAt: number;
  kind: WidgetZoneKind;
  title: string;
  subtitle: string;
  zoneLabel: string;
  actionIntent: WidgetActionIntent;
  actionLabel: string;
  h3Index: string | null;
  hasOwnOpenSin: boolean;
  isReporter: boolean;
}

type Hex = `#${string}`;

export interface MiZonaWidgetVisuals {
  accent: Hex;
  accentSoft: Hex;
  statusDot: Hex;
  buttonBg: Hex;
  buttonFg: Hex;
  cardBg: Hex;
}

const DEFAULT_SNAPSHOT: MiZonaWidgetSnapshot = {
  version: 1,
  updatedAt: 0,
  kind: 'unknown',
  title: 'Abre LuzRD',
  subtitle: 'Así el widget sigue tu zona al día.',
  zoneLabel: 'Mi zona',
  actionIntent: 'SIN_LUZ',
  actionLabel: '¡SE FUE!',
  h3Index: null,
  hasOwnOpenSin: false,
  isReporter: false,
};

const KIND_COPY: Record<
  WidgetZoneKind,
  { title: string; subtitle: string }
> = {
  loading: {
    title: 'Sincronizando…',
    subtitle: 'Consultando estado de la zona.',
  },
  stable: {
    title: 'Servicio normal',
    subtitle: 'Sin reportes de avería en el sector.',
  },
  pending: {
    title: 'Reporte pendiente',
    subtitle: 'Un vecino reportó corte. Esperando confirmación.',
  },
  active: {
    title: 'Apagón confirmado',
    subtitle: 'Múltiples reportes confirman corte en la zona.',
  },
  unstable: {
    title: 'Servicio inestable',
    subtitle: 'Se reporta fluctuación o vaivén de energía.',
  },
  conflict: {
    title: 'Reportes divididos',
    subtitle: 'Hay reportes contradictorios en el sector.',
  },
  resolving: {
    title: 'Restableciendo servicio',
    subtitle: 'Vecinos reportan que la luz comenzó a regresar.',
  },
  restored: {
    title: 'Servicio restablecido',
    subtitle: 'Se confirmó el regreso de la electricidad.',
  },
  local_has_power: {
    title: 'Servicio presente',
    subtitle: 'Confirmaste servicio; otros sectores cercanos verifican.',
  },
  unknown: {
    title: 'LuzRD · Mi zona',
    subtitle: 'Abre la app para sincronizar el estado.',
  },
};

export function visualsForKind(kind: WidgetZoneKind): MiZonaWidgetVisuals {
  switch (kind) {
    case 'active':
      return {
        accent: '#ef4444',
        accentSoft: '#7f1d1d',
        statusDot: '#f87171',
        buttonBg: '#064e3b',
        buttonFg: '#6ee7b7',
        cardBg: '#0f172a',
      };
    case 'pending':
      return {
        accent: '#0ea5e9',
        accentSoft: '#0c4a6e',
        statusDot: '#38bdf8',
        buttonBg: '#e11d48',
        buttonFg: '#ffffff',
        cardBg: '#0f172a',
      };
    case 'unstable':
    case 'conflict':
      return {
        accent: '#f59e0b',
        accentSoft: '#78350f',
        statusDot: '#fbbf24',
        buttonBg: '#e11d48',
        buttonFg: '#ffffff',
        cardBg: '#0f172a',
      };
    case 'resolving':
      return {
        accent: '#3b82f6',
        accentSoft: '#1e3a8a',
        statusDot: '#60a5fa',
        buttonBg: '#064e3b',
        buttonFg: '#6ee7b7',
        cardBg: '#0f172a',
      };
    case 'restored':
    case 'local_has_power':
    case 'stable':
      return {
        accent: '#10b981',
        accentSoft: '#064e3b',
        statusDot: '#34d399',
        buttonBg: '#e11d48',
        buttonFg: '#ffffff',
        cardBg: '#0f172a',
      };
    default:
      return {
        accent: '#64748b',
        accentSoft: '#1e293b',
        statusDot: '#94a3b8',
        buttonBg: '#e11d48',
        buttonFg: '#ffffff',
        cardBg: '#0f172a',
      };
  }
}

export function deriveWidgetAction(input: {
  kind: WidgetZoneKind;
  hasOwnOpenSin: boolean;
  isReporter: boolean;
}): { intent: WidgetActionIntent; label: string } {
  if (input.hasOwnOpenSin || input.isReporter) {
    return { intent: 'CON_LUZ', label: '¡VOLVIÓ!' };
  }

  if (
    input.kind === 'active' ||
    input.kind === 'resolving' ||
    input.kind === 'conflict' ||
    input.kind === 'local_has_power'
  ) {
    return { intent: 'CON_LUZ', label: '¡VOLVIÓ!' };
  }

  if (input.kind === 'pending') {
    return { intent: 'SIN_LUZ', label: 'CONFIRMAR' };
  }

  if (input.kind === 'unstable') {
    return { intent: 'SIN_LUZ', label: '¡SE FUE!' };
  }

  if (input.kind === 'restored') {
    return { intent: 'SIN_LUZ', label: 'OTRA VEZ' };
  }

  return { intent: 'SIN_LUZ', label: '¡SE FUE!' };
}

export function formatWidgetAgo(updatedAt: number): string {
  if (!updatedAt) return 'sin datos';
  const mins = Math.floor((Date.now() - updatedAt) / 60_000);
  if (mins < 1) return 'ahora';
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

export function buildMiZonaSnapshot(input: {
  kind: WidgetZoneKind;
  hasOwnOpenSin: boolean;
  isReporter: boolean;
  h3Index: string | null;
  zoneLabel?: string | null;
  titleOverride?: string | null;
  subtitleOverride?: string | null;
}): MiZonaWidgetSnapshot {
  const copy = KIND_COPY[input.kind] ?? KIND_COPY.unknown;
  const action = deriveWidgetAction(input);
  return {
    version: 1,
    updatedAt: Date.now(),
    kind: input.kind,
    title: input.titleOverride?.trim() || copy.title,
    subtitle: input.subtitleOverride?.trim() || copy.subtitle,
    zoneLabel: input.zoneLabel?.trim() || 'Mi zona',
    actionIntent: action.intent,
    actionLabel: action.label,
    h3Index: input.h3Index,
    hasOwnOpenSin: input.hasOwnOpenSin,
    isReporter: input.isReporter,
  };
}

export async function readMiZonaSnapshot(): Promise<MiZonaWidgetSnapshot> {
  try {
    const raw = await AsyncStorage.getItem(MI_ZONA_SNAPSHOT_KEY);
    if (!raw) return { ...DEFAULT_SNAPSHOT };
    const parsed = JSON.parse(raw) as MiZonaWidgetSnapshot;
    if (parsed?.version !== 1) return { ...DEFAULT_SNAPSHOT };
    return { ...DEFAULT_SNAPSHOT, ...parsed };
  } catch {
    return { ...DEFAULT_SNAPSHOT };
  }
}

export async function writeMiZonaSnapshot(
  snapshot: MiZonaWidgetSnapshot,
): Promise<void> {
  await AsyncStorage.setItem(MI_ZONA_SNAPSHOT_KEY, JSON.stringify(snapshot));
}

function kindFromGridStatus(
  status: string | null | undefined,
  sin: number,
  con: number,
): WidgetZoneKind {
  const s = (status ?? 'STABLE').toUpperCase();
  if (s === 'UNSTABLE') return 'unstable';
  if (s === 'SERVICE_CONFLICT') return 'conflict';
  if (s === 'RESOLVING') return 'resolving';
  if (s === 'ACTIVE' || s === 'OUTAGE') return 'active';
  if (s === 'RESTORED' && sin === 0 && con === 0) return 'restored';
  if (sin > 0 && con === 0 && s !== 'ACTIVE' && s !== 'OUTAGE') return 'pending';
  if (sin > 0 && con > 0 && sin > con) return 'resolving';
  return 'stable';
}

/**
 * Refresco ligero desde Supabase (headless / AppState / WIDGET_UPDATE).
 * Conserva flags personales del snapshot (reporter / open SIN).
 */
export async function refreshMiZonaSnapshotFromServer(): Promise<MiZonaWidgetSnapshot> {
  const prev = await readMiZonaSnapshot();
  if (!prev.h3Index) return prev;

  try {
    const { data, error } = await (supabase.rpc as any)('get_user_grid_cell', {
      p_h3_index: prev.h3Index,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return prev;

    const sin = Number(row.sin_luz_count ?? 0);
    const con = Number(row.con_luz_count ?? 0);
    const kind = kindFromGridStatus(row.status, sin, con);
    const next = buildMiZonaSnapshot({
      kind,
      hasOwnOpenSin: prev.hasOwnOpenSin,
      isReporter: prev.isReporter,
      h3Index: prev.h3Index,
      zoneLabel: prev.zoneLabel,
    });
    await writeMiZonaSnapshot(next);
    return next;
  } catch {
    return prev;
  }
}

function snapshotContentKey(s: MiZonaWidgetSnapshot): string {
  return [
    s.kind,
    s.title,
    s.subtitle,
    s.zoneLabel,
    s.actionIntent,
    s.actionLabel,
    s.h3Index ?? '',
    s.hasOwnOpenSin ? '1' : '0',
    s.isReporter ? '1' : '0',
  ].join('|');
}

export async function publishMiZonaSnapshot(
  partial: Parameters<typeof buildMiZonaSnapshot>[0],
): Promise<MiZonaWidgetSnapshot> {
  const prev = await readMiZonaSnapshot();
  const snapshot = buildMiZonaSnapshot(partial);

  // Evita resetear "hace X min" si el semáforo no cambió de verdad
  if (snapshotContentKey(prev) === snapshotContentKey(snapshot)) {
    return prev;
  }

  await writeMiZonaSnapshot(snapshot);
  await pushMiZonaWidgetUpdate(snapshot);
  return snapshot;
}

export async function pushMiZonaWidgetUpdate(
  snapshot?: MiZonaWidgetSnapshot,
): Promise<void> {
  if (Platform.OS !== 'android') return;
  const isExpo =
    Constants?.appOwnership === 'expo' ||
    Constants?.executionEnvironment === 'storeClient';
  if (isExpo) return;

  try {
    const { requestWidgetUpdate } = require('react-native-android-widget') as {
      requestWidgetUpdate: (opts: {
        widgetName: string;
        renderWidget: () => unknown;
        widgetNotFound?: () => void;
      }) => Promise<void>;
    };
    const { renderMiZonaWidget } = require('../widgets/android/MiZonaWidget') as {
      renderMiZonaWidget: (snap: MiZonaWidgetSnapshot) => unknown;
    };

    const snap = snapshot ?? (await readMiZonaSnapshot());
    await requestWidgetUpdate({
      widgetName: MI_ZONA_WIDGET_NAME,
      renderWidget: () => renderMiZonaWidget(snap),
      widgetNotFound: () => {},
    });
  } catch (e) {
    if (__DEV__) console.warn('[MiZonaWidget] push update failed', e);
  }
}

/** Publica estado de la app y pinta el widget si está en el launcher. */
export async function syncMiZonaWidgetFromApp(
  input: Parameters<typeof buildMiZonaSnapshot>[0],
): Promise<void> {
  if (Platform.OS !== 'android') return;
  await publishMiZonaSnapshot(input);
}

/**
 * Empuja un hint de estado cuando llega un push relevante
 * (sin esperar a abrir el mapa).
 */
export async function applyOutagePushHintToWidget(data: {
  h3_index?: string | null;
  status?: string | null;
  confirmed?: boolean | string | null;
}): Promise<void> {
  if (Platform.OS !== 'android') return;
  const prev = await readMiZonaSnapshot();
  const pushHex =
    typeof data.h3_index === 'string' ? data.h3_index.toLowerCase() : null;
  if (pushHex && prev.h3Index && pushHex !== prev.h3Index.toLowerCase()) {
    return;
  }

  const confirmed =
    data.confirmed === true ||
    data.confirmed === 'true' ||
    String(data.status ?? '').toUpperCase() === 'ACTIVE';

  const kind: WidgetZoneKind = confirmed ? 'active' : 'pending';
  const next = buildMiZonaSnapshot({
    kind,
    hasOwnOpenSin: prev.hasOwnOpenSin,
    isReporter: prev.isReporter,
    h3Index: prev.h3Index ?? (typeof data.h3_index === 'string' ? data.h3_index : null),
    zoneLabel: prev.zoneLabel,
  });
  await writeMiZonaSnapshot(next);
  await pushMiZonaWidgetUpdate(next);
}
