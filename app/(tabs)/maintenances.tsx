import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  InteractionManager,
  Keyboard,
  Platform,
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ListRenderItem,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { LuzRD } from '@/constants/Colors';
import { darkMapStyle } from '@/constants/MapStyles';
import { shareMaintenanceMessage, shareOfficialOutageMessage } from '@/constants/ShareMessages';
import { formatTime12h } from '@/lib/official-events';
import { SaveHomeZoneReminder } from '@/components/SaveHomeZoneReminder';
import {
  distributorLabel,
  type DetailedMaintenanceEvent,
  type MaintenanceArea,
} from '@/services/scheduledMaintenance';
import {
  getPrefetchedMaintenances,
  prefetchMaintenances,
  refreshMaintenances,
} from '@/lib/tabPrefetch';

const DOMINICAN_REPUBLIC = {
  latitude: 18.4950,
  longitude: -69.8350,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};

/** Cuántos chips de sector mostrar antes de "Ver más". */
const INITIAL_AREAS = 6;

type MapPin = {
  event: DetailedMaintenanceEvent;
  area: MaintenanceArea;
  lat: number;
  lng: number;
  title: string;
  circuitCode: string | null;
};

function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Fecha por confirmar';
  const label = d.toLocaleDateString('es-DO', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Santo_Domingo',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function formatDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'other';
  return d.toISOString().slice(0, 10);
}

function formatDayFilterChip(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Día';
  const weekday = d.toLocaleDateString('es-DO', { weekday: 'short', timeZone: 'America/Santo_Domingo' });
  const day = d.toLocaleDateString('es-DO', { day: 'numeric', timeZone: 'America/Santo_Domingo' });
  return `${weekday.charAt(0).toUpperCase() + weekday.slice(1)} ${day}`;
}

function formatTimeWindow(startsAt: string, endsAt: string): { label: string; duration: string } {
  const ds = new Date(startsAt);
  const de = new Date(endsAt);
  if (Number.isNaN(ds.getTime()) || Number.isNaN(de.getTime())) {
    return { label: '--', duration: '' };
  }

  const formatHour = (d: Date) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'America/Santo_Domingo',
    }).formatToParts(d);
    const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return formatTime12h(`${h}:${m}`) ?? `${h}:${m}`;
  };

  const diffMs = de.getTime() - ds.getTime();
  const diffHrs = Math.max(1, Math.round(diffMs / (1000 * 60 * 60)));
  return {
    label: `${formatHour(ds)} – ${formatHour(de)}`,
    duration: `(${diffHrs}h)`,
  };
}

function formatAnnouncedClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'America/Santo_Domingo',
  }).formatToParts(d);
  const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return formatTime12h(`${h}:${m}`) ?? `${h}:${m}`;
}

