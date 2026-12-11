import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';
import { CustomAlert } from '@/components/CustomAlert';
import { getMyCommunityProfile } from '@/services/community';

export const OPEN_USERNAME_MODAL_EVENT = 'luzrd_open_username';

const PROMPT_DAY_KEY = 'luzrd_nick_prompt_day';

function rdToday(): string {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Santo_Domingo',
  });
}

/** Tras reportar: si no tiene apodo, invita una vez al día. No exige Google. */
export async function maybePromptNicknameAfterReport(): Promise<void> {
  try {
    const today = rdToday();
    const last = await AsyncStorage.getItem(PROMPT_DAY_KEY);
    if (last === today) return;

    const profile = await getMyCommunityProfile();
    if (!profile.ok || profile.has_username) return;

    await AsyncStorage.setItem(PROMPT_DAY_KEY, today);

    CustomAlert.alert(
      'Que te conozcan en el ranking',
      'Ahora sales como Vecino #…. Elige un apodo (+5 pts) para el podio. No hace falta iniciar sesión con Google.',
      [
        { text: 'Después', style: 'cancel' },
        {
          text: 'Elegir apodo',
          onPress: () => DeviceEventEmitter.emit(OPEN_USERNAME_MODAL_EVENT),
        },
      ],
    );
  } catch {
    // no bloquear el reporte
  }
}
