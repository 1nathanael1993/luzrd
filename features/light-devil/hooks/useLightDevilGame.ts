import { useCallback, useEffect, useRef, useState } from 'react';
import type { LevelDef, PlayerState, GamePhase, ShardParticle, LevelObject } from '../types';
import { INITIAL_LIVES, PHYSICS, DOMINICAN_DEATH_QUOTES } from '../constants';
import { playSfx } from '../audio/sfx';
import { playerRect, rectsOverlap, stepPlayer } from '../physics';

export interface LightDevilInput {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
}

export interface RunFlags {
  usedSwitch: boolean;
  diedToFakeExit: boolean;
  deaths: number;
}

function createPlayer(spawn: LevelDef['spawn']): PlayerState {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    w: PHYSICS.playerW,
    h: PHYSICS.playerH,
    onGround: false,
    facing: 1,
    coyote: 0,
    jumpBuf: 0,
    invuln: 0,
    squashX: 1.0,
    squashY: 1.0,
  };
}

function spawnDeathShards(x: number, y: number): ShardParticle[] {
  const shards: ShardParticle[] = [];
  const colors = ['#facc15', '#fef08a', '#eab308', '#ffffff', '#cbd5e1'];
  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.4;
    const speed = 4.0 + Math.random() * 6.0;
    shards.push({
      id: i,
      x: x + 18,
      y: y + 22,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 3.0,
      size: 5 + Math.random() * 6,
      color: colors[i % colors.length],
      rot: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 24,
    });
  }
  return shards;
}

