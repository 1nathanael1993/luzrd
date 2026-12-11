import { useRef } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { isOAuthCallbackUrl } from '@/services/googleAuth';

const CHROME_MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Mobile Safari/537.36';

interface Props {
  authUrl?: string | null;
  onCaptured: (url: string) => void;
  onClose: () => void;
}

export function GoogleAuthWebView({ authUrl, onCaptured, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const captured = useRef(false);

  if (!authUrl) return null;

  const handleNav = (nav: WebViewNavigation) => {
    if (captured.current) return;
    if (!isOAuthCallbackUrl(nav.url)) return;
    captured.current = true;
    onCaptured(nav.url);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={[styles.wrap, { paddingTop: insets.top }]}>
        <View style={styles.toolbar}>
          <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color="#e2e8f0" />
          </Pressable>
          <Text style={styles.title}>Entrar con Google</Text>
          <View style={{ width: 36 }} />
        </View>
        <WebView
          source={{ uri: authUrl }}
          userAgent={CHROME_MOBILE_UA}
          startInLoadingState
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          cacheEnabled
          onNavigationStateChange={handleNav}
          onShouldStartLoadWithRequest={(req) => {
            if (isOAuthCallbackUrl(req.url)) {
              if (!captured.current) {
                captured.current = true;
                onCaptured(req.url);
              }
              return false;
            }
            return true;
          }}
          renderLoading={() => (
            <View style={styles.loading}>
              <ActivityIndicator color="#e11d48" />
            </View>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  toolbar: {
    height: 48,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1e293b',
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#e2e8f0',
    fontSize: 15,
    fontWeight: '600',
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f172a',
  },
});
