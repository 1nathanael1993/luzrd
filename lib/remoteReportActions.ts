import type { DeviceHexVoteState } from '@/services/deviceVoteState';

/** Estados H3 con episodio de apagón en curso (mapa / banner). */
export const EPISODE_STATUSES = new Set([
  'ACTIVE',
  'UNSTABLE',
  'RESOLVING',
  'SERVICE_CONFLICT',
  'OUTAGE',
]);

export interface GridSnapshot {
  status: string;
  sin_luz_count?: number;
  con_luz_count?: number;
}

export interface RemoteReportAvailability {
  hexStatus: string;
  episodeActive: boolean;
  canSinLuz: boolean;
  canConLuz: boolean;
  sinLuzLabel: string;
  conLuzLabel: string;
  sinLuzHint?: string;
  conLuzHint?: string;
  contextMessage: string;
  contextTone: 'neutral' | 'outage' | 'dispute' | 'restored';
}

const STATUS_CONTEXT: Record<
  string,
  { message: string; tone: RemoteReportAvailability['contextTone'] }
> = {
  STABLE: {
    message: 'No hay apagón activo en esta zona.',
    tone: 'neutral',
  },
  ACTIVE: {
    message: 'Apagón confirmado en esta zona.',
    tone: 'outage',
  },
  UNSTABLE: {
    message: 'Luz inestable reportada aquí.',
    tone: 'outage',
  },
  RESOLVING: {
    message: 'Hay disputa: algunos dicen que volvió, otros que sigue sin luz.',
    tone: 'dispute',
  },
  SERVICE_CONFLICT: {
    message: 'Reportes muy divididos en esta zona.',
    tone: 'dispute',
  },
  RESTORED: {
    message: 'La luz se restauró hace poco aquí.',
    tone: 'restored',
  },
};

/**
 * Decide qué acciones remotas mostrar según estado del hex y voto del dispositivo.
 * Alineado con process_grid_report (open_sin_luz, vaivén, colmena).
 */
export function getRemoteReportAvailability(
  grid: GridSnapshot | null | undefined,
  vote: DeviceHexVoteState | null | undefined,
): RemoteReportAvailability {
  const hexStatus = grid?.status ?? 'STABLE';
  const episodeActive = EPISODE_STATUSES.has(hexStatus);
  const openSin = vote?.open_sin_luz === true;
  const lastStatus = vote?.last_status ?? null;

  const ctx = STATUS_CONTEXT[hexStatus] ?? STATUS_CONTEXT.STABLE;

  // SIN_LUZ: bloqueado si este dispositivo ya tiene episodio SIN abierto en el hex
  const canSinLuz = !openSin;

  let sinLuzHint: string | undefined;
  if (openSin) {
    sinLuzHint =
      'Ya reportaste apagón aquí. Si la luz volvió, usa «Ya volvió la luz».';
  } else if (episodeActive) {
    sinLuzHint = 'Confirma si también se fue la luz en este lugar.';
  } else if (hexStatus === 'RESTORED') {
    sinLuzHint = 'Puedes reportar un nuevo apagón si se fue otra vez.';
  } else {
    sinLuzHint = 'Marca un apagón en la ubicación seleccionada.';
  }

  // CON_LUZ: solo si hay episodio activo o este dispositivo abrió SIN aquí
  let canConLuz = episodeActive || openSin;

  let conLuzHint: string | undefined;
  if (!episodeActive && !openSin) {
    conLuzHint = 'No hay apagón reportado aquí todavía.';
  } else if (openSin) {
    conLuzHint = 'Indica si la luz ya volvió donde reportaste.';
  } else {
    conLuzHint = 'Indica si la luz ya volvió en esta zona.';
  }

  // Ya votó CON_LUZ sin SIN abierto → no repetir CON en el mismo episodio
  if (lastStatus === 'CON_LUZ' && !openSin && episodeActive) {
    canConLuz = false;
    conLuzHint = 'Ya confirmaste que hay luz aquí.';
  }

  // RESTORED: no ofrecer CON (el episodio ya cerró); SIN permite nuevo ciclo
  if (hexStatus === 'RESTORED') {
    canConLuz = false;
    if (!openSin) {
      conLuzHint = 'El episodio ya cerró. Reporta apagón si se fue otra vez.';
    }
  }

  const sinLuzLabel = episodeActive && !openSin
    ? 'Confirmar apagón'
    : 'Se fue la luz';

  const conLuzLabel = openSin ? '¡Ya volvió la luz!' : 'Ya volvió la luz';

  return {
    hexStatus,
    episodeActive,
    canSinLuz,
    canConLuz,
    sinLuzLabel,
    conLuzLabel,
    sinLuzHint,
    conLuzHint,
    contextMessage: ctx.message,
    contextTone: ctx.tone,
  };
}