export function useLightDevilGame(level: LevelDef) {
  const [player, setPlayer] = useState(() => createPlayer(level.spawn));
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [phase, setPhase] = useState<GamePhase>('playing');
  const [worldTick, setWorldTick] = useState(0);

  // Trolleo dinámico
  const [isBlackout, setIsBlackout] = useState(Boolean(level.blackoutOnStart));
  const [controlsInverted, setControlsInverted] = useState(false);
  const [screenShake, setScreenShake] = useState(0);
  const [deathQuote, setDeathQuote] = useState<string | null>(null);
  const [particles, setParticles] = useState<ShardParticle[]>([]);
  const [alertBanner, setAlertBanner] = useState<string | null>(null);

  // Fusibles
  const [collectedFuses, setCollectedFuses] = useState<Set<string>>(() => new Set());
  const collectedFusesRef = useRef<Set<string>>(new Set());

  // Objetos dinámicos en tiempo real (puertas que corren, pisos que caen, etc.)
  const dynamicObjectsRef = useRef<LevelObject[]>(level.objects);
  const initialObjectsRef = useRef<LevelObject[]>(level.objects);
  const fallingTimersRef = useRef<Map<string, number>>(new Map()); // id -> ticks remaining
  const ghostTimersRef = useRef<Map<string, number>>(new Map());
  const frameCountRef = useRef(0);

  const [runFlags, setRunFlags] = useState<RunFlags>({
    usedSwitch: false,
    diedToFakeExit: false,
    deaths: 0,
  });

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const playerRef = useRef(player);
  playerRef.current = player;

  const activatedSwitchesRef = useRef(new Set<string>());
  const removedPlatformsRef = useRef(new Set<string>());
  const activeHazardIdsRef = useRef(new Set<string>());
  const triggeredZonesRef = useRef(new Set<string>());
  const doorRanAwayRef = useRef(false);

  const inputRef = useRef<LightDevilInput>({
    left: false,
    right: false,
    jumpHeld: false,
  });
  const jumpPressedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const levelRef = useRef(level);
  levelRef.current = level;
  const dyingRef = useRef(false);

  const bumpWorld = useCallback(() => setWorldTick((t) => t + 1), []);

  const triggerShake = (amount = 10) => {
    setScreenShake(amount);
  };

  const clearWorldFlags = useCallback(() => {
    activatedSwitchesRef.current = new Set();
    removedPlatformsRef.current = new Set();
    activeHazardIdsRef.current = new Set();
    triggeredZonesRef.current = new Set();
    fallingTimersRef.current = new Map();
    ghostTimersRef.current = new Map();
    doorRanAwayRef.current = false;
    collectedFusesRef.current = new Set();
    setCollectedFuses(new Set());
    frameCountRef.current = 0;

    const cloned = JSON.parse(JSON.stringify(levelRef.current.objects));
    dynamicObjectsRef.current = cloned;
    initialObjectsRef.current = JSON.parse(JSON.stringify(levelRef.current.objects));

    setIsBlackout(Boolean(levelRef.current.blackoutOnStart));
    setControlsInverted(false);
    setDeathQuote(null);
    setAlertBanner(null);
    setParticles([]);
    bumpWorld();
  }, [bumpWorld]);

  const respawnPlayer = useCallback(() => {
    dyingRef.current = false;
    const next = { ...createPlayer(levelRef.current.spawn), invuln: PHYSICS.invulnFrames };
    playerRef.current = next;
    setPlayer(next);
    inputRef.current = { left: false, right: false, jumpHeld: false };
    jumpPressedRef.current = false;
    setPhase('playing');
    phaseRef.current = 'playing';
    setParticles([]);
  }, []);

  const handleDeath = useCallback((viaFakeExit = false) => {
    if (dyingRef.current) return;
    dyingRef.current = true;

    triggerShake(16);
    playSfx('death');
    const p = playerRef.current;
    setParticles(spawnDeathShards(p.x, p.y));

    const quote = DOMINICAN_DEATH_QUOTES[Math.floor(Math.random() * DOMINICAN_DEATH_QUOTES.length)];
    setDeathQuote(quote);

    setRunFlags((f) => ({
      ...f,
      deaths: f.deaths + 1,
      diedToFakeExit: f.diedToFakeExit || viaFakeExit,
    }));

    setLives((prev) => {
      const next = prev - 1;
      if (next <= 0) {
        setTimeout(() => {
          setPhase('gameover');
          phaseRef.current = 'gameover';
        }, 550);
      } else {
        setTimeout(() => {
          respawnPlayer();
        }, 420);
      }
      return Math.max(0, next);
    });
  }, [respawnPlayer]);

  const resetLevelState = useCallback(() => {
    dyingRef.current = false;
    const next = createPlayer(levelRef.current.spawn);
    playerRef.current = next;
    setPlayer(next);
    setPhase('playing');
    phaseRef.current = 'playing';
    inputRef.current = { left: false, right: false, jumpHeld: false };
    jumpPressedRef.current = false;
    setRunFlags({ usedSwitch: false, diedToFakeExit: false, deaths: 0 });
    clearWorldFlags();
  }, [clearWorldFlags]);

  const setInput = useCallback((partial: Partial<LightDevilInput> & { jumpPressed?: boolean }) => {
    const { jumpPressed, ...rest } = partial;
    inputRef.current = { ...inputRef.current, ...rest };
    if (jumpPressed) jumpPressedRef.current = true;
  }, []);

  const restartFromZero = useCallback(() => {
    setLives(INITIAL_LIVES);
    resetLevelState();
  }, [resetLevelState]);

  const continueAfterAd = useCallback(() => {
    setLives(1);
    respawnPlayer();
  }, [respawnPlayer]);

  useEffect(() => {
    resetLevelState();
    setLives(INITIAL_LIVES);
  }, [level.id, resetLevelState]);

  useEffect(() => {
    const tick = (ts: number) => {
      if (lastTsRef.current == null) lastTsRef.current = ts;
      const dt = Math.min(32, ts - lastTsRef.current);
      lastTsRef.current = ts;
      const steps = Math.max(1, Math.round(dt / 16));
      frameCountRef.current += 1;

      // Actualizar partículas
      setParticles((prev) => {
        if (prev.length === 0) return prev;
        return prev
          .map((part) => ({
            ...part,
            x: part.x + part.vx,
            y: part.y + part.vy,
            vy: part.vy + 0.38,
            rot: part.rot + part.vRot,
          }))
          .filter((p) => p.y < levelRef.current.height + 60);
      });

      // Decaer screen shake
      setScreenShake((s) => (s > 0.5 ? s * 0.82 : 0));

      if (phaseRef.current === 'playing' && !dyingRef.current) {
        let p = playerRef.current;
        const lvl = levelRef.current;
        let worldChanged = false;
        let died = false;
        let fakeExitDeath = false;
        let completed = false;

        const rawLeft = inputRef.current.left;
        const rawRight = inputRef.current.right;
        const effLeft = controlsInverted ? rawRight : rawLeft;
        const effRight = controlsInverted ? rawLeft : rawRight;

        // Actualizar plataformas y hazards móviles
        const fc = frameCountRef.current;
        for (let idx = 0; idx < dynamicObjectsRef.current.length; idx++) {
          const obj = dynamicObjectsRef.current[idx];
          const initObj = initialObjectsRef.current[idx];
          if (
            (obj.type === 'platform' || obj.type === 'hazard') &&
            obj.moving &&
            initObj &&
            (initObj.type === 'platform' || initObj.type === 'hazard')
          ) {
            const m = obj.moving;
            const shift = Math.sin(fc * 0.04 * m.speed) * m.distance;
            if (m.axis === 'x') {
              obj.rect.x = initObj.rect.x + shift;
            } else {
              obj.rect.y = initObj.rect.y + shift;
            }
            worldChanged = true;
          }
        }

        // Check if blinking platforms exist and need re-render
        for (const obj of dynamicObjectsRef.current) {
          if (obj.type === 'platform' && obj.blinking) {
            worldChanged = true;
            break;
          }
        }

        for (let i = 0; i < steps; i++) {
          const jumpPressed = jumpPressedRef.current && i === 0;
          if (i === 0) jumpPressedRef.current = false;

          // Plataformas colisionables (excluyendo removidas y blinking inactivos)
          const platforms = dynamicObjectsRef.current
            .filter((o) => {
              if (o.type !== 'platform') return false;
              if (removedPlatformsRef.current.has(o.id)) return false;
              if (o.blinking) {
                const cycle = o.blinking.onDuration + o.blinking.offDuration;
                const phaseMod = (fc + (o.blinking.offset ?? 0)) % cycle;
                if (phaseMod >= o.blinking.onDuration) return false; // invisible / sin colisión
              }
              return true;
            })
            .map((o) => (o.type === 'platform' ? o.rect : { x: 0, y: 0, w: 0, h: 0 }));

          const wasOnGround = p.onGround;
          const prevVy = p.vy;
          p = stepPlayer(
            p,
            { left: effLeft, right: effRight, jumpHeld: inputRef.current.jumpHeld, jumpPressed },
            platforms,
            lvl.width,
            { gravityScale: lvl.gravityScale, wind: lvl.wind, screenWrap: lvl.screenWrap },
          );
          if (jumpPressed && p.vy < prevVy - 4) {
            playSfx('jump');
          } else if (!wasOnGround && p.onGround) {
            playSfx('land');
          }

          const pr = playerRect(p);
          const vulnerable = p.invuln <= 0;

          // 1. TROLLEO: Puerta que sale corriendo cuando el jugador se acerca
          for (const obj of dynamicObjectsRef.current) {
            if (obj.type === 'exit' && obj.runsAwayOnApproach && !doorRanAwayRef.current) {
              const dist = Math.abs(pr.x - obj.rect.x);
              if (dist < 95 && Math.abs(pr.y - obj.rect.y) < 120) {
                doorRanAwayRef.current = true;
                obj.rect.x += obj.runDistanceX ?? 120;
                if (obj.runDistanceY) {
                  obj.rect.y += obj.runDistanceY;
                }
                worldChanged = true;
                setAlertBanner('¡La puerta corrió!');
                triggerShake(8);
              }
            }
          }

          // 2. TROLLEO: Plataformas que caen al pisarlas & Ghost platforms
          if (p.onGround) {
            for (const obj of dynamicObjectsRef.current) {
              if (obj.type === 'platform') {
                const onTop =
                  pr.x + pr.w > obj.rect.x &&
                  pr.x < obj.rect.x + obj.rect.w &&
                  Math.abs(p.y + p.h - obj.rect.y) < 6;

                if (onTop && obj.fallsOnTouch && !fallingTimersRef.current.has(obj.id)) {
                  fallingTimersRef.current.set(obj.id, 14); // ~230ms
                }
                if (onTop && obj.ghost && !ghostTimersRef.current.has(obj.id)) {
                  ghostTimersRef.current.set(obj.id, 8); // Se esfuma en 8 ticks
                  triggerShake(4);
                  setAlertBanner('¡Piso fantasma!');
                }
              }
            }
          }

          // Tick de ghost platforms
          ghostTimersRef.current.forEach((ticks, id) => {
            if (ticks > 0) {
              ghostTimersRef.current.set(id, ticks - 1);
            } else {
              removedPlatformsRef.current.add(id);
              worldChanged = true;
            }
          });

          // Tick de plataformas cayendo
          fallingTimersRef.current.forEach((ticks, id) => {
            if (ticks > 0) {
              fallingTimersRef.current.set(id, ticks - 1);
            } else {
              const target = dynamicObjectsRef.current.find((o) => o.id === id);
              if (target && target.type === 'platform') {
                target.rect.y += 9;
                worldChanged = true;
                if (target.rect.y > lvl.height + 40) {
                  removedPlatformsRef.current.add(id);
                }
              }
            }
          });

          // 3. BOUNCE PADS (Batería / Trampolín)
          for (const obj of dynamicObjectsRef.current) {
            if (obj.type === 'bounce_pad') {
              if (rectsOverlap(pr, obj.rect) && p.vy >= -1) {
                p.vy = obj.power ?? -19.5;
                p.onGround = false;
                p.squashX = 0.72;
                p.squashY = 1.38;
                triggerShake(8);
                playSfx('bounce');
                setAlertBanner('¡SUPER SALTO DE BATERÍA!');
                worldChanged = true;
              }
            }
          }

          // 4. FUSES (Fusibles coleccionables)
          for (const obj of dynamicObjectsRef.current) {
            if (obj.type === 'fuse' && !collectedFusesRef.current.has(obj.id)) {
              if (rectsOverlap(pr, obj.rect)) {
                collectedFusesRef.current.add(obj.id);
                setCollectedFuses(new Set(collectedFusesRef.current));
                triggerShake(5);
                setAlertBanner('⚡ ¡Fusible colocado!');
                worldChanged = true;
              }
            }
          }

          // 5. Trigger zones
          for (const obj of dynamicObjectsRef.current) {
            if (obj.type === 'trigger_zone' && !triggeredZonesRef.current.has(obj.id)) {
              if (rectsOverlap(pr, obj.rect)) {
                triggeredZonesRef.current.add(obj.id);
                if (obj.action === 'blackout') {
                  setIsBlackout(true);
                  triggerShake(8);
                  playSfx('blackout');
                  setAlertBanner('¡APAGÓN EN EL SECTOR!');
                } else if (obj.action === 'invert_controls') {
                  setControlsInverted(true);
                  triggerShake(8);
                  playSfx('switch');
                  setAlertBanner('¡BATERÍA INVERTIDA! Controles al revés');
                } else if (obj.action === 'surprise_spark' && obj.targetId) {
                  activeHazardIdsRef.current.add(obj.targetId);
                  triggerShake(6);
                  playSfx('spark');
                }
                worldChanged = true;
              }
            }
          }

          // 6. Switches
          for (const obj of dynamicObjectsRef.current) {
            if (obj.type === 'switch' && !activatedSwitchesRef.current.has(obj.id)) {
              if (rectsOverlap(pr, obj.rect)) {
                activatedSwitchesRef.current.add(obj.id);
                worldChanged = true;
                triggerShake(6);
                if (obj.removesPlatformId) {
                  removedPlatformsRef.current.add(obj.removesPlatformId);
                }
                if (obj.spawnsHazardId) {
                  activeHazardIdsRef.current.add(obj.spawnsHazardId);
                }
                if (obj.triggersBlackout) {
                  setIsBlackout(true);
                  setAlertBanner('¡APAGASTE EL BREAKER!');
                  playSfx('blackout');
                }
                if (obj.invertsControls) {
                  setControlsInverted(true);
                  setAlertBanner('¡CONTROLES INVERTIDOS!');
                }
                setRunFlags((f) => ({ ...f, usedSwitch: true }));
                playSfx('switch');
              }
            }
          }

          // 7. Hazards & Exits
          if (vulnerable) {
            for (const obj of dynamicObjectsRef.current) {
              if (obj.type === 'hazard') {
                const visible =
                  (!obj.spawnOnSwitch || activeHazardIdsRef.current.has(obj.id)) &&
                  (!obj.surpriseOnTrigger || activeHazardIdsRef.current.has(obj.id));
                if (visible && rectsOverlap(pr, obj.rect)) {
                  died = true;
                  break;
                }
              }
              if (obj.type === 'exit' && rectsOverlap(pr, obj.rect)) {
                if (obj.real) {
                  const neededFuses = obj.requiresFuses ?? 0;
                  if (collectedFusesRef.current.size < neededFuses) {
                    setAlertBanner(`¡Falta fusible! (${collectedFusesRef.current.size}/${neededFuses})`);
                    triggerShake(5);
                    p.vx = -p.facing * 4.5;
                  } else {
                    completed = true;
                  }
                } else {
                  died = true;
                  fakeExitDeath = true;
                }
                break;
              }
            }
          }

          // Caída al vacío
          if (p.y > lvl.height + 30) {
            died = true;
          }

          if (died || completed) break;
        }

        playerRef.current = p;
        setPlayer(p);
        if (worldChanged) bumpWorld();

        if (completed) {
          playSfx('win');
          setPhase('complete');
          phaseRef.current = 'complete';
        } else if (died) {
          handleDeath(fakeExitDeath);
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
    };
  }, [level.id, handleDeath, bumpWorld, controlsInverted]);

  return {
    player,
    lives,
    phase,
    worldTick,
    dynamicObjects: dynamicObjectsRef.current,
    removedPlatforms: removedPlatformsRef.current,
    activeHazardIds: activeHazardIdsRef.current,
    activatedSwitches: activatedSwitchesRef.current,
    collectedFuses,
    isBlackout,
    controlsInverted,
    screenShake,
    deathQuote,
    particles,
    alertBanner,
    frameCount: frameCountRef.current,
    setInput,
    restartFromZero,
    continueAfterAd,
    continueAfterAdMock: continueAfterAd,
    runFlags,
    resetLevelState,
  };
}
