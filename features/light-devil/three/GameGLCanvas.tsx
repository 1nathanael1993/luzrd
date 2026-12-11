import React, { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';
import type { LevelObject } from '../types';
import { to3D, type WorldSnap } from './worldSnap';

export const isGLAvailable = typeof GLView === 'function';

type Props = {
  width: number;
  height: number;
  snapRef: React.MutableRefObject<WorldSnap>;
  onFatal?: () => void;
  onReady?: () => void;
};

type Live = {
  root: THREE.Object3D;
  mats: THREE.MeshStandardMaterial[];
};

function std(
  color: number,
  opts: { emissive?: number; emissiveIntensity?: number; metalness?: number; roughness?: number; opacity?: number } = {},
) {
  const opacity = opts.opacity ?? 1;
  return new THREE.MeshStandardMaterial({
    color,
    emissive: new THREE.Color(opts.emissive ?? 0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    metalness: opts.metalness ?? 0.35,
    roughness: opts.roughness ?? 0.45,
    transparent: opacity < 1,
    opacity,
  });
}

function colorOf(obj: LevelObject, flags: { off?: boolean; warning?: boolean; locked?: boolean }) {
  if (obj.type === 'platform') {
    if (flags.warning) return { color: 0xef4444, emissive: 0xff2244, ei: 0.9, metal: 0.4, rough: 0.35 };
    if (flags.off) return { color: 0x1e293b, emissive: 0x000000, ei: 0, metal: 0.2, rough: 0.8, opacity: 0.2 };
    if (obj.ghost) return { color: 0x94a3b8, emissive: 0x64748b, ei: 0.15, metal: 0.1, rough: 0.3, opacity: 0.45 };
    return { color: 0x8fa3b8, emissive: 0x243044, ei: 0.08, metal: 0.72, rough: 0.28 };
  }
  if (obj.type === 'bounce_pad') return { color: 0xfacc15, emissive: 0xf59e0b, ei: 0.75, metal: 0.55, rough: 0.25 };
  if (obj.type === 'fuse') return { color: 0x38bdf8, emissive: 0x0ea5e9, ei: 1.1, metal: 0.3, rough: 0.25 };
  if (obj.type === 'hazard') return { color: 0xe0f2fe, emissive: 0x38bdf8, ei: 1.6, metal: 0.1, rough: 0.2 };
  if (obj.type === 'switch') return { color: 0xe2e8f0, emissive: 0xfacc15, ei: 0.25, metal: 0.65, rough: 0.3 };
  if (obj.type === 'exit') {
    if (!obj.real) return { color: 0x166534, emissive: 0x22c55e, ei: 0.45, metal: 0.45, rough: 0.35 };
    if (flags.locked) return { color: 0x334155, emissive: 0x64748b, ei: 0.2, metal: 0.6, rough: 0.4 };
    return { color: 0x111827, emissive: 0xfacc15, ei: 0.95, metal: 0.7, rough: 0.25 };
  }
  return { color: 0xcbd5e1, emissive: 0x000000, ei: 0, metal: 0.3, rough: 0.5 };
}

function depthOf(obj: LevelObject) {
  if (obj.type === 'platform') return 36;
  if (obj.type === 'exit') return 24;
  if (obj.type === 'bounce_pad') return 28;
  return 20;
}

function makePlayer() {
  const g = new THREE.Group();
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(26, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(16, 24, 24),
    std(0xffd54a, { emissive: 0xf5b700, emissiveIntensity: 0.85, metalness: 0.05, roughness: 0.18 }),
  );
  glass.castShadow = true;
  const spec = new THREE.Mesh(
    new THREE.SphereGeometry(4.5, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.65 }),
  );
  spec.position.set(-5, 7, 12);
  const screw = new THREE.Mesh(
    new THREE.CylinderGeometry(5.8, 6.4, 8, 12),
    std(0x94a3b8, { metalness: 0.95, roughness: 0.25 }),
  );
  screw.position.y = -19;
  screw.castShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 10, 6), std(0x334155, { metalness: 0.5, roughness: 0.5 }));
  const legR = leg.clone();
  leg.position.set(-5, -27, 0);
  legR.position.set(5, -27, 0);
  const bulbLight = new THREE.PointLight(0xffd24a, 2.4, 260, 2);
  bulbLight.name = 'bulbLight';
  bulbLight.position.set(0, 2, 12);
  g.add(glow, glass, spec, screw, leg, legR, bulbLight);
  return g;
}

