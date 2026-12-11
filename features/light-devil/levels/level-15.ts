import type { LevelDef } from '../types';

export const level15: LevelDef = {
  id: 15,
  title: 'Circuito final',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 6, y: 500, w: 64, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_black',
      rect: { x: 75, y: 350, w: 28, h: 160 },
      action: 'blackout',
    },
    { type: 'platform', id: 'f1', rect: { x: 95, y: 475, w: 48, h: 22 }, fallsOnTouch: true },
    { type: 'hazard', id: 'sp1', rect: { x: 150, y: 455, w: 36, h: 48 } },
    { type: 'platform', id: 'f2', rect: { x: 196, y: 445, w: 48, h: 22 }, fallsOnTouch: true },
    {
      type: 'trigger_zone',
      id: 't_inv',
      rect: { x: 250, y: 320, w: 28, h: 160 },
      action: 'invert_controls',
    },
    // Landing limpio
    { type: 'platform', id: 'f3', rect: { x: 280, y: 400, w: 56, h: 26 } },
    // Cebo aparte (callejón abajo)
    { type: 'platform', id: 'bait', rect: { x: 300, y: 500, w: 70, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 402, w: 48, h: 98 }, real: false, label: 'Salida' },
    {
      type: 'exit',
      id: 'runner_final',
      rect: { x: 200, y: 302, w: 48, h: 98 },
      real: true,
      runsAwayOnApproach: true,
      runDistanceX: 90,
      runDistanceY: -100,
    },
    { type: 'platform', id: 'land', rect: { x: 290, y: 230, w: 80, h: 26 } },
    { type: 'hazard', id: 'pit', rect: { x: 70, y: 555, w: 260, h: 40 } },
  ],
};
