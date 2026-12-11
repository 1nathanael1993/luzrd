import { supabase } from '@/lib/supabase/client';

export interface UpcomingMaintenance {
  id: string;
  source: string;
  source_confidence: number;
  event_kind: string;
  status: 'scheduled' | 'probable' | 'confirmed' | string;
  starts_at: string;
  ends_at: string;
  announced_at?: string | null;
  municipality: string | null;
  province_slug: string | null;
  circuit_code: string | null;
  cause: string | null;
  areas: string[] | null;
  matched_area?: string | null;
  matched_sector_name?: string | null;
  has_partial: boolean;
  distance_m: number;
}

export function distributorLabel(source: string | null | undefined): string {
  const s = (source ?? '').toLowerCase();
  if (s.startsWith('edenorte')) return 'Edenorte';
  if (s.startsWith('edesur')) return 'Edesur';
  if (s.startsWith('edeeste')) return 'EDEEste';
  return 'la distribuidora';
}

export interface UpcomingMaintenancePin {
  eventId: string;
  circuitCode: string | null;
  areaName: string;
  lat: number;
  lng: number;
}

export async function fetchUpcomingMaintenancePins(): Promise<UpcomingMaintenancePin[]> {
  const now = new Date();
  const horizon = new Date(now.getTime() + 168 * 60 * 60 * 1000);

  const { data: events, error: eventsError } = await supabase
    .from('utility_events')
    .select('id, circuit_code, starts_at, ends_at')
    .eq('event_kind', 'scheduled_maintenance')
    .in('status', ['scheduled', 'probable', 'confirmed'])
    .gt('ends_at', now.toISOString())
    .lt('starts_at', horizon.toISOString())
    .limit(24);

  if (eventsError || !Array.isArray(events) || events.length === 0) {
    if (eventsError) console.warn('[maintenance] pins events', eventsError.message);
    return [];
  }

  const eventIds = events.map((row: { id: string }) => row.id);
  const circuitById = new Map(
    events.map((row: { id: string; circuit_code: string | null }) => [row.id, row.circuit_code]),
  );

  const { data: areas, error: areasError } = await supabase
    .from('utility_event_areas')
    .select('event_id, normalized_name, raw_name, sector_id')
    .in('event_id', eventIds)
    .eq('mapping_status', 'mapped');

  if (areasError || !Array.isArray(areas) || areas.length === 0) {
    if (areasError) console.warn('[maintenance] pins areas', areasError.message);
    return [];
  }

  const sectorIds = [
    ...new Set(
      areas
        .map((row: { sector_id: string | null }) => row.sector_id)
        .filter((id): id is string => typeof id === 'string'),
    ),
  ];
  if (sectorIds.length === 0) return [];

  const { data: sectors, error: sectorsError } = await supabase
    .from('geo_sectors')
    .select('id, lat, lng, name')
    .in('id', sectorIds);

  if (sectorsError || !Array.isArray(sectors)) {
    if (sectorsError) console.warn('[maintenance] pins sectors', sectorsError.message);
    return [];
  }

  const sectorById = new Map(
    sectors
      .filter((row: { id: string; lat: number | null; lng: number | null }) =>
        typeof row.lat === 'number' && typeof row.lng === 'number',
      )
      .map((row: { id: string; lat: number; lng: number; name: string }) => [row.id, row]),
  );

  const pins: UpcomingMaintenancePin[] = [];
  const seen = new Set<string>();
  for (const area of areas as Array<{
    event_id: string;
    normalized_name: string | null;
    raw_name: string | null;
    sector_id: string | null;
  }>) {
    if (!area.sector_id) continue;
    const sector = sectorById.get(area.sector_id);
    if (!sector) continue;
    const areaName = area.normalized_name || area.raw_name || sector.name;
    const key = `${areaName}|${sector.lat.toFixed(5)}|${sector.lng.toFixed(5)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    pins.push({
      eventId: area.event_id,
      circuitCode: circuitById.get(area.event_id) ?? null,
      areaName,
      lat: sector.lat,
      lng: sector.lng,
    });
  }
  return pins;
}

export interface MaintenanceArea {
  raw_name: string;
  normalized_name: string | null;
  is_partial: boolean;
  mapping_status: string;
  sector_name: string | null;
  lat: number | null;
  lng: number | null;
}

export interface DetailedMaintenanceEvent {
  id: string;
  circuit_code: string | null;
  starts_at: string;
  ends_at: string;
  announced_at?: string | null;
  cause: string | null;
  status: string;
  municipality: string | null;
  source: string;
  event_kind: string;
  areas: MaintenanceArea[];
}

export async function fetchAllUpcomingMaintenances(
  hours = 168,
): Promise<DetailedMaintenanceEvent[]> {
  const { data, error } = await (supabase.rpc as any)(
    'get_all_upcoming_maintenances',
    {
      p_hours: hours,
    },
  );
  if (error) {
    console.warn('[maintenance] get_all_upcoming_maintenances', error.message);
    return [];
  }
  const rows = Array.isArray(data) ? data : [];
  return rows.map((row) => ({
    id: row.id,
    circuit_code: row.circuit_code ?? null,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    announced_at: row.announced_at ?? null,
    cause: row.cause ?? null,
    status: row.status ?? 'scheduled',
    municipality: row.municipality ?? null,
    source: row.source ?? 'edeeste_pdf',
    event_kind: row.event_kind ?? 'scheduled_maintenance',
    areas: Array.isArray(row.areas) ? row.areas : [],
  }));
}

export async function fetchUpcomingMaintenancesNear(
  lat: number,
  lng: number,
): Promise<UpcomingMaintenance[]> {
  const { data, error } = await (supabase.rpc as any)(
    'get_upcoming_maintenances_near',
    {
      p_lat: lat,
      p_lng: lng,
      p_hours: 168,
      p_limit: 6,
    },
  );
  if (error) {
    console.warn('[maintenance] get_upcoming_maintenances_near', error.message);
    return [];
  }
  const rows = Array.isArray(data) ? data : [];
  return rows.filter((row): row is UpcomingMaintenance => {
    if (!row || typeof row !== 'object') return false;
    const item = row as UpcomingMaintenance;
    return typeof item.id === 'string' && typeof item.starts_at === 'string';
  });
}
