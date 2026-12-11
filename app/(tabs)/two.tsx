import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';
import { Link, useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { getLastKnownCoords, setLastKnownCoords } from '@/lib/lastKnownLocation';
import { useTrustScore } from '@/hooks/useTrustScore';
import { useZoneStatus } from '@/hooks/useZoneStatus';
import { REFERRAL_POINTS_PER_NEIGHBOR, shareReferralInvite } from '@/services/referralShare';
import { PAYPAL_COFFEE_URL } from '@/constants/Donate';
import { LuzRD } from '@/constants/Colors';
import { CommunityCard } from '@/components/CommunityCard';
import { SaveHomeZoneReminder } from '@/components/SaveHomeZoneReminder';
import { CustomAlert } from '@/components/CustomAlert';
import { UserRankCard } from '@/components/UserRankCard';
import { openExternalUrl } from '@/lib/openExternalUrl';
import { isLightDevilEnabled } from '@/features/light-devil/featureFlag';

import * as Notifications from 'expo-notifications';
import { NOTIFICATION_CATEGORY_ID, NOTIFICATION_CHANNEL_ID } from '@/services/backgroundOutageDetector';

const STABILITY_LABELS: Record<string, string> = {
  estable: 'Estable',
  inestable: 'Inestable',
  vaiven: 'Vaivén',
};

interface MenuItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  iconColor: string;
  onPress: () => void;
  isLast?: boolean;
}

function MenuItem({ icon, title, subtitle, iconColor, onPress, isLast }: MenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.menuItem,
        pressed && styles.menuItemPressed,
        !isLast && styles.menuItemBorder
      ]}
    >
      <View style={styles.menuItemLeft}>
        <View style={[styles.menuIconContainer, { backgroundColor: `${iconColor}20` }]}>
          <Ionicons name={icon} size={20} color={iconColor} />
        </View>
        <View style={styles.menuTextContainer}>
          <Text style={styles.menuItemTitle}>{title}</Text>
          {subtitle && <Text style={styles.menuItemSubtitle}>{subtitle}</Text>}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#475569" />
    </Pressable>
  );
}

function getInitialCoords() {
  const c = getLastKnownCoords();
  return c ? { lat: c.lat, lng: c.lng } : null;
}

