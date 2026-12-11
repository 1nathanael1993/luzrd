import { LuzRD } from '@/constants/Colors';
import { shareMaintenanceMessage, shareOfficialOutageMessage } from '@/constants/ShareMessages';
import { formatTime12h } from '@/lib/official-events';
import { distributorLabel, type UpcomingMaintenance } from '@/services/scheduledMaintenance';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, Share, Text, View } from 'react-native';

function formatDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Fecha por confirmar';
  const label = d.toLocaleDateString('es-DO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Santo_Domingo',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function hhmm(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--';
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

const STATUS_LABEL: Record<string, string> = {
  scheduled: 'Programado',
  probable: 'Probable',
  confirmed: 'Confirmado',
  cancelled: 'Cancelado',
  restored: 'Restablecido',
};

function areaLabelOf(item: UpcomingMaintenance): string {
  const matched = (item.matched_area || item.matched_sector_name || '').trim();
  if (matched) return matched;
  const areas = (item.areas ?? []).filter(Boolean);
  return areas[0] || item.municipality || 'Tu zona';
}

async function shareItem(item: UpcomingMaintenance) {
  const areas = areaLabelOf(item);
  const isOutage = item.event_kind === 'outage_notice';
  const day = formatDay(item.starts_at);
  const windowLabel = `${hhmm(item.starts_at)} - ${hhmm(item.ends_at)}`;
  try {
    await Share.share({
      title: isOutage ? 'LuzRD · Avería oficial' : 'LuzRD · Mantenimiento programado',
      message: isOutage
        ? shareOfficialOutageMessage({
            areas,
            circuit: item.circuit_code,
            cause: item.cause,
            distributor: distributorLabel(item.source),
          })
        : shareMaintenanceMessage({
            day,
            window: windowLabel,
            areas,
            circuit: item.circuit_code,
            distributor: distributorLabel(item.source),
          }),
    });
  } catch {}
}

export function HiddenMaintenanceChip({
  onRestore,
  isOutage = false,
}: {
  onRestore: () => void;
  isOutage?: boolean;
}) {
  const accent = isOutage ? '#fb7185' : '#facc15';
  const border = isOutage ? 'rgba(251, 113, 133, 0.35)' : 'rgba(250, 204, 21, 0.2)';

  return (
    <Pressable
      onPress={onRestore}
      accessibilityRole="button"
      accessibilityLabel={isOutage ? "Mostrar aviso oficial" : "Mostrar mantenimiento"}
      style={{
        marginHorizontal: 20,
        marginBottom: 12,
        backgroundColor: '#1e293b',
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderWidth: 1,
        borderColor: border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <Ionicons name={isOutage ? 'warning' : 'flash'} size={14} color={accent} />
      <Text
        style={{
          fontFamily: 'PlusJakartaSans-SemiBold',
          color: '#e2e8f0',
          fontSize: 13,
          flex: 1,
        }}
      >
        {isOutage ? "Aviso oficial oculto" : "Mantenimiento oculto"}
      </Text>
      <Text
        style={{
          fontFamily: 'PlusJakartaSans-Bold',
          color: accent,
          fontSize: 12,
        }}
      >
        Mostrar
      </Text>
    </Pressable>
  );
}

export function UpcomingMaintenanceCard({
  item,
  onDismiss,
}: {
  item: UpcomingMaintenance;
  onDismiss?: (item: UpcomingMaintenance) => void;
}) {
  const router = useRouter();
  const areaLabel = areaLabelOf(item);
  const isOutage = item.event_kind === 'outage_notice';
  const distributor = distributorLabel(item.source);
  const startHour = new Date(item.starts_at).toLocaleString('en-GB', {
    hour: '2-digit',
    hour12: false,
    timeZone: 'America/Santo_Domingo',
  });
  const windowLabel = isOutage && startHour === '00'
    ? 'En curso'
    : `${hhmm(item.starts_at)} - ${hhmm(item.ends_at)}`;
  const accent = isOutage ? '#fb7185' : '#facc15';
  const border = isOutage ? 'rgba(251, 113, 133, 0.35)' : 'rgba(250, 204, 21, 0.28)';

  return (
    <View
      style={{
        marginHorizontal: 20,
        marginBottom: 12,
        backgroundColor: '#1e293b',
        borderRadius: 20,
        padding: 16,
        borderWidth: 1,
        borderColor: border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Text
          style={{
            fontFamily: 'PlusJakartaSans-Bold',
            color: accent,
            fontSize: 11,
            letterSpacing: 0.8,
            textTransform: 'uppercase',
            flex: 1,
          }}
        >
          {isOutage ? `🕯️ Avería oficial ${distributor}` : '⚡ Próximo mantenimiento'}
        </Text>
        <View
          style={{
            backgroundColor: isOutage ? 'rgba(251, 113, 133, 0.15)' : 'rgba(250, 204, 21, 0.15)',
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 999,
            marginRight: 8,
          }}
        >
          <Text
            style={{
              fontFamily: 'PlusJakartaSans-Bold',
              color: accent,
              fontSize: 10,
            }}
          >
            {isOutage ? 'En curso' : `🟡 ${STATUS_LABEL[item.status] ?? 'Programado'}`}
          </Text>
        </View>
        <Pressable
          onPress={() => shareItem(item)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Compartir mantenimiento"
          style={{ marginRight: onDismiss ? 8 : 0 }}
        >
          <Ionicons name="share-social-outline" size={18} color={accent} />
        </Pressable>
        {onDismiss ? (
          <Pressable
            onPress={() => onDismiss(item)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Ocultar mantenimiento"
          >
            <Ionicons name="close" size={18} color={LuzRD.muted} />
          </Pressable>
        ) : null}
      </View>

      <Text
        style={{
          fontFamily: 'PlusJakartaSans-ExtraBold',
          color: '#fff',
          fontSize: 16,
          marginBottom: 8,
        }}
      >
        {formatDay(item.starts_at)}
      </Text>

      {item.circuit_code ? (
        <Text
          style={{
            fontFamily: 'PlusJakartaSans-Bold',
            color: '#94a3b8',
            fontSize: 11,
            marginBottom: 6,
          }}
        >
          Circuito {item.circuit_code}
        </Text>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
        <Ionicons name="location" size={13} color={LuzRD.muted} />
        <Text
          style={{ fontFamily: 'PlusJakartaSans-SemiBold', color: '#e2e8f0', fontSize: 13, flex: 1 }}
          numberOfLines={2}
        >
          {areaLabel}
          {item.has_partial ? ' · zona parcial' : ''}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <Ionicons name="time" size={13} color={LuzRD.muted} />
        <Text style={{ fontFamily: 'PlusJakartaSans-SemiBold', color: '#e2e8f0', fontSize: 13 }}>
          {windowLabel}
        </Text>
      </View>
      {isOutage && item.announced_at ? (
        <Text
          style={{
            fontFamily: 'PlusJakartaSans-Medium',
            color: LuzRD.muted,
            fontSize: 12,
            marginBottom: 8,
          }}
        >
          {distributor} lo avisó a las {hhmm(item.announced_at)}
        </Text>
      ) : null}

      <Text
        style={{
          fontFamily: 'PlusJakartaSans-Medium',
          color: LuzRD.muted,
          fontSize: 12,
          lineHeight: 17,
          marginBottom: 12,
        }}
      >
        {isOutage
          ? `Avería reportada por ${distributor}. El servicio puede estar interrumpido en esta zona.`
          : `Mantenimiento programado por ${distributor}. Es posible que el servicio se interrumpa; no es un apagón confirmado.`}
      </Text>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable
            onPress={() => shareItem(item)}
            hitSlop={6}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            <Ionicons name="logo-whatsapp" size={15} color="#4ade80" />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans-SemiBold',
                color: '#4ade80',
                fontSize: 12,
              }}
            >
              Compartir
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/maintenances' as any)}
            hitSlop={6}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
          >
            <Ionicons name="calendar-outline" size={14} color="#38bdf8" />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans-SemiBold',
                color: '#38bdf8',
                fontSize: 12,
              }}
            >
              Ver todos
            </Text>
          </Pressable>
        </View>

        {onDismiss ? (
          <Pressable onPress={() => onDismiss(item)} hitSlop={6}>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans-SemiBold',
                color: LuzRD.muted,
                fontSize: 12,
              }}
            >
              Ocultar
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
