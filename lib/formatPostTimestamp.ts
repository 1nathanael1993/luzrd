const TZ = 'America/Santo_Domingo';

function ymdInTz(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function clockInTz(date: Date): string {
  return new Intl.DateTimeFormat('es-DO', {
    timeZone: TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function dayMonthInTz(date: Date, withYear: boolean): string {
  return new Intl.DateTimeFormat('es-DO', {
    timeZone: TZ,
    day: 'numeric',
    month: 'long',
    ...(withYear ? { year: 'numeric' as const } : {}),
  }).format(date);
}

function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Timestamp de mensaje tipo chat: hora exacta (RD),
 * "Ayer 12:24 p. m.", o "2 de septiembre, 8:00 a. m.".
 */
export function formatPostTimestamp(iso: string, now = new Date()): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';

    const clock = clockInTz(date);
    const msgDay = ymdInTz(date);
    const today = ymdInTz(now);
    const yesterday = shiftYmd(today, -1);

    if (msgDay === today) return clock;
    if (msgDay === yesterday) return `Ayer ${clock}`;

    const sameYear = msgDay.slice(0, 4) === today.slice(0, 4);
    return `${dayMonthInTz(date, !sameYear)}, ${clock}`;
  } catch {
    return '';
  }
}
