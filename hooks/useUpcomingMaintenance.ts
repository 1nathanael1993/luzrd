import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchUpcomingMaintenancesNear,
  type UpcomingMaintenance,
} from '@/services/scheduledMaintenance';

const DISMISS_KEY = 'luzrd_dismissed_maintenance';

type DismissedMap = Record<string, string>;

async function loadDismissed(): Promise<DismissedMap> {
  try {
    const raw = await AsyncStorage.getItem(DISMISS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as DismissedMap;
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const kept: DismissedMap = {};
    for (const [id, endsAt] of Object.entries(parsed)) {
      const end = Date.parse(endsAt);
      if (!Number.isFinite(end) || end > now) kept[id] = endsAt;
    }
    return kept;
  } catch {
    return {};
  }
}

async function persistDismissed(map: DismissedMap) {
  try {
    await AsyncStorage.setItem(DISMISS_KEY, JSON.stringify(map));
  } catch {}
}

export function useUpcomingMaintenance(lat: number | null, lng: number | null) {
  const [items, setItems] = useState<UpcomingMaintenance[]>([]);
  const [dismissed, setDismissed] = useState<DismissedMap>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadDismissed().then(setDismissed);
  }, []);

  const refetch = useCallback(async () => {
    if (lat == null || lng == null) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      setItems(await fetchUpcomingMaintenancesNear(lat, lng));
    } catch (err) {
      console.warn('[maintenance] refetch failed', err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [lat, lng]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const dismiss = useCallback(async (item: UpcomingMaintenance) => {
    const next = { ...dismissed, [item.id]: item.ends_at };
    setDismissed(next);
    await persistDismissed(next);
  }, [dismissed]);

  const restore = useCallback(async (item: UpcomingMaintenance) => {
    const next = { ...dismissed };
    delete next[item.id];
    setDismissed(next);
    await persistDismissed(next);
  }, [dismissed]);

  const lead = items[0] ?? null;
  const leadHidden = !!(lead && dismissed[lead.id]);

  const visible = useMemo(
    () => (lead && !dismissed[lead.id] ? [lead] : []),
    [lead, dismissed],
  );

  return {
    items: visible,
    loading,
    refetch,
    dismiss,
    restore,
    next: leadHidden ? null : lead,
    hidden: leadHidden ? lead : null,
  };
}
