import type { LevelDef } from '../types';

export const level16: LevelDef = {
  id: 16,
  title: 'Batería traicionera',
  width: 380,
  height: 600,
  spawn: { x: 18, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 70, h: 36 } },
    { type: 'bounce_pad', id: 'pad1', rect: { x: 100, y: 494, w: 54, h: 32 }, power: -19.5 },
    { type: 'hazard', id: 'sp1', rect: { x: 170, y: 420, w: 40, h: 48 } },
    { type: 'hazard', id: 'ceiling', rect: { x: 200, y: 80, w: 140, h: 36 } },
    { type: 'platform', id: 'bait', rect: { x: 240, y: 320, w: 80, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 252, y: 222, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'real_p', rect: { x: 280, y: 200, w: 80, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 295, y: 102, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'floor', rect: { x: 160, y: 540, w: 200, h: 40 } },
  ],
};

export const level17: LevelDef = {
  id: 17,
  title: 'Salto de fe',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 6, y: 500, w: 56, h: 36 } },
    { type: 'hazard', id: 'pit1', rect: { x: 70, y: 530, w: 50, h: 40 } },
    { type: 'bounce_pad', id: 'pad', rect: { x: 130, y: 494, w: 56, h: 32 }, power: -21 },
    { type: 'hazard', id: 'pit2', rect: { x: 200, y: 530, w: 160, h: 40 } },
    { type: 'platform', id: 'top_left', rect: { x: 210, y: 280, w: 56, h: 24 }, fallsOnTouch: true },
    { type: 'platform', id: 'top_right', rect: { x: 300, y: 200, w: 70, h: 26 } },
    {
      type: 'exit',
      id: 'real',
      rect: { x: 220, y: 182, w: 48, h: 98 },
      real: true,
      runsAwayOnApproach: true,
      runDistanceX: 90,
      runDistanceY: -70,
    },
  ],
};

export const level18: LevelDef = {
  id: 18,
  title: 'Doble rebote',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 6, y: 500, w: 50, h: 36 } },
    { type: 'bounce_pad', id: 'b1', rect: { x: 68, y: 494, w: 48, h: 32 }, power: -19 },
    { type: 'hazard', id: 'sp1', rect: { x: 128, y: 400, w: 36, h: 48 } },
    { type: 'bounce_pad', id: 'b2', rect: { x: 180, y: 494, w: 48, h: 32 }, power: -21 },
    { type: 'hazard', id: 'sp2', rect: { x: 240, y: 380, w: 36, h: 48 } },
    { type: 'platform', id: 'mid', rect: { x: 280, y: 320, w: 50, h: 24 }, fallsOnTouch: true },
    // Cebo aparte (no es el peldaño)
    { type: 'platform', id: 'bait', rect: { x: 200, y: 280, w: 56, h: 24 } },
    { type: 'exit', id: 'fake', rect: { x: 204, y: 182, w: 46, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'goal', rect: { x: 300, y: 180, w: 70, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 310, y: 82, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'floor', rect: { x: 120, y: 545, w: 200, h: 40 } },
  ],
};

export const level19: LevelDef = {
  id: 19,
  title: 'Piso fantasma',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 60, h: 36 } },
    { type: 'platform', id: 'ghost1', rect: { x: 90, y: 470, w: 56, h: 24 }, ghost: true },
    { type: 'hazard', id: 'h1', rect: { x: 155, y: 450, w: 28, h: 40 } },
    { type: 'platform', id: 'real2', rect: { x: 192, y: 440, w: 56, h: 24 } },
    { type: 'platform', id: 'ghost3', rect: { x: 270, y: 400, w: 56, h: 24 }, ghost: true },
    { type: 'platform', id: 'ghost4', rect: { x: 200, y: 330, w: 56, h: 24 }, ghost: true },
    { type: 'platform', id: 'top_goal', rect: { x: 280, y: 260, w: 80, h: 28 } },
    // Cebo aparte; rayo en secret a la izquierda
    { type: 'platform', id: 'bait', rect: { x: 280, y: 380, w: 80, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 290, y: 282, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'secret', rect: { x: 120, y: 220, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 130, y: 122, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'pit', rect: { x: 70, y: 555, w: 280, h: 40 } },
  ],
};

