import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** Cielo de SD: estrellas, postes, ventanas y neón criollo. */
export function WorldBackdrop({ width, height }: { width: number; height: number }) {
  const pulse = useSharedValue(0.35);
  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.3, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [pulse]);

  const neonStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  const stars = [
    [0.08, 0.06, 1.6],
    [0.18, 0.11, 1.2],
    [0.32, 0.04, 2],
    [0.45, 0.09, 1.1],
    [0.58, 0.05, 1.7],
    [0.71, 0.12, 1.3],
    [0.84, 0.07, 1.9],
    [0.93, 0.15, 1.2],
    [0.12, 0.2, 1],
    [0.27, 0.17, 1.4],
    [0.5, 0.22, 1.1],
    [0.66, 0.19, 1.6],
    [0.79, 0.24, 1],
    [0.4, 0.14, 2.2],
  ] as const;

  const buildings = [
    { w: 0.07, h: 0.12, win: true },
    { w: 0.05, h: 0.2, win: false },
    { w: 0.1, h: 0.15, win: true },
    { w: 0.04, h: 0.24, win: true },
    { w: 0.09, h: 0.13, win: false },
    { w: 0.06, h: 0.19, win: true },
    { w: 0.12, h: 0.11, win: true },
    { w: 0.05, h: 0.17, win: false },
    { w: 0.08, h: 0.14, win: true },
  ];

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { width, height }]}>
      <LinearGradient
        colors={['#020617', '#0b1a2e', '#132a40', '#0a1624', '#061018']}
        locations={[0, 0.28, 0.55, 0.78, 1]}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View style={[styles.neonBand, neonStyle, { top: height * 0.38, height: height * 0.28 }]}>
        <LinearGradient
          colors={['transparent', 'rgba(250, 204, 21, 0.14)', 'rgba(56, 189, 248, 0.08)', 'transparent']}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {stars.map(([x, y, r], i) => (
        <Twinkle key={i} left={width * x} top={height * y} size={r} delay={i * 110} warm={i % 4 === 0} />
      ))}

      {/* Poste + transformador */}
      <View style={[styles.pole, { left: width * 0.12, bottom: height * 0.1, height: height * 0.34 }]} />
      <View style={[styles.crossarm, { left: width * 0.08, bottom: height * 0.4 }]} />
      <View style={[styles.transformer, { left: width * 0.1, bottom: height * 0.36 }]} />

      <View style={[styles.skyline, { bottom: height * 0.06 }]}>
        {buildings.map((b, i) => (
          <View
            key={i}
            style={[
              styles.bldg,
              {
                width: width * b.w,
                height: height * b.h,
                marginLeft: i === 0 ? width * 0.03 : 3,
              },
            ]}
          >
            {b.win
              ? [0, 1, 2].map((row) => (
                  <View key={row} style={styles.winRow}>
                    <View style={[styles.win, row % 2 === i % 2 && styles.winOn]} />
                    <View style={[styles.win, (row + i) % 3 === 0 && styles.winOn]} />
                  </View>
                ))
              : null}
          </View>
        ))}
      </View>

      <View
        style={[
          styles.cable,
          { top: height * 0.14, width: width * 0.7, left: -10, transform: [{ rotate: '-7deg' }] },
        ]}
      />
      <View
        style={[
          styles.cable,
          { top: height * 0.18, width: width * 0.75, left: 30, transform: [{ rotate: '5deg' }] },
        ]}
      />

      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.55)']}
        style={[styles.vignette, { height: height * 0.24 }]}
      />
      <LinearGradient
        colors={['rgba(0,0,0,0.35)', 'transparent']}
        style={[styles.topVignette, { height: height * 0.12 }]}
      />
    </View>
  );
}

function Twinkle({
  left,
  top,
  size,
  delay,
  warm,
}: {
  left: number;
  top: number;
  size: number;
  delay: number;
  warm?: boolean;
}) {
  const o = useSharedValue(0.4);
  useEffect(() => {
    o.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 600 + delay * 0.2 }),
          withTiming(0.25, { duration: 700 }),
        ),
        -1,
        false,
      ),
    );
  }, [delay, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View
      style={[
        style,
        {
          position: 'absolute',
          left,
          top,
          width: size,
          height: size,
          borderRadius: size,
          backgroundColor: warm ? '#fde68a' : '#e2e8f0',
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  neonBand: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  skyline: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    opacity: 0.55,
  },
  bldg: {
    backgroundColor: '#020617',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    paddingTop: 4,
    gap: 3,
  },
  winRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    marginBottom: 3,
  },
  win: {
    width: 4,
    height: 4,
    backgroundColor: '#1e293b',
    borderRadius: 0.5,
  },
  winOn: {
    backgroundColor: '#facc15',
    opacity: 0.85,
  },
  pole: {
    position: 'absolute',
    width: 5,
    backgroundColor: '#334155',
    borderRadius: 1,
  },
  crossarm: {
    position: 'absolute',
    width: 36,
    height: 4,
    backgroundColor: '#475569',
    borderRadius: 1,
  },
  transformer: {
    position: 'absolute',
    width: 16,
    height: 12,
    backgroundColor: '#64748b',
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#94a3b8',
  },
  cable: {
    position: 'absolute',
    height: 1.5,
    backgroundColor: 'rgba(148, 163, 184, 0.28)',
    borderRadius: 1,
  },
  vignette: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  topVignette: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
});
