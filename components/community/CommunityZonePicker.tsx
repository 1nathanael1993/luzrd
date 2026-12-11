import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LuzRD } from '@/constants/Colors';
import { type SavedZone } from '@/hooks/useUserSavedZones';

export type CommunityTargetId = 'gps' | string;

interface Props {
  visible: boolean;
  onClose: () => void;
  savedZones: SavedZone[];
  selectedId: CommunityTargetId;
  gpsLabel: string;
  onSelect: (id: CommunityTargetId) => void;
}

export function CommunityZonePicker({
  visible,
  onClose,
  savedZones,
  selectedId,
  gpsLabel,
  onSelect,
}: Props) {
  const pick = (id: CommunityTargetId) => {
    onSelect(id);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={styles.title}>Tus zonas guardadas</Text>
          <Text style={styles.subtitle}>
            Elige de qué sector quieres leer los mensajes.
          </Text>

          <ScrollView style={styles.list} bounces={false}>
            <Pressable
              style={[styles.row, selectedId === 'gps' && styles.rowActive]}
              onPress={() => pick('gps')}
            >
              <View style={styles.iconCircle}>
                <Ionicons name="navigate" size={16} color="#7dd3fc" />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Mi ubicación</Text>
                <Text style={styles.rowMeta} numberOfLines={1}>
                  {gpsLabel}
                </Text>
              </View>
              {selectedId === 'gps' ? (
                <Ionicons name="checkmark-circle" size={20} color={LuzRD.primary} />
              ) : null}
            </Pressable>

            {savedZones.map((zone) => {
              const selected = selectedId === zone.id;
              return (
                <Pressable
                  key={zone.id}
                  style={[styles.row, selected && styles.rowActive]}
                  onPress={() => pick(zone.id)}
                >
                  <View style={styles.iconCircle}>
                    <Ionicons name="bookmark" size={16} color="#fda4af" />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {zone.name}
                    </Text>
                    <Text style={styles.rowMeta}>Zona guardada</Text>
                  </View>
                  {selected ? (
                    <Ionicons name="checkmark-circle" size={20} color={LuzRD.primary} />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.45)',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
    maxHeight: '72%',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 14,
  },
  list: {
    maxHeight: 420,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.35)',
  },
  rowActive: {
    borderColor: 'rgba(225, 29, 72, 0.55)',
    backgroundColor: 'rgba(225, 29, 72, 0.08)',
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f8fafc',
  },
  rowMeta: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
});