export const level20: LevelDef = {
  id: 20,
  title: 'Inversor al revés',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 70, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_inv',
      rect: { x: 85, y: 340, w: 32, h: 170 },
      action: 'invert_controls',
    },
    { type: 'bounce_pad', id: 'pad', rect: { x: 130, y: 494, w: 56, h: 32 }, power: -20.5 },
    { type: 'hazard', id: 'air', rect: { x: 210, y: 300, w: 40, h: 48 } },
    { type: 'hazard', id: 'ceil', rect: { x: 180, y: 60, w: 160, h: 36 } },
    { type: 'platform', id: 'high', rect: { x: 260, y: 220, w: 90, h: 28 } },
    // Cebo aparte; rayo a la izquierda
    { type: 'platform', id: 'bait', rect: { x: 260, y: 360, w: 90, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 270, y: 262, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'real_p', rect: { x: 160, y: 180, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 170, y: 82, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'floor', rect: { x: 190, y: 540, w: 170, h: 40 } },
  ],
};

export const level21: LevelDef = {
  id: 21,
  title: 'Fusibles',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 70, h: 36 } },
    { type: 'fuse', id: 'f1', rect: { x: 90, y: 430, w: 28, h: 28 } },
    { type: 'hazard', id: 'h1', rect: { x: 130, y: 470, w: 36, h: 48 } },
    { type: 'platform', id: 'mid', rect: { x: 176, y: 480, w: 56, h: 28 }, fallsOnTouch: true },
    { type: 'fuse', id: 'f2', rect: { x: 250, y: 360, w: 28, h: 28 } },
    { type: 'platform', id: 'up', rect: { x: 240, y: 400, w: 60, h: 26 } },
    { type: 'hazard', id: 'h2', rect: { x: 310, y: 380, w: 32, h: 44 } },
    { type: 'platform', id: 'door_p', rect: { x: 300, y: 280, w: 70, h: 28 } },
    {
      type: 'exit',
      id: 'real',
      rect: { x: 310, y: 182, w: 50, h: 98 },
      real: true,
      requiresFuses: 2,
    },
    // Cebo en el piso (callejón), no sobre mid
    { type: 'platform', id: 'bait', rect: { x: 176, y: 380, w: 56, h: 26 } },
    { type: 'exit', id: 'fake', rect: { x: 180, y: 282, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'hazard', id: 'pit', rect: { x: 80, y: 550, w: 240, h: 40 } },
  ],
};

export const level22: LevelDef = {
  id: 22,
  title: 'Ritmo intermitente',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 6, y: 500, w: 56, h: 36 } },
    {
      type: 'platform',
      id: 'blink1',
      rect: { x: 80, y: 470, w: 52, h: 24 },
      blinking: { onDuration: 50, offDuration: 40, offset: 0 },
    },
    { type: 'hazard', id: 'h1', rect: { x: 145, y: 450, w: 28, h: 40 } },
    {
      type: 'platform',
      id: 'blink2',
      rect: { x: 184, y: 440, w: 52, h: 24 },
      blinking: { onDuration: 50, offDuration: 40, offset: 25 },
    },
    {
      type: 'platform',
      id: 'blink3',
      rect: { x: 260, y: 400, w: 52, h: 24 },
      blinking: { onDuration: 45, offDuration: 45, offset: 10 },
    },
    { type: 'platform', id: 'end', rect: { x: 300, y: 300, w: 70, h: 28 } },
    // Cebo aparte; rayo en secret
    { type: 'platform', id: 'bait', rect: { x: 300, y: 420, w: 70, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 308, y: 322, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'secret', rect: { x: 160, y: 250, w: 64, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 168, y: 152, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'pit', rect: { x: 60, y: 555, w: 280, h: 40 } },
  ],
};

