import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Share } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SHARE_APP_MESSAGE } from '@/constants/ShareMessages';
import { LuzRD } from '@/constants/Colors';

export default function ModalScreen() {
  const router = useRouter();

  const handleShare = async () => {
    try {
      await Share.share({ message: SHARE_APP_MESSAGE, title: 'LuzRD' });
    } catch {
      // cancelled
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerStyle: { backgroundColor: LuzRD.surface },
          headerShadowVisible: false,
          headerLeft: () => (
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [styles.closeButton, pressed && styles.closeButtonPressed]}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="close-circle" size={28} color={LuzRD.muted} />
              <Text style={styles.closeLabel}>Cerrar</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SafeAreaView edges={['bottom']} style={styles.safe}>
          <View style={styles.hero}>
            <View style={styles.heroIconWrap}>
              <Ionicons name="flash" size={40} color={LuzRD.primary} />
            </View>
            <Text style={styles.heroTitle}>Cómo funciona LuzRD</Text>
            <Text style={styles.heroSubtitle}>
              Consulta y reporta, en tiempo real, si hay electricidad o un apagón en tu zona.
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="information-circle" size={20} color={LuzRD.primary} />
              <Text style={styles.cardTitle}>En resumen</Text>
            </View>
            <Text style={styles.cardText}>
              Un reporte ayuda a distinguir si la luz se fue solo en tu casa o si es un apagón en toda la zona.
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="list" size={20} color={LuzRD.primary} />
              <Text style={styles.cardTitle}>Cómo se confirma</Text>
            </View>
            <View style={styles.step}>
              <View style={styles.stepBullet} />
              <Text style={styles.stepText}>
                Toca <Text style={styles.bold}>Se fue la luz</Text> cuando te quedes sin servicio. El reporte es anónimo.
              </Text>
            </View>
            <View style={styles.step}>
              <View style={styles.stepBullet} />
              <Text style={styles.stepText}>
                El mapa muestra lo que reportan otras personas cerca. Un solo reporte queda pendiente; dos o más en la misma zona lo confirman.
              </Text>
            </View>
            <View style={styles.step}>
              <View style={styles.stepBullet} />
              <Text style={styles.stepText}>
                Tu nivel de confianza sube cuando reportas con ubicación y otros lo confirman. Importa la precisión, no pulsar el botón muchas veces.
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleShare}
            style={({ pressed }) => [styles.shareButton, pressed && styles.shareButtonPressed]}
          >
            <Ionicons name="share-social" size={22} color="#fff" style={styles.shareIcon} />
            <Text style={styles.shareButtonText}>Compartir LuzRD</Text>
          </Pressable>

          <Text style={styles.footer}>Hecho para República Dominicana 🇩🇴</Text>
        </SafeAreaView>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: LuzRD.surface },
  container: { paddingBottom: 48 },
  safe: { paddingHorizontal: 24, paddingTop: 8 },
  closeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 12,
    paddingVertical: 8,
    paddingRight: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  closeButtonPressed: { opacity: 0.8 },
  closeLabel: {
    color: LuzRD.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  hero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  heroIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(225, 29, 72, 0.12)',
    borderWidth: 2,
    borderColor: 'rgba(225, 29, 72, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  heroTitle: {
    color: '#f8fafc',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 8,
    textAlign: 'center',
  },
  heroSubtitle: {
    color: LuzRD.muted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  cardTitle: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cardText: {
    color: '#94a3b8',
    fontSize: 15,
    lineHeight: 24,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
    gap: 12,
  },
  stepBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: LuzRD.primary,
    marginTop: 9,
  },
  stepText: {
    flex: 1,
    color: '#94a3b8',
    fontSize: 14,
    lineHeight: 22,
  },
  bold: { color: '#f8fafc', fontWeight: '700' },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LuzRD.primary,
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 24,
    marginTop: 24,
  },
  shareButtonPressed: { opacity: 0.9 },
  shareIcon: { marginRight: 10 },
  shareButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '800',
  },
  footer: {
    color: '#475569',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 28,
    fontWeight: '500',
  },
});