export default function MoreScreen() {
  const { trustScore, loading, refetch: refetchTrust } = useTrustScore();
  const insets = useSafeAreaInsets();
  const [lat, setLat] = useState<number | null>(() => getInitialCoords()?.lat ?? null);
  const [lng, setLng] = useState<number | null>(() => getInitialCoords()?.lng ?? null);
  const [locationError, setLocationError] = useState(false);
  const [locationLoading, setLocationLoading] = useState(() => !getLastKnownCoords());
  const { zone: zoneStatus, loading: zoneLoading, refetch: refetchZone } = useZoneStatus(lat, lng, lat != null && lng != null);
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);

  const obtainLocation = useCallback(async () => {
    const hadCoords = getLastKnownCoords() != null;
    if (!hadCoords) setLocationLoading(true);
    setLocationError(false);
    let mounted = true;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (mounted) setLocationError(true);
        if (mounted && !hadCoords) setLocationLoading(false);
        return;
      }

      let loc = await Location.getLastKnownPositionAsync();
      if (!loc && mounted) {
        loc = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
          new Promise<Location.LocationObject | null>((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000))
        ]) as Location.LocationObject | null;
      }

      if (mounted && loc) {
        const { latitude, longitude } = loc.coords;
        setLat(latitude);
        setLng(longitude);
        setLastKnownCoords(latitude, longitude);
        setLocationError(false);
      } else if (mounted) {
        setLocationError(true);
      }
    } catch (err) {
      if (mounted) {
        setLocationError(true);
        if (getLastKnownCoords() == null) {
          setLat(null);
          setLng(null);
        }
      }
    } finally {
      if (mounted) setLocationLoading(false);
    }
  }, []);

  useEffect(() => {
    obtainLocation();
  }, [obtainLocation]);

  // Actualizar datos y scroll al inicio al entrar en la pantalla
  useFocusEffect(
    useCallback(() => {
      refetchTrust();
      refetchZone();
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, [refetchTrust, refetchZone])
  );

  const sharingRef = useRef(false);
  const handleShareApp = async () => {
    if (sharingRef.current) return;
    sharingRef.current = true;
    try {
      await shareReferralInvite();
    } finally {
      sharingRef.current = false;
    }
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={[
        styles.container,
        { paddingTop: Math.max(insets.top + 10, Platform.OS === 'ios' ? 36 : 24) },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerTitleWrap}>
        <Text style={styles.headerTitle}>LuzRD</Text>
      </View>
      <View style={styles.sectionGap}>
        <SaveHomeZoneReminder />
        <View style={styles.menuContainer}>
          <MenuItem 
            icon="trophy" 
            title="Ranking de Vecinos" 
            subtitle="Top 25 comunitarios y puntos de confianza"
            iconColor="#f59e0b"
            onPress={() => router.push('/ranking')}
          />
          <MenuItem 
            icon="bookmark" 
            title="Mis zonas" 
            subtitle="Casa, trabajo y otros lugares"
            iconColor="#6366f1"
            onPress={() => router.push('/saved-zones')}
          />
          <MenuItem 
            icon="calendar" 
            title="Avisos y mantenimientos" 
            subtitle="Cortes programados de la semana"
            iconColor="#f59e0b"
            onPress={() => router.push('/(tabs)/maintenances' as any)}
          />
          {isLightDevilEnabled && (
            <MenuItem
              icon="game-controller"
              title="Light Devil"
              subtitle="Minijuego de plataformas (sin puntos de ranking)"
              iconColor="#facc15"
              onPress={() => router.push('/light-devil' as any)}
            />
          )}
          {Platform.OS === 'android' && (
            <MenuItem
              icon="phone-portrait-outline"
              title="Widget Mi zona"
              subtitle="El estado de tu zona en la pantalla de inicio"
              iconColor="#0ea5e9"
              onPress={() => {
                CustomAlert.alert(
                  'Widget LuzRD · Mi zona',
                  '1. Mantén pulsado un espacio vacío en la pantalla de inicio.\n2. Toca Widgets.\n3. Busca «LuzRD · Mi zona» y agrégalo.\n\nVerás si hay luz en tu zona y podrás reportar con tu ubicación.',
                  [{ text: 'Entendido' }],
                );
              }}
            />
          )}
          <MenuItem 
            icon="help-circle" 
            title="Cómo funciona" 
            subtitle="Cómo se confirma un apagón en tu zona"
            iconColor="#94a3b8"
            onPress={() => router.push('/modal')}
            isLast
          />
        </View>

        {PAYPAL_COFFEE_URL ? <Pressable
          onPress={() => openExternalUrl(PAYPAL_COFFEE_URL)}
          style={({ pressed }) => [styles.coffeeCard, pressed && styles.buttonPressed]}
          accessibilityRole="link"
          accessibilityLabel="Invítame un café"
        >
          <View style={styles.coffeeIconWrap}>
            <Ionicons name="cafe" size={22} color="#fbbf24" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.coffeeTitle}>Invítame un café</Text>
            <Text style={styles.coffeeHint}>Si LuzRD te sirve, puedes apoyar. Es voluntario.</Text>
          </View>
          <Ionicons name="open-outline" size={16} color="#fbbf24" />
        </Pressable> : null}

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="flash" size={18} color={LuzRD.warning} style={{ marginRight: 8 }} />
            <Text style={styles.cardTitle}>Cómo va el sector</Text>
            {zoneLoading && <ActivityIndicator size="small" color={LuzRD.primary} style={{ marginLeft: 'auto' }} />}
          </View>

          <View style={styles.cardContentFixed}>
            {lat == null || lng == null ? (
              locationLoading && !locationError ? (
                <View style={styles.zoneLoadingWrap}>
                  <ActivityIndicator size="small" color={LuzRD.primary} />
                </View>
              ) : (
                <View style={styles.locationFallback}>
                  <View style={styles.locationFallbackIconWrap}>
                    <Ionicons name="location-outline" size={28} color={LuzRD.muted} />
                  </View>
                  <Text style={styles.locationFallbackTitle}>Ubicación requerida</Text>
                  <Text style={styles.locationFallbackHint}>Activa la ubicación para ver el estado de la luz cerca de ti.</Text>
                  <Pressable
                    onPress={obtainLocation}
                    style={({ pressed }) => [styles.locationRetryButton, pressed && styles.buttonPressed]}
                  >
                    <Ionicons name="locate" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.locationRetryLabel}>Activar ubicación</Text>
                  </Pressable>
                </View>
              )
            ) : zoneStatus ? (
              <>
                <Text style={styles.score}>
                  {STABILITY_LABELS[zoneStatus.stability] ?? zoneStatus.stability}
                </Text>
                {zoneStatus.sin_luz_count_24h > 0 && (
                  <Text style={styles.cardHint} numberOfLines={2}>
                    Van {zoneStatus.sin_luz_count_24h} reportes en las últimas 24h.
                  </Text>
                )}
              </>
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="information-circle-outline" size={24} color={LuzRD.muted} />
                <Text style={styles.cardHint}>Cargando datos del sector...</Text>
              </View>
            )}
          </View>
        </View>

        <UserRankCard score={trustScore} loading={loading} />

        <CommunityCard />

        <Pressable 
          onPress={handleShareApp} 
          style={({ pressed }) => [
            styles.inviteButton, 
            pressed && styles.buttonPressed
          ]}
        >
          <Ionicons name="share-social" size={20} color="#fff" style={{ marginRight: 12 }} />
          <View style={{ flex: 1 }}>
            <View style={styles.inviteTitleRow}>
              <Text style={styles.buttonLabel}>Invitar a otros</Text>
              <View style={styles.invitePointsPill}>
                <Text style={styles.invitePointsText}>+{REFERRAL_POINTS_PER_NEIGHBOR} pts por vecino</Text>
              </View>
            </View>
            <Text style={styles.buttonHint}>
              Ganas puntos cuando instala con tu enlace y hace su primer reporte
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.5)" />
        </Pressable>
      </View>

      <Text style={styles.footer}>Hecho para República Dominicana 🇩🇴</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: LuzRD.surface },
  container: {
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 36 : 24,
    paddingBottom: 60,
  },
  headerTitleWrap: {
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  sectionGap: {
    gap: 14,
    marginBottom: 16,
  },
  card: {
    backgroundColor: LuzRD.surfaceCard,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: LuzRD.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    minHeight: 160,
  },
  cardContentFixed: {
    flex: 1,
    justifyContent: 'center',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    color: LuzRD.muted,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  score: {
    color: '#f8fafc',
    fontSize: 42,
    fontWeight: '800',
    marginBottom: 12,
  },
  cardHint: {
    color: '#94a3b8',
    fontSize: 14,
    lineHeight: 22,
  },
  loader: {
    alignSelf: 'flex-start',
    marginVertical: 12,
  },
  zoneLoadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 80,
  },
  locationFallback: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  locationFallbackIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(51, 65, 85, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  locationFallbackTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  locationFallbackHint: {
    color: LuzRD.muted,
    fontSize: 13,
    marginBottom: 14,
    textAlign: 'center',
  },
  locationRetryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LuzRD.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
  },
  locationRetryLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyState: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  coffeeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(217, 119, 6, 0.16)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.38)',
  },
  coffeeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(251, 191, 36, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  coffeeTitle: {
    color: '#fde68a',
    fontSize: 15,
    fontWeight: '800',
  },
  coffeeHint: {
    color: '#e8c36a',
    fontSize: 12,
    marginTop: 2,
  },
  inviteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LuzRD.primary,
    borderRadius: 20,
    padding: 20,
  },
  buttonPressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  buttonLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  buttonHint: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    marginTop: 2,
  },
  inviteTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  invitePointsPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  invitePointsText: {
    color: '#fbbf24',
    fontSize: 11,
    fontWeight: '800',
  },
  menuContainer: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: 'transparent',
  },
  menuItemPressed: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(71, 85, 105, 0.4)',
  },
  menuItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuItemTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  menuItemSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  footer: {
    color: '#475569',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
    fontWeight: '500',
  },
});
