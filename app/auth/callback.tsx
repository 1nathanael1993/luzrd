import { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { completeOAuthFromUrl } from '@/services/googleAuth';
import { endOAuthGate } from '@/services/oauthGate';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const code = typeof params.code === 'string' ? params.code : undefined;
      if (code) {
        await completeOAuthFromUrl(`luzrdapp://auth/callback?code=${encodeURIComponent(code)}`);
      }
      endOAuthGate();
      if (!cancelled) {
        // Preferir back: evita resetear tabs a Inicio tras el deep link.
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/community');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [params.code, router]);

  return (
    <View style={styles.wrap}>
      <ActivityIndicator color="#e11d48" />
      <Text style={styles.text}>Completando inicio de sesión…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
    gap: 12,
  },
  text: {
    color: '#94a3b8',
    fontSize: 14,
  },
});
