import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { LevelDef, PlayerState, ArrowDirection, LevelObject, ShardParticle } from '../types';
import { LightBulbCharacter } from './LightBulbCharacter';
import { WorldBackdrop } from './WorldBackdrop';

interface LevelViewProps {
  level: LevelDef;
  player: PlayerState;
  scale: number;
  dynamicObjects: LevelObject[];
  removedPlatforms: Set<string>;
  activeHazardIds: Set<string>;
  collectedFuses?: Set<string>;
  isBlackout?: boolean;
  screenShake?: number;
  deathQuote?: string | null;
  particles?: ShardParticle[];
  alertBanner?: string | null;
  frameCount?: number;
}

function PlatformBlock({
  w,
  h,
  ghost,
  isBlinkingOff,
  isWarning,
}: {
  w: number;
  h: number;
  ghost?: boolean;
  isBlinkingOff?: boolean;
  isWarning?: boolean;
}) {
  const r = Math.min(8, h * 0.22);
  const bolt = Math.max(4, Math.min(7, h * 0.22));
  const face = ghost
    ? (['#64748b88', '#33415566'] as const)
    : isWarning
      ? (['#fb7185', '#9f1239'] as const)
      : isBlinkingOff
        ? (['#1e293b66', '#0f172a44'] as const)
        : (['#8ea4bc', '#3d5168'] as const);
  const side = ghost
    ? (['#47556966', '#1e293b44'] as const)
    : isWarning
      ? (['#be123c', '#4c0519'] as const)
      : (['#334155', '#0f172a'] as const);

  return (
    <View style={{ width: w, height: h }}>
      <View
        style={{
          position: 'absolute',
          left: 3,
          top: h * 0.18,
          width: w,
          height: h,
          borderRadius: r,
          backgroundColor: 'rgba(0,0,0,0.38)',
        }}
      />
      <LinearGradient colors={[...side]} style={{ width: w, height: h, borderRadius: r }} />
      <LinearGradient
        colors={[...face]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: w,
          height: Math.max(10, h * 0.62),
          borderTopLeftRadius: r,
          borderTopRightRadius: r,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 4,
          top: 2,
          right: 4,
          height: 2,
          borderRadius: 1,
          backgroundColor: isWarning ? 'rgba(254,202,202,0.55)' : 'rgba(255,255,255,0.28)',
        }}
      />
      {(
        [
          [6, 5],
          [w - 6 - bolt, 5],
          [6, h - bolt - 4],
          [w - 6 - bolt, h - bolt - 4],
        ] as const
      ).map(([bx, by], i) => (
        <LinearGradient
          key={i}
          colors={isBlinkingOff ? ['#475569', '#1e293b'] : ['#fde68a', '#b45309']}
          style={{
            position: 'absolute',
            left: bx,
            top: by,
            width: bolt,
            height: bolt,
            borderRadius: bolt / 2,
          }}
        />
      ))}
    </View>
  );
}

