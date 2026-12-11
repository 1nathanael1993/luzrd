import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { ZoneStatus } from '@/services/zoneStatus';
import { LuzRD } from '@/constants/Colors';

interface ZoneBannerProps {
  zone: ZoneStatus | null;
}

export function ZoneBanner({ zone }: ZoneBannerProps) {
  if (!zone || (zone.stability === 'estable' && !zone.unstable)) return null;
  const msg = zone.message ?? (zone.unstable ? 'Luz inestable en tu zona.' : 'Revisa el estado de tu zona.');
  const isWarning = zone.stability === 'vaiven' || zone.unstable;

  return (
    <View style={[styles.banner, isWarning && styles.bannerWarning]}>
      <Text style={styles.text}>{msg}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: LuzRD.surfaceCard,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: LuzRD.warning,
    borderWidth: 1,
    borderColor: LuzRD.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  bannerWarning: {
    borderLeftColor: LuzRD.primary,
  },
  text: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
    lineHeight: 20,
  },
});
