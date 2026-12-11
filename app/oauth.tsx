import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { getOAuthReturnRoute, setOAuthReturnRoute } from '@/services/oauthGate';

/**
 * Deep link `luzrdapp://oauth?...` tras Google.
 * La sesión la aplica `openAuthSessionAsync` en Comunidad/Ranking; aquí
 * volvemos a la pantalla de origen (ej. /ranking) para mantener al usuario en su flujo.
 */
export default function OAuthReturnScreen() {
  const router = useRouter();

  useEffect(() => {
    const targetRoute = getOAuthReturnRoute();
    if (targetRoute) {
      setOAuthReturnRoute(null);
      router.replace(targetRoute as any);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/ranking');
    }
  }, [router]);

  return (
    <View style={styles.wrap}>
      <ActivityIndicator color="#e11d48" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
});
