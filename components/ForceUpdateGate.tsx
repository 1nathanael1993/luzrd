import { LuzRD } from '@/constants/Colors';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CustomAlert } from './CustomAlert';

type AppVersionConfig = {
  latest_version_code: number;
  force_update: boolean;
  play_store_url: string;
};

function getCurrentVersionCode(): number {
  return Constants.expoConfig?.android?.versionCode ?? 1;
}

export function ForceUpdateGate({ children }: { children: React.ReactNode }) {
  const [forceBlock, setForceBlock] = useState<AppVersionConfig | null>(null);
  const optionalAlertShown = useRef(false);
  const isExpoGo =
    Constants.appOwnership === 'expo' ||
    Constants.executionEnvironment === 'storeClient';

  const checkAppVersion = useCallback(async () => {
    if (isExpoGo) return;

    try {
      const { data, error } = await (supabase.from('app_settings') as any)
        .select('value')
        .eq('key', 'app_version')
        .single();

      if (error) throw error;

      const config = (data as { value?: AppVersionConfig })?.value;
      if (!config) return;

      const current = getCurrentVersionCode();
      if (current >= config.latest_version_code) {
        setForceBlock(null);
        return;
      }

      if (config.force_update) {
        setForceBlock(config);
        return;
      }

      if (!optionalAlertShown.current) {
        optionalAlertShown.current = true;
        setTimeout(() => {
          CustomAlert.alert(
            '🚀 ¡Nueva Versión!',
            'Hay una actualización de LuzRD con mejoras importantes.\n\nPor favor, actualiza para seguir ayudando a tu comunidad.',
            [
              {
                text: 'Actualizar Ahora',
                onPress: () => {
                  if (config.play_store_url) {
                    Linking.openURL(config.play_store_url);
                  }
                },
              },
              { text: 'Más tarde', style: 'cancel' },
            ],
            { cancelable: true },
          );
        }, 1000);
      }
    } catch (err) {
      console.warn('Error verificando versión de la app:', err);
    }
  }, [isExpoGo]);

  useEffect(() => {
    checkAppVersion();

    const appStateSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        checkAppVersion();
      }
    });

    return () => appStateSub.remove();
  }, [checkAppVersion]);

  useEffect(() => {
    if (!forceBlock) return;

    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [forceBlock]);

  if (forceBlock) {
    const openStore = () => {
      if (forceBlock.play_store_url) {
        Linking.openURL(forceBlock.play_store_url);
      }
    };

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="cloud-download-outline" size={40} color={LuzRD.warning} />
          </View>
          <Text style={styles.title}>Actualización obligatoria</Text>
          <Text style={styles.message}>
            Hay una nueva versión de LuzRD. Debes actualizar para seguir usando la app.
          </Text>
          <Pressable
            onPress={openStore}
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          >
            <Text style={styles.buttonText}>Actualizar ahora</Text>
          </Pressable>
          <Text style={styles.hint}>
            Al volver de Play Store, esta pantalla seguirá aquí hasta que instales la actualización.
          </Text>
        </View>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LuzRD.surface,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: LuzRD.surfaceCard,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: LuzRD.border,
  },
  iconWrap: {
    marginBottom: 16,
    padding: 14,
    borderRadius: 99,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  title: {
    color: '#f8fafc',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  message: {
    color: LuzRD.muted,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  button: {
    width: '100%',
    backgroundColor: LuzRD.success,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '700',
  },
  hint: {
    color: LuzRD.muted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 18,
  },
});