const MaintenanceEventCard = memo(function MaintenanceEventCard({
  item,
  onFocusMap,
  onShare,
}: {
  item: DetailedMaintenanceEvent;
  onFocusMap: (ev: DetailedMaintenanceEvent) => void;
  onShare: (ev: DetailedMaintenanceEvent) => void;
}) {
  const [areasExpanded, setAreasExpanded] = useState(false);
  const timeInfo = formatTimeWindow(item.starts_at, item.ends_at);
  const dayText = formatDayLabel(item.starts_at);
  const isOutage = item.event_kind === 'outage_notice';
  const areaNames = useMemo(
    () =>
      item.areas.filter((area) => {
        const name = (
          area.normalized_name ||
          area.raw_name ||
          area.sector_name ||
          ''
        ).toLowerCase();
        return !name.includes('inventado');
      }),
    [item.areas],
  );
  const visibleAreas = areasExpanded
    ? areaNames
    : areaNames.slice(0, INITIAL_AREAS);
  const hiddenAreaCount = Math.max(0, areaNames.length - visibleAreas.length);

  return (
    <View style={[styles.eventCard, isOutage && styles.eventCardOutage]}>
      <View style={styles.cardHeaderRow}>
        <View style={styles.cardDateWrap}>
          <Ionicons
            name={isOutage ? 'warning-outline' : 'calendar-outline'}
            size={15}
            color={isOutage ? '#fb7185' : '#facc15'}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.cardDateText, isOutage && { color: '#fb7185' }]}>
            {isOutage ? 'Avería oficial · ' : ''}
            {dayText}
          </Text>
        </View>
        {item.circuit_code ? (
          <View style={styles.circuitBadge}>
            <Text style={styles.circuitBadgeText}>{item.circuit_code}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.infoRow}>
        <Ionicons name="time-outline" size={16} color="#38bdf8" style={{ marginRight: 8 }} />
        {isOutage ? (
          <Text style={styles.timeText}>
            En curso
            {item.announced_at
              ? ` · ${distributorLabel(item.source)} lo avisó a las ${formatAnnouncedClock(item.announced_at)}`
              : ''}
          </Text>
        ) : (
          <Text style={styles.timeText}>
            {timeInfo.label} <Text style={styles.durationText}>{timeInfo.duration}</Text>
          </Text>
        )}
      </View>

      {item.cause ? (
        <View style={styles.infoRow}>
          <Ionicons name="construct-outline" size={16} color="#fb923c" style={{ marginRight: 8 }} />
          <Text style={styles.causeText} numberOfLines={2}>
            {item.cause}
          </Text>
        </View>
      ) : null}

      <View style={styles.infoRow}>
        <Ionicons name="business-outline" size={16} color="#94a3b8" style={{ marginRight: 8 }} />
        <Text style={styles.muniText}>
          {item.municipality || 'Santo Domingo'} · {distributorLabel(item.source)}
        </Text>
      </View>

      {areaNames.length > 0 ? (
        <View style={styles.areasContainer}>
          <Text style={styles.areasLabel}>Sectores afectados:</Text>
          <View style={styles.areasWrap}>
            {visibleAreas.map((area, idx) => {
              const name = area.normalized_name || area.raw_name || area.sector_name || 'Zona';
              return (
                <View key={`${item.id}-area-${idx}`} style={styles.areaChip}>
                  <Ionicons
                    name="location-sharp"
                    size={12}
                    color="#f59e0b"
                    style={{ marginRight: 4 }}
                  />
                  <Text style={styles.areaChipText}>
                    {name}
                    {area.is_partial ? ' (parcial)' : ''}
                  </Text>
                </View>
              );
            })}
          </View>
          {areaNames.length > INITIAL_AREAS ? (
            <TouchableOpacity
              onPress={() => setAreasExpanded((v) => !v)}
              activeOpacity={0.7}
              style={styles.areasToggleBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={areasExpanded ? 'chevron-up' : 'chevron-down'}
                size={14}
                color="#38bdf8"
                style={{ marginRight: 4 }}
              />
              <Text style={styles.areasToggleText}>
                {areasExpanded
                  ? 'Ver menos'
                  : `Ver ${hiddenAreaCount} más`}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <View style={styles.cardActionsRow}>
        <TouchableOpacity
          onPress={() => onFocusMap(item)}
          activeOpacity={0.7}
          style={styles.actionBtnSecondary}
        >
          <Ionicons name="map-outline" size={15} color="#e2e8f0" style={{ marginRight: 6 }} />
          <Text style={styles.actionBtnSecondaryText}>Ver en mapa</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onShare(item)}
          activeOpacity={0.7}
          style={styles.actionBtnShare}
        >
          <Ionicons name="logo-whatsapp" size={15} color="#4ade80" style={{ marginRight: 6 }} />
          <Text style={styles.actionBtnShareText}>Compartir aviso</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

const MaintenancesListPane = memo(function MaintenancesListPane({
  events,
  searchQuery,
  refreshing,
  bottomPad,
  onRefresh,
  onFocusMap,
  onShare,
}: {
  events: DetailedMaintenanceEvent[];
  searchQuery: string;
  refreshing: boolean;
  bottomPad: number;
  onRefresh: () => void;
  onFocusMap: (ev: DetailedMaintenanceEvent) => void;
  onShare: (ev: DetailedMaintenanceEvent) => void;
}) {
  const renderItem = useCallback<ListRenderItem<DetailedMaintenanceEvent>>(
    ({ item }) => (
      <MaintenanceEventCard item={item} onFocusMap={onFocusMap} onShare={onShare} />
    ),
    [onFocusMap, onShare],
  );

  return (
    <FlatList
      data={events}
      keyExtractor={(item) => item.id}
      contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad }]}
      showsVerticalScrollIndicator={false}
      removeClippedSubviews
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      windowSize={7}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={LuzRD.primary}
          colors={[LuzRD.primary]}
        />
      }
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="shield-checkmark-outline" size={44} color="#10b981" />
          </View>
          <Text style={styles.emptyTitle}>Sin avisos oficiales</Text>
          <Text style={styles.emptySubtitle}>
            {searchQuery
              ? 'No hay avisos que coincidan con tu búsqueda.'
              : 'No hay averías ni mantenimientos oficiales para este filtro.'}
          </Text>
        </View>
      }
      renderItem={renderItem}
    />
  );
});

const MaintenancesMapPane = memo(function MaintenancesMapPane({
  mapRef,
  pins,
  selectedEvent,
  selectedArea,
  bottomInset,
  onSelectPin,
  onClearSelection,
  onShare,
  onCenterUser,
}: {
  mapRef: React.RefObject<MapView | null>;
  pins: MapPin[];
  selectedEvent: DetailedMaintenanceEvent | null;
  selectedArea: MaintenanceArea | null;
  bottomInset: number;
  onSelectPin: (event: DetailedMaintenanceEvent, area: MaintenanceArea) => void;
  onClearSelection: () => void;
  onShare: (ev: DetailedMaintenanceEvent) => void;
  onCenterUser: () => void;
}) {
  return (
    <View style={styles.mapContainer}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={DOMINICAN_REPUBLIC}
        customMapStyle={darkMapStyle}
        showsBuildings={false}
        toolbarEnabled={false}
        showsUserLocation
        showsMyLocationButton={false}
        moveOnMarkerPress={false}
      >
        {pins.map((pin, idx) => {
          const isOutage = pin.event.event_kind === 'outage_notice';
          const pinDescription = isOutage
            ? pin.event.announced_at
              ? `Avería · ${distributorLabel(pin.event.source)} lo avisó a las ${formatAnnouncedClock(pin.event.announced_at)}`
              : 'Avería oficial en curso'
            : `${formatDayLabel(pin.event.starts_at)} (${formatTimeWindow(pin.event.starts_at, pin.event.ends_at).label})`;
          return (
            <Marker
              key={`map-pin-${pin.event.id}-${pin.lat}-${pin.lng}-${idx}`}
              coordinate={{ latitude: pin.lat, longitude: pin.lng }}
              pinColor={isOutage ? '#fb7185' : '#f59e0b'}
              title={`${pin.circuitCode ? pin.circuitCode + ' · ' : ''}${pin.title}`}
              description={pinDescription}
              onPress={() => onSelectPin(pin.event, pin.area)}
            />
          );
        })}
      </MapView>

      <TouchableOpacity activeOpacity={0.8} onPress={onCenterUser} style={styles.mapGpsBtn}>
        <Ionicons name="locate" size={22} color="#fff" />
      </TouchableOpacity>

      {selectedEvent ? (
        <View style={[styles.floatingCard, { bottom: bottomInset + 20 }]}>
          <View style={styles.floatingCardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.floatingCardTitle} numberOfLines={1}>
                {selectedArea?.normalized_name ||
                  selectedArea?.raw_name ||
                  selectedArea?.sector_name ||
                  (selectedEvent.event_kind === 'outage_notice'
                    ? 'Avería oficial'
                    : 'Mantenimiento programado')}
              </Text>
              <Text style={styles.floatingCardMeta}>
                {selectedEvent.event_kind === 'outage_notice' ? 'Avería oficial · ' : ''}
                {selectedEvent.circuit_code ? `Circuito ${selectedEvent.circuit_code} · ` : ''}
                {formatDayLabel(selectedEvent.starts_at)}
              </Text>
            </View>
            <TouchableOpacity onPress={onClearSelection} hitSlop={10}>
              <Ionicons name="close-circle" size={24} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          <View style={styles.floatingInfoRow}>
            <Ionicons name="time" size={14} color="#38bdf8" style={{ marginRight: 6 }} />
            <Text style={styles.floatingInfoText}>
              {selectedEvent.event_kind === 'outage_notice'
                ? selectedEvent.announced_at
                  ? `En curso · ${distributorLabel(selectedEvent.source)} lo avisó a las ${formatAnnouncedClock(selectedEvent.announced_at)}`
                  : 'En curso hoy'
                : formatTimeWindow(selectedEvent.starts_at, selectedEvent.ends_at).label}
            </Text>
          </View>

          {selectedEvent.cause ? (
            <View style={styles.floatingInfoRow}>
              <Ionicons name="construct" size={14} color="#fb923c" style={{ marginRight: 6 }} />
              <Text style={styles.floatingInfoText} numberOfLines={2}>
                {selectedEvent.cause}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            onPress={() => onShare(selectedEvent)}
            activeOpacity={0.7}
            style={styles.floatingShareBtn}
          >
            <Ionicons name="logo-whatsapp" size={16} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.floatingShareBtnText}>Compartir con vecinos</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
});

export default function MaintenancesScreen() {
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<DetailedMaintenanceEvent[]>(
    () => getPrefetchedMaintenances() ?? [],
  );
  const [loading, setLoading] = useState(() => !getPrefetchedMaintenances());
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  /** Mapa montado en idle (o al primer toque) para no recrear Google Maps al cambiar de pestaña. */
  const [mapMounted, setMapMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDayKey, setSelectedDayKey] = useState<string>('all');
  const [selectedEventForMap, setSelectedEventForMap] = useState<DetailedMaintenanceEvent | null>(null);
  const [selectedAreaForMap, setSelectedAreaForMap] = useState<MaintenanceArea | null>(null);

  const mapRef = useRef<MapView>(null);

  const selectViewMode = useCallback((mode: 'list' | 'map') => {
    Keyboard.dismiss();
    if (mode === 'map') setMapMounted(true);
    setViewMode(mode);
  }, []);

  const loadData = useCallback(async (isRefresh = false) => {
    const cached = getPrefetchedMaintenances();
    if (isRefresh) setRefreshing(true);
    else if (!cached) setLoading(true);
    try {
      const list = isRefresh
        ? await refreshMaintenances()
        : await prefetchMaintenances();
      setEvents(list);
    } catch (e) {
      console.warn('[maintenances] error fetching', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Precalienta el mapa en idle para que el primer toque a «Mapa» no monte Google Maps a la fuerza.
  useEffect(() => {
    if (loading || mapMounted) return;
    const task = InteractionManager.runAfterInteractions(() => {
      setMapMounted(true);
    });
    return () => task.cancel();
  }, [loading, mapMounted]);

  // Días únicos ordenados para los chips de filtro
  const availableDays = useMemo(() => {
    const map = new Map<string, { key: string; label: string }>();
    for (const ev of events) {
      const key = formatDayKey(ev.starts_at);
      if (!map.has(key)) {
        map.set(key, {
          key,
          label: formatDayFilterChip(ev.starts_at),
        });
      }
    }
    return Array.from(map.values());
  }, [events]);

  // Filtrado por búsqueda de texto y día seleccionado
  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows = events.filter((ev) => {
      if (selectedDayKey !== 'all') {
        const evDayKey = formatDayKey(ev.starts_at);
        if (evDayKey !== selectedDayKey) return false;
      }

      if (!q) return true;

      const circuitHit = ev.circuit_code?.toLowerCase().includes(q) ?? false;
      const causeHit = ev.cause?.toLowerCase().includes(q) ?? false;
      const muniHit = ev.municipality?.toLowerCase().includes(q) ?? false;
      const areaHit = ev.areas.some(
        (a) =>
          a.raw_name.toLowerCase().includes(q) ||
          (a.normalized_name && a.normalized_name.toLowerCase().includes(q)) ||
          (a.sector_name && a.sector_name.toLowerCase().includes(q)),
      );

      return circuitHit || causeHit || muniHit || areaHit;
    });
    return rows.sort((a, b) => {
      const ao = a.event_kind === 'outage_notice' ? 0 : 1;
      const bo = b.event_kind === 'outage_notice' ? 0 : 1;
      if (ao !== bo) return ao - bo;
      if (ao === 0) {
        const ta = a.announced_at ? new Date(a.announced_at).getTime() : 0;
        const tb = b.announced_at ? new Date(b.announced_at).getTime() : 0;
        if (ta !== tb) return tb - ta;
      }
      return new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime();
    });
  }, [events, selectedDayKey, searchQuery]);

  // Obtener todos los pines para la vista de mapa
  const mapPins = useMemo(() => {
    const pins: Array<{
      event: DetailedMaintenanceEvent;
      area: MaintenanceArea;
      lat: number;
      lng: number;
      title: string;
      circuitCode: string | null;
    }> = [];

    const seen = new Set<string>();

    for (const ev of filteredEvents) {
      for (const area of ev.areas) {
        if (typeof area.lat === 'number' && typeof area.lng === 'number') {
          const key = `${ev.id}|${area.lat.toFixed(5)}|${area.lng.toFixed(5)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const title = area.normalized_name || area.raw_name || area.sector_name || 'Zona';
          pins.push({
            event: ev,
            area,
            lat: area.lat,
            lng: area.lng,
            title,
            circuitCode: ev.circuit_code,
          });
        }
      }
    }
    return pins;
  }, [filteredEvents]);

  const handleShare = useCallback(async (ev: DetailedMaintenanceEvent) => {
    const areas = ev.areas
      .map((a) => a.normalized_name || a.raw_name)
      .filter(Boolean)
      .join(', ');
    const day = formatDayLabel(ev.starts_at);
    const windowLabel = formatTimeWindow(ev.starts_at, ev.ends_at).label;
    try {
      await Share.share({
        title: ev.event_kind === 'outage_notice'
          ? 'LuzRD · Avería oficial'
          : 'LuzRD · Mantenimiento programado',
        message: ev.event_kind === 'outage_notice'
          ? shareOfficialOutageMessage({
              areas: areas || ev.municipality || 'Gran Santo Domingo',
              circuit: ev.circuit_code,
              cause: ev.cause,
              distributor: distributorLabel(ev.source),
            })
          : shareMaintenanceMessage({
              day,
              window: windowLabel,
              areas: areas || ev.municipality || 'Gran Santo Domingo',
              circuit: ev.circuit_code,
              distributor: distributorLabel(ev.source),
            }),
      });
    } catch {}
  }, []);

  const focusEventOnMap = useCallback((ev: DetailedMaintenanceEvent) => {
    setSelectedEventForMap(ev);
    const firstValidArea = ev.areas.find((a) => typeof a.lat === 'number' && typeof a.lng === 'number');
    if (firstValidArea && typeof firstValidArea.lat === 'number' && typeof firstValidArea.lng === 'number') {
      setSelectedAreaForMap(firstValidArea);
      selectViewMode('map');
      setTimeout(() => {
        mapRef.current?.animateToRegion(
          {
            latitude: firstValidArea.lat as number,
            longitude: firstValidArea.lng as number,
            latitudeDelta: 0.025,
            longitudeDelta: 0.025,
          },
          600,
        );
      }, 50);
    } else {
      selectViewMode('map');
    }
  }, [selectViewMode]);

  const centerOnUser = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      if (loc) {
        mapRef.current?.animateToRegion(
          {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            latitudeDelta: 0.03,
            longitudeDelta: 0.03,
          },
          600,
        );
      }
    } catch {}
  }, []);

  const onSelectPin = useCallback((event: DetailedMaintenanceEvent, area: MaintenanceArea) => {
    setSelectedEventForMap(event);
    setSelectedAreaForMap(area);
  }, []);

  const onClearMapSelection = useCallback(() => {
    setSelectedEventForMap(null);
    setSelectedAreaForMap(null);
  }, []);

  const onRefreshList = useCallback(() => {
    void loadData(true);
  }, [loadData]);

  const dayFilterData = useMemo(
    () => [{ key: 'all', label: 'Todos' }, ...availableDays],
    [availableDays],
  );

  return (
    <View style={styles.container}>
      {/* Header Superior */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 6, Platform.OS === 'ios' ? 44 : 28) }]}>
        <View style={styles.headerTop}>
          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              <Ionicons name="flash" size={20} color="#facc15" />
              <Text style={styles.headerTitle}>Avisos de la Semana</Text>
            </View>
            <Text style={styles.headerSubtitle}>
              Cortes programados y averías oficiales de EDEEste, Edenorte y Edesur
            </Text>
          </View>
          <View style={styles.badgeCount}>
            <Text style={styles.badgeCountText}>{events.length}</Text>
            <Text style={styles.badgeCountLabel}>activos</Text>
          </View>
        </View>

        <SaveHomeZoneReminder style={{ marginBottom: 10 }} />

        {/* Selector de modo: Lista vs Mapa — onPressIn para respuesta inmediata */}
        <View style={styles.viewModeToggle}>
          <Pressable
            onPressIn={() => selectViewMode('list')}
            style={[styles.viewModeBtn, viewMode === 'list' && styles.viewModeBtnActive]}
          >
            <Ionicons
              name="list"
              size={16}
              color={viewMode === 'list' ? '#fff' : LuzRD.muted}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.viewModeText, viewMode === 'list' && styles.viewModeTextActive]}>
              Lista de cortes ({filteredEvents.length})
            </Text>
          </Pressable>
          <Pressable
            onPressIn={() => selectViewMode('map')}
            style={[styles.viewModeBtn, viewMode === 'map' && styles.viewModeBtnActive]}
          >
            <Ionicons
              name="map"
              size={16}
              color={viewMode === 'map' ? '#fff' : LuzRD.muted}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.viewModeText, viewMode === 'map' && styles.viewModeTextActive]}>
              Mapa interactivo
            </Text>
          </Pressable>
        </View>

        {/* Buscador de sector / circuito */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color="#94a3b8" style={{ marginLeft: 12 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar barrio, circuito (ej: FRAI09, Mameyes)..."
            placeholderTextColor="#64748b"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={10} style={{ paddingRight: 12 }}>
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Filtro por día */}
        {availableDays.length > 0 && (
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={dayFilterData}
            keyExtractor={(item) => item.key}
            style={styles.dayFiltersBleed}
            contentContainerStyle={styles.dayFiltersContainer}
            renderItem={({ item }) => {
              const isSelected = selectedDayKey === item.key;
              return (
                <Pressable
                  onPress={() => setSelectedDayKey(item.key)}
                  style={[styles.dayFilterChip, isSelected && styles.dayFilterChipActive]}
                >
                  <Text style={[styles.dayFilterText, isSelected && styles.dayFilterTextActive]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            }}
          />
        )}
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={LuzRD.primary} />
          <Text style={styles.loadingText}>Cargando programación oficial...</Text>
        </View>
      ) : (
        <View style={styles.contentPane}>
          <View
            style={[styles.pane, viewMode !== 'list' && styles.paneHidden]}
            pointerEvents={viewMode === 'list' ? 'auto' : 'none'}
            collapsable={false}
          >
            <MaintenancesListPane
              events={filteredEvents}
              searchQuery={searchQuery}
              refreshing={refreshing}
              bottomPad={insets.bottom + 80}
              onRefresh={onRefreshList}
              onFocusMap={focusEventOnMap}
              onShare={handleShare}
            />
          </View>

          {mapMounted ? (
            <View
              style={[styles.pane, viewMode !== 'map' && styles.paneHidden]}
              pointerEvents={viewMode === 'map' ? 'auto' : 'none'}
              collapsable={false}
            >
              <MaintenancesMapPane
                mapRef={mapRef}
                pins={mapPins}
                selectedEvent={selectedEventForMap}
                selectedArea={selectedAreaForMap}
                bottomInset={insets.bottom}
                onSelectPin={onSelectPin}
                onClearSelection={onClearMapSelection}
                onShare={handleShare}
                onCenterUser={centerOnUser}
              />
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: LuzRD.border,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  headerTitle: {
    color: '#f8fafc',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  badgeCount: {
    backgroundColor: 'rgba(250, 204, 21, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.4)',
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  badgeCountText: {
    color: '#facc15',
    fontSize: 16,
    fontWeight: '900',
  },
  badgeCountLabel: {
    color: '#facc15',
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  viewModeToggle: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 3,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.6)',
  },
  viewModeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 9,
  },
  viewModeBtnActive: {
    backgroundColor: LuzRD.primary,
  },
  viewModeText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  viewModeTextActive: {
    color: '#fff',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: LuzRD.border,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '500',
  },
  dayFiltersBleed: {
    marginHorizontal: -16,
  },
  dayFiltersContainer: {
    gap: 8,
    paddingVertical: 2,
    paddingHorizontal: 16,
  },
  dayFilterChip: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.7)',
    borderRadius: 16,
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  dayFilterChipActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: '#f59e0b',
  },
  dayFilterText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  dayFilterTextActive: {
    color: '#facc15',
    fontWeight: '800',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    gap: 14,
  },
  eventCard: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.25)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  eventCardOutage: {
    borderColor: 'rgba(251, 113, 133, 0.4)',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardDateWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardDateText: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
  },
  circuitBadge: {
    backgroundColor: 'rgba(250, 204, 21, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.4)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  circuitBadgeText: {
    color: '#facc15',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  timeText: {
    color: '#e2e8f0',
    fontSize: 14,
    fontWeight: '700',
  },
  durationText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '600',
  },
  causeText: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  muniText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  areasContainer: {
    marginTop: 8,
    marginBottom: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(51, 65, 85, 0.4)',
  },
  areasLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  areasWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  areasToggleBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
  },
  areasToggleText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
  },
  areaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  areaChipText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '600',
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  actionBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(51, 65, 85, 0.6)',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  actionBtnSecondaryText: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '700',
  },
  actionBtnShare: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(74, 222, 128, 0.12)',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.35)',
  },
  actionBtnShareText: {
    color: '#4ade80',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySubtitle: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  contentPane: {
    flex: 1,
  },
  pane: {
    ...StyleSheet.absoluteFillObject,
  },
  paneHidden: {
    display: 'none',
  },
  mapContainer: {
    flex: 1,
  },
  mapGpsBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: LuzRD.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  floatingCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f59e0b',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  floatingCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  floatingCardTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
  },
  floatingCardMeta: {
    color: '#facc15',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  floatingInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  floatingInfoText: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  floatingShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16a34a',
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: 8,
  },
  floatingShareBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
});
