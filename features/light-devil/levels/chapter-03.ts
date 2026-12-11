import type { LevelDef } from '../types';

export const level26: LevelDef = {
  id: 26,
  title: 'Chispas móviles',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'floor', rect: { x: 6, y: 500, w: 80, h: 36 } },
    {
      type: 'hazard',
      id: 'mov_sp',
      rect: { x: 100, y: 430, w: 40, h: 44 },
      moving: { axis: 'x', distance: 120, speed: 1.4 },
    },
    { type: 'platform', id: 'p2', rect: { x: 160, y: 480, w: 50, h: 26 }, fallsOnTouch: true },
    {
      type: 'hazard',
      id: 'mov_sp2',
      rect: { x: 240, y: 380, w: 36, h: 40 },
      moving: { axis: 'y', distance: 70, speed: 1.2 },
    },
    { type: 'platform', id: 'p3', rect: { x: 290, y: 420, w: 70, h: 28 } },
    // Cebo abajo a la derecha
    { type: 'platform', id: 'bait', rect: { x: 300, y: 500, w: 70, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 402, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'high', rect: { x: 200, y: 250, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 210, y: 152, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'pit', rect: { x: 90, y: 555, w: 220, h: 40 } },
  ],
};

export const level27: LevelDef = {
  id: 27,
  title: 'Triple mentira',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'floor', rect: { x: 0, y: 500, w: 380, h: 36 } },
    { type: 'exit', id: 'f1', rect: { x: 60, y: 402, w: 46, h: 98 }, real: false, label: 'Salida' },
    { type: 'exit', id: 'f2', rect: { x: 140, y: 402, w: 46, h: 98 }, real: false, label: 'Salida' },
    { type: 'exit', id: 'f3', rect: { x: 220, y: 402, w: 46, h: 98 }, real: false, label: 'Salida' },
    { type: 'hazard', id: 'behind', rect: { x: 300, y: 450, w: 40, h: 48 } },
    { type: 'bounce_pad', id: 'pad', rect: { x: 320, y: 494, w: 50, h: 32 }, power: -21 },
    { type: 'platform', id: 'sky', rect: { x: 140, y: 200, w: 90, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 160, y: 102, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'ceil', rect: { x: 80, y: 50, w: 200, h: 30 } },
  ],
};

