import Constants from 'expo-constants';
import { addBreadcrumb, captureException } from '@/lib/sentry';
import { ADMOB_TEST } from '../constants';

export type RewardedAdResult =
  | { ok: true; source: 'admob' | 'expo-go-fallback' }
  | { ok: false; reason: 'skipped' | 'failed' | 'unavailable' };

function isExpoGo(): boolean {
  return (
    Constants.appOwnership === 'expo' ||
    Constants.executionEnvironment === 'storeClient'
  );
}

export function rewardedAdUnitId(): string {
  const fromEnv = (process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID ?? '').trim();
  return fromEnv || ADMOB_TEST.rewarded;
}

export function canUseNativeAds(): boolean {
  return !isExpoGo();
}

let nativeReady = false;

/**
 * Precarga AdMob si el binario nativo lo incluye.
 * En Expo Go no hace nada (el fallback cubre el flujo).
 */
export async function preloadRewardedAd(): Promise<void> {
  if (isExpoGo()) {
    addBreadcrumb('light-devil.ad.preload', { source: 'skipped-expo-go' });
    return;
  }
  try {
    const ads = require('react-native-google-mobile-ads') as any;
    await ads.default().initialize();
    const RewardedAd = ads.RewardedAd;
    const AdEventType = ads.AdEventType;
    const RewardedAdEventType = ads.RewardedAdEventType;
    const ad = RewardedAd.createForAdRequest(rewardedAdUnitId(), {
      requestNonPersonalizedAdsOnly: true,
    });
    await new Promise<void>((resolve) => {
      const unsub = ad.addAdEventListener(AdEventType.LOADED, () => {
        unsub();
        nativeReady = true;
        resolve();
      });
      const fail = ad.addAdEventListener(AdEventType.ERROR, () => {
        fail();
        resolve();
      });
      void RewardedAdEventType;
      ad.load();
      setTimeout(resolve, 8000);
    });
    addBreadcrumb('light-devil.ad.preload', { ready: nativeReady });
  } catch (err) {
    addBreadcrumb('light-devil.ad.preload', { error: true });
    captureException(err, { where: 'light-devil.preloadRewardedAd' });
  }
}

/**
 * Muestra rewarded. En nativo usa AdMob; si falla o estás en Expo Go,
 * el caller debe mostrar `FallbackAdOverlay`.
 */
export async function showNativeRewardedAd(): Promise<RewardedAdResult> {
  if (isExpoGo()) {
    return { ok: false, reason: 'unavailable' };
  }
  try {
    const ads = require('react-native-google-mobile-ads') as any;
    const RewardedAd = ads.RewardedAd;
    const AdEventType = ads.AdEventType;
    const RewardedAdEventType = ads.RewardedAdEventType;
    const ad = RewardedAd.createForAdRequest(rewardedAdUnitId(), {
      requestNonPersonalizedAdsOnly: true,
    });

    const result = await new Promise<RewardedAdResult>((resolve) => {
      let earned = false;
      const finish = (r: RewardedAdResult) => {
        resolve(r);
      };
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      });
      ad.addAdEventListener(AdEventType.CLOSED, () => {
        finish(earned ? { ok: true, source: 'admob' } : { ok: false, reason: 'skipped' });
      });
      ad.addAdEventListener(AdEventType.ERROR, () => {
        finish({ ok: false, reason: 'failed' });
      });
      ad.addAdEventListener(AdEventType.LOADED, () => {
        void ad.show();
      });
      ad.load();
      setTimeout(() => finish({ ok: false, reason: 'failed' }), 12000);
    });
    addBreadcrumb('light-devil.ad.show', result);
    return result;
  } catch (err) {
    captureException(err, { where: 'light-devil.showNativeRewardedAd' });
    addBreadcrumb('light-devil.ad.show', { error: true });
    return { ok: false, reason: 'failed' };
  }
}
