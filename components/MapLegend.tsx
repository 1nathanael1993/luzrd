import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Leyenda compacta estilo apps de mapas (Waze/Google):
 * colapsada = chip pequeño; expandida = panel mínimo esquina.
 */
export function MapLegend() {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Pressable
        onPress={() => setOpen(true)}
        style={styles.chip}
        accessibilityRole="button"
        accessibilityLabel="Mostrar leyenda del mapa"
        hitSlop={8}
      >
        <Ionicons name="information-circle-outline" size={16} color="#e2e8f0" />
        <Text style={styles.chipLabel}>Leyenda</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <Text style={styles.panelTitle}>Leyenda</Text>
        <Pressable
          onPress={() => setOpen(false)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Cerrar leyenda"
        >
          <Ionicons name="close" size={16} color="#94a3b8" />
        </Pressable>
      </View>

      <View style={styles.row}>
        <View style={styles.swatchRed} />
        <Text style={styles.label}>Apagón confirmado</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.swatchCyan} />
        <Text style={styles.label}>Sin confirmar</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.swatchYellow} />
        <Text style={styles.label}>Vaivén</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.swatchAmber} />
        <Text style={styles.label}>Votos divididos</Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.hintIcons}>
        <View style={styles.miniHex} />
        <Text style={styles.hintArrow}>→</Text>
        <View style={styles.miniBolt}>
          <Ionicons name="flash" size={7} color="#ffffff" />
        </View>
        <Text style={styles.hintArrow}>→</Text>
        <View style={styles.miniCluster}>
          <Text style={styles.miniClusterText}>2</Text>
        </View>
      </View>
      <Text style={styles.hint}>
        Cerca: zona · Lejos: rayo · Nº: varios (mismo color del estado)
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  chipLabel: {
    color: '#e2e8f0',
    fontSize: 10,
    fontWeight: '700',
    includeFontPadding: false,
  },
  panel: {
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    gap: 4,
    width: 158,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  panelTitle: {
    color: '#cbd5e1',
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    includeFontPadding: false,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  swatchRed: {
    width: 8,
    height: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.55)',
    borderWidth: 1.2,
    borderColor: '#ef4444',
    borderRadius: 1.5,
    transform: [{ rotate: '45deg' }],
  },
  swatchCyan: {
    width: 8,
    height: 8,
    backgroundColor: 'rgba(14, 165, 233, 0.4)',
    borderWidth: 1.2,
    borderColor: '#0ea5e9',
    borderRadius: 1.5,
    transform: [{ rotate: '45deg' }],
  },
  swatchYellow: {
    width: 8,
    height: 8,
    backgroundColor: 'rgba(234, 179, 8, 0.4)',
    borderWidth: 1.2,
    borderColor: '#eab308',
    borderRadius: 1.5,
    transform: [{ rotate: '45deg' }],
  },
  swatchAmber: {
    width: 8,
    height: 8,
    backgroundColor: 'rgba(249, 115, 22, 0.4)',
    borderWidth: 1.2,
    borderColor: '#f97316',
    borderRadius: 1.5,
    transform: [{ rotate: '45deg' }],
  },
  label: {
    color: '#f1f5f9',
    fontSize: 9,
    fontWeight: '700',
    includeFontPadding: false,
    flexShrink: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginVertical: 3,
  },
  hintIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  miniHex: {
    width: 7,
    height: 7,
    backgroundColor: 'rgba(14, 165, 233, 0.35)',
    borderWidth: 1.2,
    borderColor: '#0ea5e9',
    borderRadius: 1.5,
    transform: [{ rotate: '45deg' }],
  },
  hintArrow: {
    color: 'rgba(248, 250, 252, 0.4)',
    fontSize: 8,
    fontWeight: '700',
  },
  miniBolt: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#0ea5e9',
    borderWidth: 1.2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniCluster: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#0ea5e9',
    borderWidth: 1.2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniClusterText: {
    color: '#ffffff',
    fontSize: 7,
    fontWeight: '800',
    includeFontPadding: false,
  },
  hint: {
    color: 'rgba(203, 213, 225, 0.8)',
    fontSize: 8,
    fontWeight: '600',
    lineHeight: 11,
    includeFontPadding: false,
  },
});