function BouncePadBlock({ w, h, frame }: { w: number; h: number; frame: number }) {
  const pulse = 1 + Math.sin(frame * 0.2) * 0.04;
  return (
    <View style={{ width: w, height: h * pulse }}>
      <View
        style={{
          position: 'absolute',
          left: 2,
          top: 4,
          width: w,
          height: h,
          borderRadius: 8,
          backgroundColor: 'rgba(250, 204, 21, 0.25)',
        }}
      />
      <LinearGradient
        colors={['#fef08a', '#facc15', '#a16207']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={[styles.bouncePad, { width: w, height: h }]}
      >
        <View style={styles.bounceTerminalL} />
        <View style={styles.bounceTerminalR} />
        <Ionicons name="flash" size={Math.max(14, h * 0.5)} color="#1c1917" />
        <Text style={styles.bounceLabel}>BATERÍA</Text>
      </LinearGradient>
    </View>
  );
}

function FuseItem({ w, h }: { w: number; h: number }) {
  return (
    <View style={[styles.fuseWrap, { width: w, height: h }]}>
      <View style={styles.fuseGlow} />
      <LinearGradient colors={['#7dd3fc', '#0284c7']} style={styles.fuseBody}>
        <Ionicons name="battery-charging" size={Math.max(16, h * 0.55)} color="#ecfeff" />
      </LinearGradient>
    </View>
  );
}

function Spark({ w, h, blackout, frame }: { w: number; h: number; blackout?: boolean; frame: number }) {
  const bolt = Math.max(2.5, w * 0.07);
  const flicker = 0.55 + Math.abs(Math.sin(frame * 0.45)) * 0.45;
  return (
    <View style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={[
          styles.sparkHalo,
          blackout && styles.sparkGlow,
          {
            width: w * (0.85 + flicker * 0.2),
            height: h * (0.85 + flicker * 0.2),
            borderRadius: Math.max(w, h),
            opacity: flicker,
          },
        ]}
      />
      <View style={[styles.zag, { width: bolt, height: h * 0.42, top: 0, left: w * 0.28, transform: [{ rotate: '28deg' }], opacity: flicker }]} />
      <View style={[styles.zag, { width: bolt, height: h * 0.38, top: h * 0.28, left: w * 0.48, transform: [{ rotate: '-40deg' }] }]} />
      <View style={[styles.zag, { width: bolt, height: h * 0.4, top: h * 0.48, left: w * 0.32, transform: [{ rotate: '35deg' }], opacity: 0.7 + flicker * 0.3 }]} />
      <View style={[styles.zagCore, { width: bolt * 0.55, height: h * 0.55, top: h * 0.16, left: w * 0.42 }]} />
    </View>
  );
}

function DecoyArrow({ direction, size }: { direction: ArrowDirection; size: number }) {
  const deg =
    direction === 'down' ? '90deg' : direction === 'up' ? '-90deg' : direction === 'left' ? '180deg' : '0deg';
  return (
    <View style={{ transform: [{ rotate: deg }] }}>
      <Ionicons name="arrow-forward" size={size} color="#f8fafc" />
    </View>
  );
}

export function LevelView2D({
  level,
  player,
  scale,
  dynamicObjects,
  removedPlatforms,
  activeHazardIds,
  collectedFuses = new Set(),
  isBlackout,
  screenShake = 0,
  deathQuote,
  particles = [],
  alertBanner,
  frameCount = 0,
}: LevelViewProps) {
  const s = scale;
  const shakeX = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 1.5 : 0;
  const shakeY = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 1.5 : 0;

  return (
    <View
      style={[
        styles.world,
        {
          width: level.width * s,
          height: level.height * s,
          transform: [{ translateX: shakeX }, { translateY: shakeY }],
        },
      ]}
    >
      <WorldBackdrop width={level.width * s} height={level.height * s} />

      {/* Alerta de trolleo (ej: ¡APAGÓN!, ¡BATERÍA INVERTIDA!) */}
      {alertBanner ? (
        <View style={styles.alertBannerWrap}>
          <LinearGradient colors={['#fde047', '#facc15', '#eab308']} style={styles.alertBannerGrad}>
            <Text style={styles.alertBannerText}>{alertBanner}</Text>
          </LinearGradient>
        </View>
      ) : null}

      {/* Frase criolla de muerte */}
      {deathQuote ? (
        <View style={styles.deathQuoteWrap}>
          <Text style={styles.deathQuoteText}>{deathQuote}</Text>
        </View>
      ) : null}

      {/* Render de objetos del nivel */}
      {dynamicObjects.map((obj) => {
        if (obj.type === 'platform') {
          if (removedPlatforms.has(obj.id)) return null;
          const { x, y, w, h } = obj.rect;

          let isBlinkingOff = false;
          let isWarning = false;
          if (obj.blinking) {
            const cycle = obj.blinking.onDuration + obj.blinking.offDuration;
            const phaseMod = (frameCount + (obj.blinking.offset ?? 0)) % cycle;
            if (phaseMod >= obj.blinking.onDuration) {
              isBlinkingOff = true;
            } else if (phaseMod >= obj.blinking.onDuration - 14) {
              // Últimos 14 frames de encendido: parpadeo rápido de aviso
              isWarning = Math.floor(phaseMod / 3) % 2 === 0;
            }
          }

          return (
            <View
              key={obj.id}
              style={{
                position: 'absolute',
                left: x * s,
                top: y * s,
                opacity: isBlinkingOff ? 0.18 : isWarning ? 0.5 : 1,
              }}
            >
              <PlatformBlock
                w={w * s}
                h={h * s}
                ghost={obj.ghost}
                isBlinkingOff={isBlinkingOff}
                isWarning={isWarning}
              />
            </View>
          );
        }
        if (obj.type === 'bounce_pad') {
          const { x, y, w, h } = obj.rect;
          return (
            <View key={obj.id} style={{ position: 'absolute', left: x * s, top: y * s, zIndex: 12 }}>
              <BouncePadBlock w={w * s} h={h * s} frame={frameCount} />
            </View>
          );
        }
        if (obj.type === 'fuse') {
          if (collectedFuses.has(obj.id)) return null;
          const { x, y, w, h } = obj.rect;
          return (
            <View key={obj.id} style={{ position: 'absolute', left: x * s, top: y * s, zIndex: 14 }}>
              <FuseItem w={w * s} h={h * s} />
            </View>
          );
        }
        if (obj.type === 'hazard') {
          if (obj.spawnOnSwitch && !activeHazardIds.has(obj.id)) return null;
          if (obj.surpriseOnTrigger && !activeHazardIds.has(obj.id)) return null;
          const { x, y, w, h } = obj.rect;
          return (
            <View key={obj.id} style={{ position: 'absolute', left: x * s, top: y * s, zIndex: 15 }}>
              <Spark w={w * s} h={h * s} blackout={isBlackout} frame={frameCount} />
            </View>
          );
        }
        if (obj.type === 'switch') {
          const { x, y, w, h } = obj.rect;
          return (
            <View
              key={obj.id}
              style={{ position: 'absolute', left: x * s, top: y * s, width: w * s, alignItems: 'center' }}
            >
              <LinearGradient
                colors={['#f8fafc', '#94a3b8', '#475569']}
                style={[styles.switchBox, { width: w * s, height: h * s }]}
              >
                <View style={styles.switchPinTL} />
                <View style={styles.switchPinBR} />
                <LinearGradient colors={['#1e293b', '#020617']} style={styles.toggle} />
              </LinearGradient>
              {obj.label ? <Text style={[styles.switchLabel, { fontSize: Math.max(11, 12 * s) }]}>{obj.label}</Text> : null}
            </View>
          );
        }
        if (obj.type === 'exit') {
          const { x, y, w, h } = obj.rect;
          if (!obj.real) {
            return (
              <LinearGradient
                key={obj.id}
                colors={['#4ade80', '#166534', '#14532d']}
                start={{ x: 0.2, y: 0 }}
                end={{ x: 0.9, y: 1 }}
                style={[styles.fakeDoor, { left: x * s, top: y * s, width: w * s, height: h * s }]}
              >
                <View style={styles.doorPanel} />
                <Ionicons name="walk" size={Math.max(20, 22 * s)} color="#ecfdf5" />
                <Text style={[styles.fakeDoorLabel, { fontSize: Math.max(10, 11 * s) }]}>
                  {obj.label ?? 'Salida'}
                </Text>
              </LinearGradient>
            );
          }

          const requiresFuses = obj.requiresFuses ?? 0;
          const isLocked = requiresFuses > 0 && collectedFuses.size < requiresFuses;

          return (
            <View
              key={obj.id}
              style={[
                styles.realDoorWrap,
                isLocked && styles.realDoorLockedWrap,
                { left: x * s - 6, top: y * s - 6, width: w * s + 12, height: h * s + 12, zIndex: 12 },
              ]}
            >
              <LinearGradient
                colors={isLocked ? ['#1e293b', '#0f172a'] : ['#1e293b', '#020617']}
                style={[styles.realDoor, isLocked && styles.realDoorLocked]}
              >
                <View style={styles.hazardStripe} />
                <Ionicons
                  name={isLocked ? 'lock-closed' : 'flash'}
                  size={Math.max(20, 24 * s)}
                  color={isLocked ? '#64748b' : '#facc15'}
                />
                {requiresFuses > 0 ? (
                  <Text style={styles.doorFusesText}>
                    {collectedFuses.size}/{requiresFuses}⚡
                  </Text>
                ) : null}
              </LinearGradient>
            </View>
          );
        }
        if (obj.type === 'arrow') {
          return (
            <View key={obj.id} style={{ position: 'absolute', left: obj.x * s, top: obj.y * s }}>
              <DecoyArrow direction={obj.direction} size={Math.max(32, 38 * s)} />
            </View>
          );
        }
        return null;
      })}

      {/* JUGADOR: Con Squash & Stretch */}
      {particles.length === 0 ? (
        <View
          style={{
            position: 'absolute',
            left: player.x * s,
            top: player.y * s,
            zIndex: 20,
            transform: [
              { scaleX: player.squashX ?? 1 },
              { scaleY: player.squashY ?? 1 },
            ],
          }}
        >
          <LightBulbCharacter
            facing={player.facing}
            dim={player.invuln > 0 && player.invuln % 8 < 4}
            size={player.w * s}
            moving={Math.abs(player.vx) > 0.4}
            onGround={player.onGround}
          />
        </View>
      ) : null}

      {/* Partículas de cristal / explosión al morir */}
      {particles.map((p) => (
        <View
          key={p.id}
          style={{
            position: 'absolute',
            left: p.x * s,
            top: p.y * s,
            width: p.size,
            height: p.size,
            borderRadius: p.size > 7 ? 2 : 1,
            backgroundColor: p.color,
            transform: [{ rotate: `${p.rot}deg` }],
            zIndex: 30,
            shadowColor: '#facc15',
            shadowOpacity: 0.8,
            shadowRadius: 4,
          }}
        />
      ))}

      {/* CAPA DE APAGÓN CRIOLLO (Se va la luz) */}
      {isBlackout ? (
        <View pointerEvents="none" style={styles.blackoutOverlay}>
          <View
            style={[
              styles.lanternOuter,
              {
                left: player.x * s - 55,
                top: player.y * s - 55,
                width: player.w * s + 110,
                height: player.h * s + 110,
              },
            ]}
          />
          <View
            style={[
              styles.lanternRing,
              {
                left: player.x * s - 32,
                top: player.y * s - 32,
                width: player.w * s + 64,
                height: player.h * s + 64,
              },
            ]}
          />
          <View style={styles.blackoutWarning}>
            <Ionicons name="flash-off" size={18} color="#facc15" />
            <Text style={styles.blackoutText}>¡SE FUE LA LUZ!</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  world: {
    backgroundColor: '#071018',
    position: 'relative',
    overflow: 'hidden',
  },
  zag: {
    position: 'absolute',
    backgroundColor: '#e0f2fe',
    borderRadius: 1,
    shadowColor: '#38bdf8',
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  zagCore: {
    position: 'absolute',
    backgroundColor: '#fff',
    borderRadius: 1,
    opacity: 0.9,
  },
  sparkHalo: {
    position: 'absolute',
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
  },
  sparkGlow: {
    backgroundColor: 'rgba(56, 189, 248, 0.4)',
    shadowColor: '#38bdf8',
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 8,
  },
  bouncePad: {
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 251, 235, 0.35)',
  },
  bounceTerminalL: {
    position: 'absolute',
    top: -4,
    left: 8,
    width: 6,
    height: 4,
    backgroundColor: '#0f172a',
    borderRadius: 1,
  },
  bounceTerminalR: {
    position: 'absolute',
    top: -4,
    right: 8,
    width: 6,
    height: 4,
    backgroundColor: '#dc2626',
    borderRadius: 1,
  },
  bounceLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.5,
  },
  fuseWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fuseGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(56, 189, 248, 0.28)',
    borderRadius: 14,
  },
  fuseBody: {
    width: '78%',
    height: '78%',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchPinTL: {
    position: 'absolute',
    top: 5,
    left: 6,
    width: 6,
    height: 6,
    backgroundColor: '#facc15',
  },
  switchPinBR: {
    position: 'absolute',
    bottom: 5,
    right: 6,
    width: 6,
    height: 6,
    backgroundColor: '#facc15',
  },
  toggle: {
    width: '42%',
    height: 8,
    backgroundColor: '#0f172a',
    borderRadius: 3,
  },
  switchLabel: {
    marginTop: 4,
    color: '#e2e8f0',
    fontWeight: '800',
  },
  fakeDoor: {
    position: 'absolute',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(220, 252, 231, 0.35)',
  },
  doorPanel: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: 8,
    bottom: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  fakeDoorLabel: {
    color: '#fff',
    fontWeight: '800',
  },
  realDoorWrap: {
    position: 'absolute',
    borderRadius: 6,
    borderWidth: 3,
    borderColor: 'rgba(250, 204, 21, 0.45)',
    padding: 3,
  },
  realDoorLockedWrap: {
    borderColor: 'rgba(100, 116, 139, 0.4)',
  },
  realDoor: {
    flex: 1,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#facc15',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  hazardStripe: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 7,
    backgroundColor: '#facc15',
    opacity: 0.85,
  },
  realDoorLocked: {
    borderColor: '#475569',
  },
  doorFusesText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#38bdf8',
    marginTop: 2,
  },
  deathQuoteWrap: {
    position: 'absolute',
    top: 24,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(225, 29, 72, 0.95)',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    zIndex: 50,
    borderWidth: 1.5,
    borderColor: '#f43f5e',
  },
  deathQuoteText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
  },
  alertBannerWrap: {
    position: 'absolute',
    top: 14,
    alignSelf: 'center',
    zIndex: 45,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  alertBannerGrad: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  alertBannerText: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  blackoutOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(3, 7, 18, 0.94)',
    zIndex: 10,
  },
  lanternOuter: {
    position: 'absolute',
    borderRadius: 200,
    backgroundColor: 'rgba(250, 204, 21, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.12)',
  },
  lanternRing: {
    position: 'absolute',
    borderRadius: 100,
    borderWidth: 2,
    borderColor: 'rgba(250, 204, 21, 0.45)',
    backgroundColor: 'rgba(250, 204, 21, 0.12)',
  },
  blackoutWarning: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#facc15',
  },
  blackoutText: {
    color: '#facc15',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