export const level28: LevelDef = {
  id: 28,
  title: 'Cascada de breakers',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  objects: [
    { type: 'platform', id: 's', rect: { x: 6, y: 500, w: 50, h: 36 } },
    { type: 'platform', id: 'a', rect: { x: 70, y: 470, w: 44, h: 22 }, fallsOnTouch: true },
    { type: 'platform', id: 'b', rect: { x: 130, y: 440, w: 44, h: 22 }, fallsOnTouch: true },
    { type: 'platform', id: 'c', rect: { x: 190, y: 410, w: 44, h: 22 }, fallsOnTouch: true },
    { type: 'platform', id: 'd', rect: { x: 250, y: 380, w: 44, h: 22 }, ghost: true },
    { type: 'platform', id: 'e', rect: { x: 300, y: 340, w: 60, h: 26 } },
    {
      type: 'trigger_zone',
      id: 't_sp',
      rect: { x: 280, y: 250, w: 40, h: 100 },
      action: 'surprise_spark',
      targetId: 'ambush',
    },
    {
      type: 'hazard',
      id: 'ambush',
      rect: { x: 310, y: 290, w: 40, h: 44 },
      surpriseOnTrigger: 't_sp',
    },
    // Cebo aparte (no sobre e)
    { type: 'platform', id: 'bait', rect: { x: 300, y: 200, w: 70, h: 26 } },
    { type: 'exit', id: 'fake', rect: { x: 308, y: 102, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'real_p', rect: { x: 160, y: 240, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 170, y: 142, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'pit', rect: { x: 55, y: 555, w: 280, h: 40 } },
  ],
};

export const level29: LevelDef = {
  id: 29,
  title: 'Oscuridad total',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  blackoutOnStart: true,
  objects: [
    { type: 'platform', id: 's', rect: { x: 8, y: 500, w: 60, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_inv',
      rect: { x: 75, y: 340, w: 30, h: 170 },
      action: 'invert_controls',
    },
    { type: 'hazard', id: 'h1', rect: { x: 110, y: 460, w: 36, h: 48 } },
    {
      type: 'platform',
      id: 'blink',
      rect: { x: 160, y: 470, w: 50, h: 24 },
      blinking: { onDuration: 42, offDuration: 38, offset: 0 },
    },
    { type: 'platform', id: 'g', rect: { x: 230, y: 430, w: 50, h: 24 }, ghost: true },
    { type: 'platform', id: 'end', rect: { x: 300, y: 380, w: 70, h: 28 } },
    // Cebo en el piso
    { type: 'platform', id: 'bait', rect: { x: 300, y: 500, w: 70, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 402, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'high', rect: { x: 180, y: 250, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 190, y: 152, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'pit', rect: { x: 70, y: 555, w: 250, h: 40 } },
  ],
};

export const level30: LevelDef = {
  id: 30,
  title: 'Tres fusibles',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  objects: [
    { type: 'platform', id: 's', rect: { x: 6, y: 500, w: 56, h: 36 } },
    { type: 'fuse', id: 'f1', rect: { x: 80, y: 420, w: 26, h: 26 } },
    { type: 'platform', id: 'p1', rect: { x: 70, y: 460, w: 50, h: 24 }, fallsOnTouch: true },
    { type: 'hazard', id: 'h1', rect: { x: 130, y: 470, w: 32, h: 44 } },
    { type: 'fuse', id: 'f2', rect: { x: 200, y: 300, w: 26, h: 26 } },
    { type: 'platform', id: 'p2', rect: { x: 180, y: 350, w: 56, h: 24 } },
    { type: 'fuse', id: 'f3', rect: { x: 320, y: 220, w: 26, h: 26 } },
    { type: 'bounce_pad', id: 'pad', rect: { x: 250, y: 494, w: 50, h: 32 }, power: -20.5 },
    { type: 'platform', id: 'p3', rect: { x: 300, y: 260, w: 70, h: 26 } },
    {
      type: 'exit',
      id: 'real',
      rect: { x: 160, y: 152, w: 50, h: 98 },
      real: true,
      requiresFuses: 3,
    },
    { type: 'platform', id: 'door_p', rect: { x: 150, y: 250, w: 70, h: 26 } },
    // Cebo abajo (no sobre p3)
    { type: 'platform', id: 'bait', rect: { x: 300, y: 420, w: 70, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 322, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'hazard', id: 'pit', rect: { x: 60, y: 550, w: 260, h: 40 } },
  ],
};

export const level31: LevelDef = {
  id: 31,
  title: 'Laberinto cruel',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 's', rect: { x: 8, y: 500, w: 60, h: 36 } },
    { type: 'platform', id: 'a', rect: { x: 90, y: 450, w: 50, h: 24 }, fallsOnTouch: true },
    { type: 'platform', id: 'b', rect: { x: 160, y: 390, w: 50, h: 24 }, ghost: true },
    { type: 'platform', id: 'c', rect: { x: 230, y: 340, w: 50, h: 24 }, fallsOnTouch: true },
    { type: 'platform', id: 'd', rect: { x: 100, y: 300, w: 50, h: 24 } },
    { type: 'hazard', id: 'mid', rect: { x: 170, y: 280, w: 36, h: 40 } },
    { type: 'platform', id: 'e', rect: { x: 220, y: 240, w: 60, h: 24 } },
    // Cebo aparte a la izquierda
    { type: 'platform', id: 'bait', rect: { x: 100, y: 220, w: 56, h: 24 } },
    { type: 'exit', id: 'f1', rect: { x: 104, y: 122, w: 46, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'f', rect: { x: 300, y: 200, w: 70, h: 26 } },
    {
      type: 'exit',
      id: 'real',
      rect: { x: 310, y: 102, w: 50, h: 98 },
      real: true,
      runsAwayOnApproach: true,
      runDistanceX: -140,
      runDistanceY: 40,
    },
    { type: 'platform', id: 'catch', rect: { x: 140, y: 180, w: 70, h: 26 } },
    { type: 'hazard', id: 'pit', rect: { x: 70, y: 555, w: 260, h: 40 } },
  ],
};

export const level32: LevelDef = {
  id: 32,
  title: 'Switch maldito',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 's', rect: { x: 8, y: 500, w: 80, h: 36 } },
    {
      type: 'switch',
      id: 'sw',
      rect: { x: 50, y: 452, w: 40, h: 36 },
      fake: true,
      label: 'OK',
      spawnsHazardId: 'extra',
      removesPlatformId: 'bridge',
    },
    {
      type: 'hazard',
      id: 'extra',
      rect: { x: 200, y: 420, w: 48, h: 48 },
      spawnOnSwitch: 'sw',
    },
    { type: 'hazard', id: 'base', rect: { x: 120, y: 470, w: 40, h: 44 } },
    { type: 'platform', id: 'bridge', rect: { x: 180, y: 480, w: 70, h: 26 } },
    { type: 'platform', id: 'alt', rect: { x: 180, y: 360, w: 60, h: 24 }, fallsOnTouch: true },
    { type: 'platform', id: 'end', rect: { x: 290, y: 320, w: 80, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 305, y: 222, w: 50, h: 98 }, real: true },
    { type: 'exit', id: 'fake', rect: { x: 190, y: 382, w: 48, h: 98 }, real: false, label: 'Salida' },
  ],
};

export const level33: LevelDef = {
  id: 33,
  title: 'Reloj mortal',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  objects: [
    { type: 'platform', id: 's', rect: { x: 6, y: 500, w: 54, h: 36 } },
    {
      type: 'platform',
      id: 'b1',
      rect: { x: 74, y: 460, w: 48, h: 22 },
      blinking: { onDuration: 35, offDuration: 40, offset: 0 },
    },
    {
      type: 'platform',
      id: 'b2',
      rect: { x: 140, y: 420, w: 48, h: 22 },
      blinking: { onDuration: 35, offDuration: 40, offset: 18 },
    },
    {
      type: 'platform',
      id: 'b3',
      rect: { x: 206, y: 380, w: 48, h: 22 },
      blinking: { onDuration: 35, offDuration: 40, offset: 36 },
    },
    {
      type: 'platform',
      id: 'b4',
      rect: { x: 272, y: 340, w: 48, h: 22 },
      blinking: { onDuration: 30, offDuration: 45, offset: 10 },
    },
    { type: 'platform', id: 'end', rect: { x: 300, y: 240, w: 70, h: 28 } },
    // Cebo aparte; el rayo está en secret a la izquierda
    { type: 'platform', id: 'bait', rect: { x: 300, y: 400, w: 70, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 308, y: 302, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'secret', rect: { x: 160, y: 200, w: 64, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 168, y: 102, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'pit', rect: { x: 55, y: 555, w: 280, h: 40 } },
  ],
};

export const level34: LevelDef = {
  id: 34,
  title: 'Cacería',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'floor', rect: { x: 0, y: 500, w: 200, h: 36 } },
    { type: 'hazard', id: 'gap', rect: { x: 200, y: 540, w: 80, h: 40 } },
    { type: 'platform', id: 'right', rect: { x: 280, y: 500, w: 90, h: 36 } },
    {
      type: 'exit',
      id: 'runner',
      rect: { x: 80, y: 402, w: 50, h: 98 },
      real: true,
      runsAwayOnApproach: true,
      runDistanceX: 200,
      runDistanceY: -180,
    },
    { type: 'platform', id: 'step1', rect: { x: 200, y: 360, w: 56, h: 24 }, fallsOnTouch: true },
    { type: 'platform', id: 'step2', rect: { x: 280, y: 280, w: 70, h: 26 } },
    { type: 'hazard', id: 'guard', rect: { x: 250, y: 240, w: 36, h: 40 } },
  ],
};

export const level35: LevelDef = {
  id: 35,
  title: 'Jefe capítulo 3',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  blackoutOnStart: true,
  objects: [
    { type: 'platform', id: 's', rect: { x: 6, y: 500, w: 56, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_inv',
      rect: { x: 70, y: 340, w: 28, h: 170 },
      action: 'invert_controls',
    },
    { type: 'bounce_pad', id: 'pad', rect: { x: 110, y: 494, w: 50, h: 32 }, power: -20 },
    { type: 'fuse', id: 'f1', rect: { x: 220, y: 260, w: 26, h: 26 } },
    {
      type: 'platform',
      id: 'blink',
      rect: { x: 200, y: 310, w: 56, h: 24 },
      blinking: { onDuration: 38, offDuration: 36, offset: 0 },
    },
    { type: 'platform', id: 'ghost', rect: { x: 280, y: 250, w: 56, h: 24 }, ghost: true },
    { type: 'fuse', id: 'f2', rect: { x: 320, y: 160, w: 26, h: 26 } },
    { type: 'platform', id: 'top', rect: { x: 290, y: 200, w: 80, h: 26 } },
    {
      type: 'exit',
      id: 'real',
      rect: { x: 140, y: 122, w: 50, h: 98 },
      real: true,
      requiresFuses: 2,
    },
    { type: 'platform', id: 'door_p', rect: { x: 130, y: 220, w: 70, h: 26 } },
    // Cebo aparte (no sobre top)
    { type: 'platform', id: 'bait', rect: { x: 300, y: 360, w: 70, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 262, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'hazard', id: 'floor', rect: { x: 170, y: 545, w: 180, h: 40 } },
  ],
};