function makeEnv(scene: THREE.Scene, w: number, h: number) {
  scene.background = new THREE.Color(0x071018);
  scene.fog = new THREE.Fog(0x071018, 520, 1400);

  const hemi = new THREE.HemisphereLight(0xb8d4ff, 0x1a1208, 0.55);
  const key = new THREE.DirectionalLight(0xffe6c0, 1.15);
  key.position.set(w * 0.55, h * 0.2, 280);
  key.castShadow = false;
  const fill = new THREE.DirectionalLight(0x5aa8ff, 0.35);
  fill.position.set(-120, -h * 0.1, 180);
  const rim = new THREE.PointLight(0xfacc15, 1.4, 520, 2);
  rim.position.set(w * 0.72, -h * 0.25, 60);
  scene.add(hemi, key, fill, rim);

  // Cielo / pared trasera con bandas de color (volumen)
  const bands = [
    { y: -h * 0.15, c: 0x0a1522, hh: h * 0.55 },
    { y: -h * 0.55, c: 0x102033, hh: h * 0.4 },
    { y: -h * 0.85, c: 0x15263a, hh: h * 0.35 },
  ];
  for (const b of bands) {
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 2.8, b.hh),
      new THREE.MeshStandardMaterial({ color: b.c, metalness: 0.05, roughness: 0.95 }),
    );
    wall.position.set(w / 2, b.y, -90);
    scene.add(wall);
  }

  // Skyline
  for (let i = 0; i < 10; i += 1) {
    const bh = 48 + (i % 5) * 22;
    const bw = 16 + (i % 3) * 10;
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, 24),
      std(0x0b121c, { emissive: i % 2 === 0 ? 0xfacc15 : 0x38bdf8, emissiveIntensity: 0.06, metalness: 0.3, roughness: 0.8 }),
    );
    bldg.position.set(18 + i * (w / 9), -h + bh / 2, -58);
    scene.add(bldg);
  }

  // Suelo industrial
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 2.2, 420),
    std(0x0d1520, { metalness: 0.4, roughness: 0.85 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(w / 2, -h - 2, 40);
  scene.add(floor);

  return { hemi, key, fill, rim };
}

function buildObject(obj: LevelObject): Live | null {
  if (obj.type === 'trigger_zone' || obj.type === 'arrow') return null;
  const d = depthOf(obj);
  const { w, h } = obj.rect;
  const c = colorOf(obj, {});
  const mat = std(c.color, {
    emissive: c.emissive,
    emissiveIntensity: c.ei,
    metalness: c.metal,
    roughness: c.rough,
    opacity: c.opacity,
  });

  if (obj.type === 'platform') {
    const root = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(Math.max(8, w), Math.max(8, h), d), mat);
    body.castShadow = true;
    body.receiveShadow = true;
    // Cara superior más clara (bisel)
    const topMat = std(0xdbe7f3, { metalness: 0.55, roughness: 0.22, emissive: 0xfacc15, emissiveIntensity: 0.12 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(Math.max(6, w - 2), Math.max(2, h * 0.28), d + 2), topMat);
    top.position.y = h * 0.28;
    // Tornillos
    const boltMat = std(0xfacc15, { metalness: 0.9, roughness: 0.25, emissive: 0xf59e0b, emissiveIntensity: 0.35 });
    const boltGeo = new THREE.CylinderGeometry(2.2, 2.2, 3, 8);
    const bolts = [
      [-w * 0.38, h * 0.15, d * 0.42],
      [w * 0.38, h * 0.15, d * 0.42],
      [-w * 0.38, -h * 0.15, d * 0.42],
      [w * 0.38, -h * 0.15, d * 0.42],
    ] as const;
    for (const [bx, by, bz] of bolts) {
      const bolt = new THREE.Mesh(boltGeo, boltMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(bx, by, bz);
      root.add(bolt);
    }
    root.add(body, top);
    return { root, mats: [mat, topMat, boltMat] };
  }

  if (obj.type === 'hazard') {
    const root = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(Math.min(w, h) * 0.32, 0), mat);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(Math.min(w, h) * 0.48, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.2, depthWrite: false }),
    );
    const light = new THREE.PointLight(0x7dd3fc, 1.6, 120, 2);
    root.add(halo, core, light);
    return { root, mats: [mat] };
  }

  if (obj.type === 'fuse') {
    const root = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, h) * 0.28, Math.min(w, h) * 0.28, Math.max(10, h * 0.7), 12),
      mat,
    );
    const light = new THREE.PointLight(0x38bdf8, 1.2, 100, 2);
    root.add(body, light);
    return { root, mats: [mat] };
  }

  if (obj.type === 'exit') {
    const root = new THREE.Group();
    const door = new THREE.Mesh(new THREE.BoxGeometry(Math.max(8, w), Math.max(8, h), d), mat);
    if (obj.real) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(6, w + 4), 8, d + 4),
        std(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 1.2, metalness: 0.4, roughness: 0.3 }),
      );
      stripe.position.y = h * 0.42;
      const glow = new THREE.PointLight(0xfacc15, 1.8, 140, 2);
      root.add(door, stripe, glow);
    } else {
      root.add(door);
    }
    return { root, mats: [mat] };
  }

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(8, w), Math.max(8, h), d), mat);
  return { root: mesh, mats: [mat] };
}

