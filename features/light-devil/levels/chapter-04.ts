import type { LevelDef } from '../types';

export const level36: LevelDef = {
  id: 36,
  title: 'Tormenta',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  wind: -0.5,
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 70, h: 36 } },
    { type: 'platform', id: 'mid', rect: { x: 140, y: 450, w: 56, h: 24 }, fallsOnTouch: true },
    { type: 'hazard', id: 'pit', rect: { x: 80, y: 540, w: 200, h: 40 } },
    { type: 'platform', id: 'right', rect: { x: 280, y: 420, w: 80, h: 32 } },
    // Cebo en el piso
    { type: 'platform', id: 'bait', rect: { x: 280, y: 500, w: 80, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 292, y: 402, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'high', rect: { x: 200, y: 280, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 210, y: 182, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'air', rect: { x: 160, y: 320, w: 32, h: 40 } },
  ],
};

export const level37: LevelDef = {
  id: 37,
  title: 'Viento a favor',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  wind: 0.55,
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 64, h: 36 } },
    { type: 'hazard', id: 'huge_pit', rect: { x: 80, y: 535, w: 200, h: 40 } },
    { type: 'platform', id: 'island', rect: { x: 290, y: 440, w: 70, h: 32 } },
    { type: 'hazard', id: 'back_wall', rect: { x: 355, y: 280, w: 20, h: 180 } },
    // Cebo más abajo / aparte
    { type: 'platform', id: 'bait', rect: { x: 290, y: 340, w: 70, h: 26 } },
    { type: 'exit', id: 'fake', rect: { x: 298, y: 242, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'high', rect: { x: 200, y: 260, w: 70, h: 26 }, fallsOnTouch: true },
    { type: 'exit', id: 'real', rect: { x: 210, y: 162, w: 50, h: 98 }, real: true },
  ],
};

export const level38: LevelDef = {
  id: 38,
  title: 'Bajo voltaje',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  gravityScale: 0.52,
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 70, h: 36 } },
    { type: 'hazard', id: 'ceiling_sparks', rect: { x: 50, y: 40, w: 280, h: 36 } },
    { type: 'hazard', id: 'floor_sparks', rect: { x: 90, y: 530, w: 180, h: 40 } },
    { type: 'platform', id: 'mid', rect: { x: 150, y: 400, w: 56, h: 24 }, ghost: true },
    { type: 'platform', id: 'goal', rect: { x: 280, y: 360, w: 80, h: 32 } },
    // Cebo en el piso (callejón)
    { type: 'platform', id: 'bait', rect: { x: 280, y: 500, w: 80, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 292, y: 402, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'real_p', rect: { x: 160, y: 220, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 170, y: 122, w: 50, h: 98 }, real: true },
  ],
};

export const level39: LevelDef = {
  id: 39,
  title: 'Sobretensión',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  gravityScale: 1.35,
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 64, h: 36 } },
    { type: 'bounce_pad', id: 'b1', rect: { x: 100, y: 494, w: 56, h: 32 }, power: -22 },
    { type: 'hazard', id: 'pit', rect: { x: 170, y: 530, w: 120, h: 40 } },
    { type: 'platform', id: 'bait', rect: { x: 260, y: 340, w: 70, h: 28 }, fallsOnTouch: true },
    { type: 'exit', id: 'fake', rect: { x: 268, y: 242, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'high_goal', rect: { x: 280, y: 180, w: 80, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 295, y: 82, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'ceil', rect: { x: 200, y: 30, w: 140, h: 30 } },
  ],
};

export const level40: LevelDef = {
  id: 40,
  title: 'Ciclón invertido',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  wind: -0.42,
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 64, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_inv',
      rect: { x: 80, y: 340, w: 36, h: 170 },
      action: 'invert_controls',
    },
    { type: 'hazard', id: 'pit', rect: { x: 80, y: 540, w: 190, h: 40 } },
    { type: 'platform', id: 'mid', rect: { x: 150, y: 450, w: 56, h: 24 }, fallsOnTouch: true },
    { type: 'platform', id: 'right', rect: { x: 280, y: 420, w: 80, h: 32 } },
    // Cebo en el piso
    { type: 'platform', id: 'bait', rect: { x: 280, y: 500, w: 80, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 292, y: 402, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'high', rect: { x: 200, y: 260, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 210, y: 162, w: 50, h: 98 }, real: true },
  ],
};

