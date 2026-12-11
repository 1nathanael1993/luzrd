import { Link, Stack, useGlobalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { completeOAuthFromUrl } from '@/services/googleAuth';

export default function NotFoundScreen() {
  const params = useGlobalSearchParams<{ code?: string }>();
  const router = useRouter();
  const [finishingAuth, setFinishingAuth] = useState(Boolean(params.code));

  useEffect(() => {
    const code = typeof params.code === 'string' ? params.code : undefined;
    if (!code) return;

    let cancelled = false;
    setFinishingAuth(true);

    void (async () => {
      await completeOAuthFromUrl(`luzrdapp://oauth?code=${encodeURIComponent(code)}`);
      if (!cancelled) {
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

  if (finishingAuth) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.container}>
          <ActivityIndicator color="#e11d48" />
          <Text style={styles.title}>Completando inicio de sesión…</Text>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View style={styles.container}>
        <Text style={styles.title}>This screen doesn't exist.</Text>

        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Go to home screen!</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  link: {
    marginTop: 15,
    paddingVertical: 15,
  },
  linkText: {
    fontSize: 14,
    color: '#2e78b7',
  },
});