function visible(obj: LevelObject, snap: WorldSnap) {
  if (obj.type === 'trigger_zone' || obj.type === 'arrow') return false;
  if (obj.type === 'platform' && snap.removedPlatforms.has(obj.id)) return false;
  if (obj.type === 'fuse' && snap.collectedFuses.has(obj.id)) return false;
  if (obj.type === 'hazard') {
    if (obj.spawnOnSwitch && !snap.activeHazardIds.has(obj.id)) return false;
    if (obj.surpriseOnTrigger && !snap.activeHazardIds.has(obj.id)) return false;
  }
  return true;
}

function blink(obj: LevelObject, frame: number) {
  if (obj.type !== 'platform' || !obj.blinking) return { off: false, warning: false };
  const cycle = obj.blinking.onDuration + obj.blinking.offDuration;
  const phase = (frame + (obj.blinking.offset ?? 0)) % cycle;
  if (phase >= obj.blinking.onDuration) return { off: true, warning: false };
  if (phase >= obj.blinking.onDuration - 14) {
    return { off: false, warning: Math.floor(phase / 3) % 2 === 0 };
  }
  return { off: false, warning: false };
}

function createRenderer(gl: ExpoWebGLRenderingContext) {
  const bw = gl.drawingBufferWidth;
  const bh = gl.drawingBufferHeight;
  (gl as { canvas?: object }).canvas = {
    width: bw,
    height: bh,
    clientWidth: bw,
    clientHeight: bh,
    style: {},
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const renderer = new THREE.WebGLRenderer({
    canvas: (gl as unknown as { canvas: HTMLCanvasElement }).canvas,
    context: gl as unknown as WebGLRenderingContext,
    antialias: false,
    alpha: false,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(bw, bh, false);
  renderer.setClearColor(0x071018, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  return renderer;
}

function placeCamera(camera: THREE.PerspectiveCamera, W: number, H: number, aspect: number) {
  camera.aspect = aspect;
  camera.fov = 40;
  camera.near = 1;
  camera.far = 5000;
  const cx = W / 2;
  const cy = -H / 2;
  const half = Math.tan((camera.fov * Math.PI) / 360);
  const dist = Math.max(H / 2 / half, W / 2 / (half * aspect)) * 1.22;
  // Ángulo 3/4: se siente 3D sin perder el encuadre del nivel
  camera.position.set(cx + W * 0.12, cy + H * 0.1, dist);
  camera.up.set(0, 1, 0);
  camera.lookAt(cx, cy + H * 0.02, 0);
  camera.updateProjectionMatrix();
}

export function GameGLCanvas({ width, height, snapRef, onFatal, onReady }: Props) {
  const stopRef = useRef<(() => void) | null>(null);
  const fatalOnce = useRef(false);
  const readyOnce = useRef(false);
  const lastBuf = useRef({ w: 0, h: 0 });

  useEffect(
    () => () => {
      stopRef.current?.();
    },
    [],
  );

  const fail = () => {
    if (fatalOnce.current) return;
    fatalOnce.current = true;
    stopRef.current?.();
    onFatal?.();
  };

  const onContextCreate = (gl: ExpoWebGLRenderingContext) => {
    // Esperar 2 frames: en el primer mount el drawingBuffer a veces llega en 0 / mal.
    let boots = 0;
    const boot = () => {
      boots += 1;
      if (!gl.drawingBufferWidth || !gl.drawingBufferHeight) {
        if (boots < 12) {
          requestAnimationFrame(boot);
          return;
        }
        fail();
        return;
      }
      start(gl);
    };
    requestAnimationFrame(boot);
  };

  const start = (gl: ExpoWebGLRenderingContext) => {
    try {
      const snap0 = snapRef.current;
      const W = snap0.levelW;
      const H = snap0.levelH;
      const aspect = gl.drawingBufferWidth / gl.drawingBufferHeight;

      const scene = new THREE.Scene();
      const lights = makeEnv(scene, W, H);

      const camera = new THREE.PerspectiveCamera(40, aspect, 1, 5000);
      placeCamera(camera, W, H, aspect);

      const renderer = createRenderer(gl);
      lastBuf.current = { w: gl.drawingBufferWidth, h: gl.drawingBufferHeight };

      const player = makePlayer();
      scene.add(player);

      const live = new Map<string, Live>();
      const bits = new Map<number, THREE.Mesh>();
      let raf = 0;
      let cancelled = false;

      stopRef.current = () => {
        cancelled = true;
        cancelAnimationFrame(raf);
        try {
          renderer.dispose();
        } catch {
          /* ignore */
        }
      };

      const tick = () => {
        if (cancelled) return;
        raf = requestAnimationFrame(tick);
        try {
          const snap = snapRef.current;
          const seen = new Set<string>();

          for (const obj of snap.objects) {
            if (!visible(obj, snap)) continue;
            if (!('rect' in obj)) continue;
            seen.add(obj.id);
            const flags = blink(obj, snap.frameCount);
            const locked =
              obj.type === 'exit' &&
              !!obj.real &&
              (obj.requiresFuses ?? 0) > 0 &&
              snap.collectedFuses.size < (obj.requiresFuses ?? 0);
            const c = colorOf(obj, { ...flags, locked });
            let item = live.get(obj.id);
            if (!item) {
              const built = buildObject(obj);
              if (!built) continue;
              scene.add(built.root);
              live.set(obj.id, built);
              item = built;
            }
            for (const m of item.mats) {
              m.color.setHex(c.color);
              m.emissive.setHex(c.emissive);
              m.emissiveIntensity = c.ei;
              m.opacity = c.opacity ?? 1;
              m.transparent = (c.opacity ?? 1) < 1;
            }
            const p = to3D(obj.rect.x, obj.rect.y, obj.rect.w, obj.rect.h);
            item.root.position.set(p.x, p.y, 0);
            item.root.visible = true;
            if (obj.type === 'hazard') {
              const pulse = 0.85 + Math.sin(snap.frameCount * 0.25) * 0.2;
              item.root.scale.setScalar(pulse);
            }
          }
          live.forEach((item, id) => {
            if (!seen.has(id)) {
              scene.remove(item.root);
              live.delete(id);
            }
          });

          const dead = snap.particles.length > 0;
          player.visible = !dead && !(snap.player.invuln > 0 && snap.player.invuln % 8 < 4);
          if (player.visible) {
            const p = to3D(snap.player.x, snap.player.y, snap.player.w, snap.player.h);
            player.position.set(p.x, p.y + 4, 16);
            player.scale.set(snap.player.squashX ?? 1, snap.player.squashY ?? 1, 1);
            player.rotation.y = snap.player.facing === -1 ? 0.4 : -0.4;
            const bl = player.getObjectByName('bulbLight') as THREE.PointLight | undefined;
            if (bl) bl.intensity = snap.isBlackout ? 4.5 : 2.2;
          }

          const used = new Set<number>();
          for (const bit of snap.particles) {
            used.add(bit.id);
            let m = bits.get(bit.id);
            if (!m) {
              m = new THREE.Mesh(
                new THREE.BoxGeometry(bit.size * 1.8, bit.size * 1.8, bit.size * 1.8),
                std(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 1.2, metalness: 0.2, roughness: 0.4 }),
              );
              scene.add(m);
              bits.set(bit.id, m);
            }
            const p = to3D(bit.x, bit.y, bit.size, bit.size);
            m.position.set(p.x, p.y, 22);
          }
          bits.forEach((m, id) => {
            if (!used.has(id)) {
              scene.remove(m);
              bits.delete(id);
            }
          });

          if (snap.isBlackout) {
            lights.hemi.intensity = 0.08;
            lights.key.intensity = 0.12;
            lights.fill.intensity = 0.04;
            lights.rim.intensity = 0.3;
            scene.background = new THREE.Color(0x020617);
            scene.fog = new THREE.Fog(0x020617, 80, 380);
          } else {
            lights.hemi.intensity = 0.55;
            lights.key.intensity = 1.15;
            lights.fill.intensity = 0.35;
            lights.rim.intensity = 1.4;
            scene.background = new THREE.Color(0x071018);
            scene.fog = new THREE.Fog(0x071018, 520, 1400);
          }

          const bw = gl.drawingBufferWidth;
          const bh = gl.drawingBufferHeight;
          if (bw !== lastBuf.current.w || bh !== lastBuf.current.h) {
            lastBuf.current = { w: bw, h: bh };
            renderer.setSize(bw, bh, false);
          }
          placeCamera(camera, W, H, bw / Math.max(1, bh));
          const s = snap.screenShake;
          if (s > 0) {
            camera.position.x += (Math.random() - 0.5) * s * 0.3;
            camera.position.y += (Math.random() - 0.5) * s * 0.3;
            camera.lookAt(W / 2, -H / 2, 0);
          }

          if ('resetState' in renderer && typeof renderer.resetState === 'function') {
            renderer.resetState();
          }
          renderer.setViewport(0, 0, bw, bh);
          renderer.render(scene, camera);
          gl.endFrameEXP();

          if (!readyOnce.current && live.size > 0) {
            readyOnce.current = true;
            onReady?.();
          }
        } catch {
          fail();
        }
      };

      tick();
    } catch {
      fail();
    }
  };

  if (!isGLAvailable) return null;

  return <GLView style={[styles.gl, { width, height }]} onContextCreate={onContextCreate} />;
}

const styles = StyleSheet.create({
  gl: { backgroundColor: '#071018' },
});