export const level41: LevelDef = {
  id: 41,
  title: 'Tres puertas',
  width: 380,
  height: 600,
  spawn: { x: 28, y: 440 },
  screenWrap: true,
  objects: [
    { type: 'platform', id: 'floor', rect: { x: 0, y: 500, w: 380, h: 36 } },
    { type: 'exit', id: 'fake1', rect: { x: 90, y: 402, w: 46, h: 98 }, real: false, label: 'Salida' },
    { type: 'exit', id: 'fake2', rect: { x: 170, y: 402, w: 46, h: 98 }, real: false, label: 'Salida' },
    { type: 'exit', id: 'fake3', rect: { x: 250, y: 402, w: 46, h: 98 }, real: false, label: 'Salida' },
    { type: 'hazard', id: 'guard', rect: { x: 320, y: 430, w: 36, h: 48 } },
    { type: 'bounce_pad', id: 'sky_pad', rect: { x: 316, y: 494, w: 56, h: 32 }, power: -21.5 },
    { type: 'platform', id: 'high_sky', rect: { x: 120, y: 200, w: 100, h: 28 }, fallsOnTouch: true },
    { type: 'exit', id: 'real', rect: { x: 145, y: 102, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'ceil', rect: { x: 100, y: 40, w: 160, h: 28 } },
  ],
};

export const level42: LevelDef = {
  id: 42,
  title: 'Puente cebo',
  width: 380,
  height: 600,
  spawn: { x: 20, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 90, h: 36 } },
    { type: 'hazard', id: 'death_pit', rect: { x: 108, y: 528, w: 160, h: 40 } },
    {
      type: 'platform',
      id: 'bait_bridge',
      rect: { x: 130, y: 370, w: 90, h: 24 },
      fallsOnTouch: true,
    },
    { type: 'platform', id: 'bait_end', rect: { x: 268, y: 410, w: 100, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 292, y: 312, w: 50, h: 98 }, real: false, label: 'Salida' },
    {
      type: 'trigger_zone',
      id: 'right_trap',
      rect: { x: 230, y: 290, w: 70, h: 200 },
      action: 'surprise_spark',
      targetId: 'ambush',
    },
    {
      type: 'hazard',
      id: 'ambush',
      rect: { x: 274, y: 362, w: 48, h: 48 },
      surpriseOnTrigger: 'right_trap',
    },
    { type: 'platform', id: 'real_ledge', rect: { x: 12, y: 260, w: 88, h: 26 } },
    { type: 'hazard', id: 'ledge_guard', rect: { x: 110, y: 230, w: 32, h: 40 } },
    { type: 'exit', id: 'real', rect: { x: 30, y: 162, w: 50, h: 98 }, real: true },
  ],
};

export const level43: LevelDef = {
  id: 43,
  title: 'Camino invisible',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 6, y: 500, w: 54, h: 36 } },
    { type: 'platform', id: 'p_real1', rect: { x: 78, y: 470, w: 50, h: 22 } },
    { type: 'platform', id: 'p_ghost1', rect: { x: 146, y: 440, w: 50, h: 22 }, ghost: true },
    { type: 'platform', id: 'p_real2', rect: { x: 214, y: 410, w: 50, h: 22 } },
    { type: 'platform', id: 'p_ghost2', rect: { x: 280, y: 370, w: 50, h: 22 }, ghost: true },
    { type: 'hazard', id: 'pit', rect: { x: 60, y: 545, w: 270, h: 40 } },
    { type: 'platform', id: 'end', rect: { x: 300, y: 280, w: 70, h: 28 } },
    // Cebo aparte; rayo en secret
    { type: 'platform', id: 'bait', rect: { x: 300, y: 400, w: 70, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 308, y: 302, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'secret', rect: { x: 140, y: 220, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 150, y: 122, w: 50, h: 98 }, real: true },
  ],
};

export const level44: LevelDef = {
  id: 44,
  title: 'Switch multiplicador',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 90, h: 36 } },
    {
      type: 'switch',
      id: 'sw_trap',
      rect: { x: 70, y: 454, w: 40, h: 36 },
      fake: true,
      label: 'EDE',
      spawnsHazardId: 'extra_spark',
      removesPlatformId: 'safe',
    },
    {
      type: 'hazard',
      id: 'extra_spark',
      rect: { x: 190, y: 430, w: 50, h: 48 },
      spawnOnSwitch: 'sw_trap',
    },
    { type: 'hazard', id: 'sp_base', rect: { x: 120, y: 470, w: 44, h: 48 } },
    { type: 'platform', id: 'safe', rect: { x: 180, y: 500, w: 70, h: 32 } },
    { type: 'platform', id: 'alt', rect: { x: 180, y: 380, w: 60, h: 24 }, fallsOnTouch: true },
    { type: 'platform', id: 'p3', rect: { x: 280, y: 320, w: 80, h: 32 } },
    { type: 'exit', id: 'real', rect: { x: 295, y: 222, w: 50, h: 98 }, real: true },
    { type: 'exit', id: 'fake', rect: { x: 190, y: 402, w: 48, h: 98 }, real: false, label: 'Salida' },
  ],
};

export const level45: LevelDef = {
  id: 45,
  title: 'Rebote ciego',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  blackoutOnStart: true,
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 64, h: 36 } },
    { type: 'bounce_pad', id: 'b1', rect: { x: 100, y: 494, w: 56, h: 32 }, power: -21 },
    { type: 'hazard', id: 'pit', rect: { x: 170, y: 530, w: 180, h: 40 } },
    { type: 'hazard', id: 'air', rect: { x: 220, y: 280, w: 40, h: 48 } },
    { type: 'platform', id: 'bait', rect: { x: 250, y: 300, w: 80, h: 28 }, ghost: true },
    { type: 'exit', id: 'fake', rect: { x: 260, y: 202, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'high_corner', rect: { x: 270, y: 170, w: 90, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 290, y: 72, w: 50, h: 98 }, real: true },
  ],
};
