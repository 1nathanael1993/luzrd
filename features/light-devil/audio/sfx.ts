/**
 * Juice de audio + háptica. Sin assets externos: tonos cortos en memoria + vibración.
 */
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

type SfxKind = 'jump' | 'land' | 'death' | 'win' | 'blackout' | 'bounce' | 'switch' | 'spark';

let Audio: typeof import('expo-av').Audio | null = null;
try {
  // Carga opcional: si expo-av aún no está, solo háptica.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Audio = require('expo-av').Audio;
} catch {
  Audio = null;
}

function wavDataUri(freq: number, ms: number, volume = 0.22): string {
  const sampleRate = 22050;
  const n = Math.floor((sampleRate * ms) / 1000);
  const dataSize = n * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);
  for (let i = 0; i < n; i += 1) {
    const t = i / sampleRate;
    const env = Math.min(1, i / 200) * Math.max(0, 1 - i / n);
    const sample = Math.sin(2 * Math.PI * freq * t) * volume * env;
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const b64 =
    typeof globalThis.btoa === 'function'
      ? globalThis.btoa(binary)
      : // fallback mínimo
        (() => {
          const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
          let out = '';
          for (let i = 0; i < bytes.length; i += 3) {
            const a = bytes[i];
            const b = bytes[i + 1] ?? 0;
            const c = bytes[i + 2] ?? 0;
            const n = (a << 16) | (b << 8) | c;
            out += chars[(n >> 18) & 63] + chars[(n >> 12) & 63];
            out += i + 1 < bytes.length ? chars[(n >> 6) & 63] : '=';
            out += i + 2 < bytes.length ? chars[n & 63] : '=';
          }
          return out;
        })();
  return `data:audio/wav;base64,${b64}`;
}

const TONES: Record<SfxKind, { f: number; ms: number; v: number; haptic?: 'light' | 'medium' | 'heavy' | 'success' | 'error' }> = {
  jump: { f: 520, ms: 70, v: 0.18, haptic: 'light' },
  land: { f: 180, ms: 50, v: 0.14, haptic: 'light' },
  death: { f: 110, ms: 220, v: 0.28, haptic: 'error' },
  win: { f: 660, ms: 160, v: 0.22, haptic: 'success' },
  blackout: { f: 90, ms: 280, v: 0.25, haptic: 'heavy' },
  bounce: { f: 740, ms: 90, v: 0.2, haptic: 'medium' },
  switch: { f: 420, ms: 60, v: 0.16, haptic: 'medium' },
  spark: { f: 980, ms: 40, v: 0.12, haptic: 'light' },
};

let ready = false;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cache = new Map<SfxKind, any>();

export async function initLightDevilAudio() {
  if (!Audio || ready) return;
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
    for (const kind of Object.keys(TONES) as SfxKind[]) {
      const { f, ms, v } = TONES[kind];
      const { sound } = await Audio.Sound.createAsync(
        { uri: wavDataUri(f, ms, v) },
        { shouldPlay: false, volume: 0.85 },
      );
      cache.set(kind, sound);
    }
    ready = true;
  } catch {
    ready = false;
  }
}

async function haptic(kind: NonNullable<(typeof TONES)[SfxKind]['haptic']>) {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'success') await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (kind === 'error') await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    else if (kind === 'heavy') await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    else if (kind === 'medium') await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    /* ignore */
  }
}

export function playSfx(kind: SfxKind) {
  const tone = TONES[kind];
  void haptic(tone.haptic ?? 'light');
  const sound = cache.get(kind);
  if (!sound) return;
  void (async () => {
    try {
      await sound.setPositionAsync(0);
      await sound.playAsync();
    } catch {
      /* ignore */
    }
  })();
}