export const level23: LevelDef = {
  id: 23,
  title: 'Plataformas móviles',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 60, h: 36 } },
    {
      type: 'platform',
      id: 'mov1',
      rect: { x: 90, y: 460, w: 60, h: 24 },
      moving: { axis: 'x', distance: 50, speed: 1.2 },
    },
    { type: 'hazard', id: 'h1', rect: { x: 160, y: 500, w: 40, h: 40 } },
    {
      type: 'platform',
      id: 'mov2',
      rect: { x: 220, y: 400, w: 60, h: 24 },
      moving: { axis: 'y', distance: 60, speed: 1.0 },
      fallsOnTouch: true,
    },
    { type: 'platform', id: 'end', rect: { x: 300, y: 280, w: 70, h: 28 } },
    {
      type: 'exit',
      id: 'real',
      rect: { x: 310, y: 182, w: 50, h: 98 },
      real: true,
      runsAwayOnApproach: true,
      runDistanceX: -80,
      runDistanceY: -40,
    },
    { type: 'platform', id: 'catch', rect: { x: 180, y: 200, w: 70, h: 26 } },
    { type: 'hazard', id: 'pit', rect: { x: 70, y: 555, w: 250, h: 40 } },
  ],
};

export const level24: LevelDef = {
  id: 24,
  title: 'Apagón + fusibles',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  blackoutOnStart: true,
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 500, w: 64, h: 36 } },
    { type: 'fuse', id: 'f1', rect: { x: 100, y: 420, w: 28, h: 28 } },
    { type: 'hazard', id: 'h1', rect: { x: 140, y: 465, w: 36, h: 48 } },
    { type: 'platform', id: 'm1', rect: { x: 186, y: 480, w: 48, h: 26 }, fallsOnTouch: true },
    { type: 'fuse', id: 'f2', rect: { x: 280, y: 340, w: 28, h: 28 } },
    { type: 'platform', id: 'm2', rect: { x: 260, y: 380, w: 70, h: 26 } },
    // Cebo aparte a la derecha
    { type: 'platform', id: 'bait', rect: { x: 300, y: 260, w: 70, h: 26 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 162, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'door_p', rect: { x: 160, y: 220, w: 80, h: 28 } },
    {
      type: 'exit',
      id: 'real',
      rect: { x: 175, y: 122, w: 50, h: 98 },
      real: true,
      requiresFuses: 2,
    },
    { type: 'hazard', id: 'pit', rect: { x: 80, y: 550, w: 240, h: 40 } },
  ],
};

export const level25: LevelDef = {
  id: 25,
  title: 'Jefe capítulo 2',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 6, y: 500, w: 56, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_inv',
      rect: { x: 70, y: 340, w: 28, h: 170 },
      action: 'invert_controls',
    },
    { type: 'bounce_pad', id: 'b1', rect: { x: 110, y: 494, w: 50, h: 32 }, power: -20 },
    {
      type: 'platform',
      id: 'blink',
      rect: { x: 200, y: 300, w: 56, h: 24 },
      blinking: { onDuration: 40, offDuration: 35, offset: 0 },
    },
    { type: 'hazard', id: 'air', rect: { x: 270, y: 260, w: 36, h: 44 } },
    { type: 'platform', id: 'ghost', rect: { x: 300, y: 220, w: 60, h: 24 }, ghost: true },
    { type: 'platform', id: 'safe', rect: { x: 280, y: 140, w: 80, h: 26 } },
    {
      type: 'exit',
      id: 'real',
      rect: { x: 200, y: 202, w: 48, h: 98 },
      real: true,
      runsAwayOnApproach: true,
      runDistanceX: 100,
      runDistanceY: -60,
    },
    // Cebo aparte (no sobre safe)
    { type: 'platform', id: 'bait', rect: { x: 200, y: 360, w: 70, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 210, y: 262, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'hazard', id: 'ceil', rect: { x: 100, y: 40, w: 180, h: 30 } },
    { type: 'hazard', id: 'floor', rect: { x: 170, y: 545, w: 180, h: 40 } },
  ],
};
