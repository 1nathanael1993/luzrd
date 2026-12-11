import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getLevelById, LIGHT_DEVIL_LEVELS } from '@/features/light-devil/levels';
import { useLightDevilGame } from '@/features/light-devil/hooks/useLightDevilGame';
import { GameHud } from '@/features/light-devil/components/GameHud';
import { ControlPad } from '@/features/light-devil/components/ControlPad';
import { LevelView } from '@/features/light-devil/components/LevelView';
import { GameOverModal } from '@/features/light-devil/components/GameOverModal';
import { WinModal } from '@/features/light-devil/components/WinModal';
import { FallbackAdOverlay } from '@/features/light-devil/components/FallbackAdOverlay';
import { saveLevelCompleted } from '@/features/light-devil/storage';
import { medalsForLevelClear, unlockMedals } from '@/features/light-devil/medals/storage';
import { LIGHT_DEVIL_MEDALS, type MedalId } from '@/features/light-devil/medals/catalog';
import {
  canUseNativeAds,
  preloadRewardedAd,
  showNativeRewardedAd,
} from '@/features/light-devil/ads/rewardedAd';
import { initLightDevilAudio } from '@/features/light-devil/audio/sfx';
import { addBreadcrumb } from '@/lib/sentry';
import { GAME_COLORS, TOTAL_LEVELS } from '@/features/light-devil/constants';
import { CustomAlert } from '@/components/CustomAlert';

export default function LightDevilPlayScreen() {
  const { level: levelParam } = useLocalSearchParams<{ level?: string }>();
  const levelId = Math.max(1, parseInt(levelParam ?? '1', 10) || 1);
  const level = useMemo(
    () => getLevelById(levelId) ?? LIGHT_DEVIL_LEVELS[0],
    [levelId],
  );
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [stageH, setStageH] = useState(height * 0.62);
  const savedWin = React.useRef(false);
  const [freshMedals, setFreshMedals] = useState<MedalId[]>([]);
  const [adBusy, setAdBusy] = useState(false);
  const [fallbackAd, setFallbackAd] = useState(false);

  const game = useLightDevilGame(level);

  const scale = useMemo(() => {
    const maxW = width;
    const maxH = Math.max(240, stageH);
    return Math.min(maxW / level.width, maxH / level.height);
  }, [width, stageH, level.width, level.height]);

  React.useEffect(() => {
    void preloadRewardedAd();
    void initLightDevilAudio();
  }, []);

  React.useEffect(() => {
    if (game.phase !== 'complete' || savedWin.current) return;
    savedWin.current = true;
    void (async () => {
      const progress = await saveLevelCompleted(level.id);
      const ids = medalsForLevelClear({
        levelId: level.id,
        usedSwitch: game.runFlags.usedSwitch,
        diedToFakeExit: game.runFlags.diedToFakeExit,
        deaths: game.runFlags.deaths,
        bestCompleted: progress.bestCompleted,
      });
      const unlocked = await unlockMedals(ids);
      setFreshMedals(unlocked);
      addBreadcrumb('light-devil.level.complete', {
        level: level.id,
        medals: unlocked,
      });
    })();
  }, [game.phase, level.id, game.runFlags]);

  React.useEffect(() => {
    if (game.phase === 'gameover') {
      void unlockMedals(['se-fue-la-luz']);
    }
  }, [game.phase]);

  React.useEffect(() => {
    savedWin.current = false;
    setFreshMedals([]);
  }, [level.id]);

  const goNext = useCallback(() => {
    if (level.id >= TOTAL_LEVELS) {
      router.replace('/light-devil' as any);
      return;
    }
    router.replace({
      pathname: '/light-devil/play',
      params: { level: String(level.id + 1) },
    } as any);
  }, [level.id, router]);

  const grantContinue = useCallback(async () => {
    game.continueAfterAd();
    const unlocked = await unlockMedals(['vi-el-anuncio']);
    if (unlocked.length) setFreshMedals((m) => [...m, ...unlocked]);
    addBreadcrumb('light-devil.ad.rewarded', { level: level.id });
  }, [game, level.id]);

  const handleWatchAd = useCallback(async () => {
    if (adBusy) return;
    setAdBusy(true);
    addBreadcrumb('light-devil.ad.request', { level: level.id, native: canUseNativeAds() });

    if (canUseNativeAds()) {
      const res = await showNativeRewardedAd();
      setAdBusy(false);
      if (res.ok) {
        await grantContinue();
        return;
      }
      if (res.reason === 'skipped') {
        CustomAlert.alert('Anuncio', 'Tienes que verlo completo para continuar.');
        return;
      }
    }

    setFallbackAd(true);
    setAdBusy(false);
  }, [adBusy, grantContinue, level.id]);

  const onFallbackDone = useCallback(() => {
    setFallbackAd(false);
    void grantContinue();
  }, [grantContinue]);

  if (!getLevelById(levelId)) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.fallbackText}>Nivel no encontrado</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Volver</Text>
        </Pressable>
      </View>
    );
  }

  const controlsDisabled = game.phase !== 'playing';
  const medalLine = freshMedals
    .map((id) => LIGHT_DEVIL_MEDALS.find((m) => m.id === id)?.title)
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <Stack.Screen options={{ headerShown: false, title: '' }} />
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <GameHud
          levelNumber={level.id}
          levelTitle={level.title}
          lives={game.lives}
          onBack={() => router.back()}
        />

        <View
          style={styles.stageWrap}
          onLayout={(e) => setStageH(e.nativeEvent.layout.height)}
        >
          <LevelView
            level={level}
            player={game.player}
            scale={scale}
            dynamicObjects={game.dynamicObjects}
            removedPlatforms={game.removedPlatforms}
            activeHazardIds={game.activeHazardIds}
            collectedFuses={game.collectedFuses}
            isBlackout={game.isBlackout}
            screenShake={game.screenShake}
            deathQuote={game.deathQuote}
            particles={game.particles}
            alertBanner={game.alertBanner}
            frameCount={game.frameCount}
          />
        </View>

        <ControlPad
          disabled={controlsDisabled}
          controlsInverted={game.controlsInverted}
          onLeftIn={(v) => game.setInput({ left: v })}
          onRightIn={(v) => game.setInput({ right: v })}
          onJumpIn={(held) => game.setInput({ jumpHeld: held, jumpPressed: held })}
        />

        <GameOverModal
          visible={game.phase === 'gameover' && !fallbackAd}
          busy={adBusy}
          onWatchAdContinue={handleWatchAd}
          onRestartFromZero={game.restartFromZero}
        />
        <WinModal
          visible={game.phase === 'complete'}
          levelId={level.id}
          isLast={level.id >= TOTAL_LEVELS}
          medalLine={medalLine}
          onNext={goNext}
        />
        <FallbackAdOverlay
          visible={fallbackAd}
          onFinished={onFallbackDone}
          onCancel={() => setFallbackAd(false)}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#071018',
  },
  stageWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#071018',
  },
  fallback: {
    flex: 1,
    backgroundColor: GAME_COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: { color: '#fff', marginBottom: 12 },
  link: { color: '#facc15' },
});
