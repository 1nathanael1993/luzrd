import type { LevelDef, LevelObject, PlayerState, ShardParticle } from '../types';

export type WorldSnap = {
  levelW: number;
  levelH: number;
  player: PlayerState;
  objects: LevelObject[];
  removedPlatforms: Set<string>;
  activeHazardIds: Set<string>;
  collectedFuses: Set<string>;
  isBlackout: boolean;
  screenShake: number;
  particles: ShardParticle[];
  frameCount: number;
};

export function snapFromProps(p: {
  level: LevelDef;
  player: PlayerState;
  dynamicObjects: LevelObject[];
  removedPlatforms: Set<string>;
  activeHazardIds: Set<string>;
  collectedFuses: Set<string>;
  isBlackout?: boolean;
  screenShake?: number;
  particles?: ShardParticle[];
  frameCount?: number;
}): WorldSnap {
  return {
    levelW: p.level.width,
    levelH: p.level.height,
    player: p.player,
    objects: p.dynamicObjects,
    removedPlatforms: p.removedPlatforms,
    activeHazardIds: p.activeHazardIds,
    collectedFuses: p.collectedFuses,
    isBlackout: !!p.isBlackout,
    screenShake: p.screenShake ?? 0,
    particles: p.particles ?? [],
    frameCount: p.frameCount ?? 0,
  };
}

/** Misma convención que el juego 2D: Y hacia abajo. */
export function to3D(x: number, y: number, w: number, h: number) {
  return {
    x: x + w / 2,
    y: -(y + h / 2),
    z: 0,
  };
}
