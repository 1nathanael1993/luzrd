import React, { useEffect, useRef, useState } from 'react';
import {
  DeviceEventEmitter,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCommunityLinks } from '@/hooks/useCommunityLinks';
import { openExternalUrl } from '@/lib/openExternalUrl';
import { LuzRD } from '@/constants/Colors';
import {
  claimCommunityJoinMission,
  COMMUNITY_JOIN_POINTS,
  fetchMyMissionProgress,
  MISSION_AWARDED_EVENT,
  type MissionAward,
} from '@/services/missionAwards';

const CLAIM_TIMEOUT_MS = 2500;

export function CommunityCard() {
  const { config, showCommunity } = useCommunityLinks();
  const [communityDone, setCommunityDone] = useState<boolean | null>(null);
  const openingRef = useRef(false);

  useEffect(() => {
    if (!showCommunity) return;
    let alive = true;
    fetchMyMissionProgress()
      .then((p) => {
        if (alive && p) setCommunityDone(p.community_done);
      })
      .catch(() => {});
    const sub = DeviceEventEmitter.addListener(
      MISSION_AWARDED_EVENT,
      (award: MissionAward) => {
        if (award?.mission_key === 'community_join') setCommunityDone(true);
      },
    );
    return () => {
      alive = false;
      sub.remove();
    };
  }, [showCommunity]);

  if (!showCommunity) {
    return null;
  }

  const handleOpenWhatsApp = async () => {
    if (openingRef.current) return;
    openingRef.current = true;
    try {
      if (communityDone !== true) {
        // El premio se registra antes de salir a WhatsApp; el modal queda listo al volver.
        const award = await Promise.race([
          claimCommunityJoinMission(),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), CLAIM_TIMEOUT_MS)),
        ]);
        if (award) setCommunityDone(true);
      }
      openExternalUrl(config.whatsapp.url);
    } finally {
      openingRef.current = false;
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.sectionLabel}>{config.section_title}</Text>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.iconCircle}>
            <Ionicons name="people" size={22} color="#25D366" />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.title}>{config.card_title}</Text>
            <Text style={styles.subtitle}>{config.card_subtitle}</Text>
          </View>
          {communityDone === true ? (
            <View style={[styles.pointsPill, styles.pointsPillDone]}>
              <Ionicons name="checkmark-circle" size={12} color="#10b981" style={{ marginRight: 3 }} />
              <Text style={[styles.pointsPillText, { color: '#10b981' }]}>Completada</Text>
            </View>
          ) : communityDone === false ? (
            <View style={styles.pointsPill}>
              <Text style={styles.pointsPillText}>+{COMMUNITY_JOIN_POINTS} pts</Text>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={handleOpenWhatsApp}
          style={({ pressed }) => [
            styles.ctaButton,
            pressed && styles.ctaPressed,
          ]}
          accessibilityRole="link"
          accessibilityLabel={config.whatsapp.label}
        >
          <Ionicons
            name="logo-whatsapp"
            size={20}
            color="#fff"
            style={{ marginRight: 10 }}
          />
          <Text style={styles.ctaLabel}>{config.whatsapp.label}</Text>
          <Ionicons
            name="open-outline"
            size={16}
            color="rgba(255,255,255,0.75)"
            style={{ marginLeft: 'auto' }}
          />
        </Pressable>

        <Text style={styles.disclaimer}>
          Comunidad opcional. No es necesaria para reportar apagones.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  sectionLabel: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.22)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  pointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  pointsPillDone: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  pointsPillText: {
    color: '#f59e0b',
    fontSize: 11,
    fontWeight: '800',
  },
  title: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#128C7E',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  ctaPressed: {
    opacity: 0.88,
  },
  ctaLabel: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
  disclaimer: {
    marginTop: 12,
    color: LuzRD.muted,
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
  },
});
