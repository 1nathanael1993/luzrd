import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

interface Props {
  facing?: 1 | -1;
  dim?: boolean;
  size?: number;
  moving?: boolean;
  onGround?: boolean;
}

/** Bombillo vivo: glow pulsante, patas que corren, squash implícito desde afuera. */
export function LightBulbCharacter({
  facing = 1,
  dim,
  size = 48,
  moving,
  onGround = true,
}: Props) {
  const s = size / 48;
  const glow = useSharedValue(0.22);
  const leg = useSharedValue(0);
  const bob = useSharedValue(0);

  useEffect(() => {
    glow.value = withRepeat(
      withSequence(
        withTiming(0.42, { duration: 700, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.18, { duration: 700, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [glow]);

  useEffect(() => {
    if (moving && onGround) {
      leg.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 120 }),
          withTiming(-1, { duration: 120 }),
        ),
        -1,
        false,
      );
      bob.value = withRepeat(
        withSequence(
          withTiming(-1.5, { duration: 120 }),
          withTiming(0, { duration: 120 }),
        ),
        -1,
        false,
      );
    } else {
      leg.value = withTiming(0, { duration: 100 });
      bob.value = withTiming(0, { duration: 100 });
    }
  }, [moving, onGround, leg, bob]);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: 0.92 + glow.value * 0.35 }],
  }));

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bob.value }],
  }));

  const legLStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${leg.value * 18}deg` }],
  }));
  const legRStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-leg.value * 18}deg` }],
  }));

  return (
    <View
      style={[
        styles.root,
        {
          width: 48 * s,
          height: 58 * s,
          opacity: dim ? 0.4 : 1,
          transform: [{ scaleX: facing }],
        },
      ]}
    >
      <Animated.View
        style={[
          styles.halo,
          glowStyle,
          {
            width: 58 * s,
            height: 58 * s,
            borderRadius: 29 * s,
            left: -5 * s,
            top: -8 * s,
          },
        ]}
      />
      <Animated.View style={bodyStyle}>
        <LinearGradient
          colors={['#fff9d6', '#facc15', '#ea580c']}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={[
            styles.head,
            {
              width: 42 * s,
              height: 42 * s,
              borderRadius: 21 * s,
              borderWidth: 1.5 * s,
            },
          ]}
        >
          <View
            style={[
              styles.spec,
              {
                top: 5 * s,
                left: 7 * s,
                width: 12 * s,
                height: 8 * s,
                borderRadius: 6 * s,
              },
            ]}
          />
          <View
            style={[
              styles.brow,
              {
                top: 11 * s,
                left: 7 * s,
                width: 11 * s,
                height: 2.8 * s,
                transform: [{ rotate: '-32deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.brow,
              {
                top: 11 * s,
                right: 7 * s,
                width: 11 * s,
                height: 2.8 * s,
                transform: [{ rotate: '32deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.eye,
              { top: 18 * s, left: 11 * s, width: 4.4 * s, height: 4.4 * s, borderRadius: 3 * s },
            ]}
          />
          <View
            style={[
              styles.eye,
              { top: 18 * s, right: 11 * s, width: 4.4 * s, height: 4.4 * s, borderRadius: 3 * s },
            ]}
          />
          <View
            style={[
              styles.mouth,
              { bottom: 8 * s, left: 14 * s, width: 14 * s, height: 2.4 * s },
            ]}
          />
        </LinearGradient>
        <LinearGradient
          colors={['#e2e8f0', '#64748b', '#1e293b']}
          style={[styles.screw, { width: 16 * s, height: 7 * s, borderRadius: 2 * s }]}
        >
          <View style={[styles.thread, { top: 2 * s }]} />
          <View style={[styles.thread, { top: 4.2 * s }]} />
        </LinearGradient>
        <View style={[styles.legs, { gap: 9 * s }]}>
          <Animated.View style={legLStyle}>
            <LinearGradient
              colors={['#94a3b8', '#0f172a']}
              style={[styles.leg, { width: 3.2 * s, height: 10 * s }]}
            />
          </Animated.View>
          <Animated.View style={legRStyle}>
            <LinearGradient
              colors={['#94a3b8', '#0f172a']}
              style={[styles.leg, { width: 3.2 * s, height: 10 * s }]}
            />
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center' },
  halo: {
    position: 'absolute',
    backgroundColor: '#facc15',
  },
  head: {
    borderColor: 'rgba(255, 251, 235, 0.7)',
    overflow: 'hidden',
  },
  spec: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
  },
  brow: {
    position: 'absolute',
    backgroundColor: '#1c1917',
    borderRadius: 1,
  },
  eye: {
    position: 'absolute',
    backgroundColor: '#1c1917',
  },
  mouth: {
    position: 'absolute',
    backgroundColor: '#1c1917',
    borderRadius: 1,
  },
  screw: {
    marginTop: -1,
    alignSelf: 'center',
    overflow: 'hidden',
  },
  thread: {
    position: 'absolute',
    left: 1,
    right: 1,
    height: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
  },
  legs: { flexDirection: 'row', marginTop: 1, justifyContent: 'center' },
  leg: { borderRadius: 1 },
});
