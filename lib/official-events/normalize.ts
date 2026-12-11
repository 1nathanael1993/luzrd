const MONTHS: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

const WEEKDAYS = [
  'lunes',
  'martes',
  'miercoles',
  'miércoles',
  'jueves',
  'viernes',
  'sabado',
  'sábado',
  'domingo',
];

export function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeKey(value: string): string {
  return stripDiacritics(value)
    .toLowerCase()
    .replace(/\(parcial\)/gi, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function titleCaseEs(value: string): string {
  return value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (word === 'de' || word === 'del' || word === 'la' || word === 'los' || word === 'y') {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ')
    .replace(/^de /, 'De ')
    .replace(/^la /, 'La ')
    .replace(/^los /, 'Los ');
}

export function isoDate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseSpanishDate(
  raw: string,
  fallbackYear?: number,
): string | null {
  const text = stripDiacritics(raw).toLowerCase().replace(/\s+/g, ' ').trim();

  const numeric = text.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
  if (numeric) {
    const day = Number(numeric[1]);
    const month = Number(numeric[2]);
    let year = Number(numeric[3]);
    if (year < 100) year += 2000;
    return isoDate(year, month, day);
  }

  const named = text.match(
    /\b(\d{1,2})\s*(?:de)?\s*(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s*(?:de|del)?\s*(\d{4}))?/,
  );
  if (named) {
    const day = Number(named[1]);
    const month = MONTHS[named[2]];
    const year = named[3] ? Number(named[3]) : fallbackYear;
    if (!year || !month) return null;
    return isoDate(year, month, day);
  }

  return null;
}

export function parseWeekRange(
  text: string,
  fallbackYear?: number,
): { start: string | null; end: string | null; year: number | null } {
  const compact = stripDiacritics(text).toLowerCase().replace(/\s+/g, ' ');
  const yearMatch = compact.match(/\b(20\d{2})\b/g);
  const year = yearMatch ? Number(yearMatch[yearMatch.length - 1]) : fallbackYear ?? null;

  const range = compact.match(
    /(?:del|desde(?:\s+el)?|semana\s+del)\s+(\d{1,2})\s*(?:de)?\s*(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)?\s*(?:al|hasta(?:\s+el)?|a)\s+(\d{1,2})\s*(?:de)?\s*(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)/,
  );

  if (range && year) {
    const startMonthName = range[2] || range[4];
    const endMonthName = range[4];
    const startMonth = MONTHS[startMonthName];
    const endMonth = MONTHS[endMonthName];
    return {
      start: isoDate(year, startMonth, Number(range[1])),
      end: isoDate(year, endMonth, Number(range[3])),
      year,
    };
  }

  const first = parseSpanishDate(text, year ?? undefined);
  return { start: first, end: null, year };
}

/** Convierte 9:20 AM / 17:20 / 5:20 p.m. a HH:MM 24h. */
export function parseClock(raw: string): string | null {
  const text = stripDiacritics(raw).toLowerCase().replace(/\./g, '').trim();
  const match = text.match(/\b(\d{1,2}):(\d{2})\s*(a\s*m|p\s*m|am|pm)?\b/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute > 59 || hour > 24) return null;
  const mer = (match[3] ?? '').replace(/\s+/g, '');
  if (mer === 'am' && hour === 12) hour = 0;
  if (mer === 'pm' && hour < 12) hour += 12;
  if (hour === 24) hour = 0;
  if (hour > 23) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function parseTimeRange(
  raw: string,
): { start: string | null; end: string | null } {
  const text = stripDiacritics(raw).toLowerCase().replace(/\./g, '');
  const pair = text.match(
    /(\d{1,2}:\d{2}\s*(?:a\s*m|p\s*m|am|pm)?)\s*(?:a(?:\s+la|\s+las)?|al|hasta(?:\s+la|\s+las)?|-|–|—|to)\s*(\d{1,2}:\d{2}\s*(?:a\s*m|p\s*m|am|pm)?)/i,
  );
  if (pair) {
    const start = parseClock(pair[1]);
    const end = parseClock(pair[2]);
    if (start && end) return { start, end };
    if (start) return { start, end: null };
  }

  const clocks = [...text.matchAll(/(\d{1,2}:\d{2}\s*(?:a\s*m|p\s*m|am|pm)?)/gi)]
    .map((m) => parseClock(m[1]))
    .filter((v): v is string => !!v);
  if (clocks.length >= 2) return { start: clocks[0], end: clocks[1] };
  if (clocks.length === 1) return { start: clocks[0], end: null };
  return { start: null, end: null };
}

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function isWeekdayLabel(line: string): boolean {
  const key = normalizeKey(line);
  return WEEKDAYS.some((d) => key.startsWith(stripDiacritics(d)));
}

export function extractCircuitCode(text: string): string | null {
  const match = text.toUpperCase().match(/\b([A-Z]{3,5}\d{2,3})\b/);
  return match ? match[1] : null;
}

/** Instagram: LM3807, INVIO6, YAMA01, CAPO10. */
export function extractCircuitCodes(text: string): string[] {
  const matches = text.toUpperCase().match(/\b[A-Z]{2,6}\d{1,4}\b/g);
  if (!matches) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const code of matches) {
    if (code.length < 5) continue;
    if (seen.has(code)) continue;
    seen.add(code);
    out.push(code);
  }
  return out;
}

export function splitAreas(raw: string): string[] {
  return raw
    .split(/\s*(?:,|;|\/|\s+y\s+|\s+e\s+)\s*/i)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => part.length >= 2 && !/^zonas?$/i.test(part));
}

export function detectPartial(raw: string): boolean {
  return /\(\s*parcial\s*\)|parcial\b/i.test(raw);
}

export const MUNICIPALITIES: Array<{ slug: string; name: string; aliases: string[] }> = [
  { slug: 'santo-domingo-este', name: 'Santo Domingo Este', aliases: ['sde', 'santo domingo este', 'sd este'] },
  { slug: 'distrito-nacional', name: 'Distrito Nacional', aliases: ['dn', 'distrito nacional', 'santo domingo dn'] },
  { slug: 'santo-domingo-norte', name: 'Santo Domingo Norte', aliases: ['sdn', 'santo domingo norte'] },
  { slug: 'santo-domingo-oeste', name: 'Santo Domingo Oeste', aliases: ['sdo', 'santo domingo oeste'] },
  { slug: 'boca-chica', name: 'Boca Chica', aliases: ['boca chica'] },
  { slug: 'san-antonio-de-guerra', name: 'San Antonio de Guerra', aliases: ['guerra', 'san antonio de guerra'] },
  { slug: 'monte-plata', name: 'Monte Plata', aliases: ['monte plata'] },
  { slug: 'bayaguana', name: 'Bayaguana', aliases: ['bayaguana'] },
  { slug: 'yamasa', name: 'Yamasá', aliases: ['yamasa'] },
  { slug: 'sabana-grande-de-boya', name: 'Sabana Grande de Boyá', aliases: ['sabana grande de boya', 'boya'] },
  { slug: 'peralvillo', name: 'Peralvillo', aliases: ['peralvillo'] },
  { slug: 'hato-mayor', name: 'Hato Mayor', aliases: ['hato mayor', 'hato mayor del rey'] },
  { slug: 'el-seibo', name: 'El Seibo', aliases: ['el seibo', 'santa cruz del seibo', 'seibo'] },
  { slug: 'san-pedro-de-macoris', name: 'San Pedro de Macorís', aliases: ['san pedro de macoris', 'san pedro'] },
  { slug: 'la-romana', name: 'La Romana', aliases: ['la romana'] },
];

export function matchMunicipality(
  text: string,
): { slug: string; name: string } | null {
  const key = normalizeKey(text);
  if (!key) return null;
  let best: { slug: string; name: string; len: number } | null = null;
  for (const m of MUNICIPALITIES) {
    for (const alias of [m.name, ...m.aliases]) {
      const aliasKey = normalizeKey(alias);
      if (!aliasKey) continue;
      if (key === aliasKey || key.includes(aliasKey)) {
        if (!best || aliasKey.length > best.len) {
          best = { slug: m.slug, name: m.name, len: aliasKey.length };
        }
      }
    }
  }
  return best ? { slug: best.slug, name: best.name } : null;
}

export const KNOWN_CAUSES = [
  'mantenimiento preventivo en conductor',
  'mantenimiento preventivo',
  'construccion de linea mt',
  'construccion de linea',
  'facilitar trabajos ministerio de energia y minas',
  'facilitar trabajos contratista privado',
  'facilitar trabajos',
  'transformador de corriente',
  'transformador',
  'poda preventiva',
  'poda',
  'sustitucion de poste',
  'sustitucion de conductor',
  'readecuacion',
  'interconexion',
  'cambio de transformador',
  'mantenimiento de subestacion',
  'mantenimiento correctivo',
];

export function extractCause(
  text: string,
): { cause: string; start: number } | null {
  const key = normalizeKey(text);
  let bestKey: string | null = null;
  for (const cause of KNOWN_CAUSES) {
    if (key.includes(cause) && (!bestKey || cause.length > bestKey.length)) {
      bestKey = cause;
    }
  }
  if (bestKey) {
    const words = bestKey.split(' ');
    const pattern = words
      .map((w) =>
        w
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          .replace(/a/g, '[aá]')
          .replace(/e/g, '[eé]')
          .replace(/i/g, '[ií]')
          .replace(/o/g, '[oó]')
          .replace(/u/g, '[uú]')
          .replace(/n/g, '[nñ]'),
      )
      .join('[\\s]+');
    const match = text.match(new RegExp(pattern, 'i'));
    const start =
      match?.index ??
      text.search(
        /\b(mantenimiento|construcci[oó]n|facilitar|transformador|poda|sustituci[oó]n|readecuaci[oó]n|interconexi[oó]n|cambio de)/i,
      );
    const raw = start >= 0 ? text.slice(start).replace(/\s+/g, ' ').trim() : titleCaseEs(bestKey);
    return { cause: raw, start: start >= 0 ? start : 0 };
  }

  const labeled = text.match(
    /(?:causa|tipo de trabajo|trabajo)\s*[:\-]\s*(.+)$/i,
  );
  if (labeled) {
    return {
      cause: labeled[1].replace(/\s+/g, ' ').trim(),
      start: labeled.index ?? 0,
    };
  }
  return null;
}

export function formatTime12h(hhmm: string | null): string | null {
  if (!hhmm) return null;
  const [hStr, m] = hhmm.split(':');
  let h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  if (h === 0) h = 12;
  if (h > 12) h -= 12;
  return `${h}:${m} ${suffix}`;
}
