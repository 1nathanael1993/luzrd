import type { LevelDef } from '../types';

export const level13: LevelDef = {
  id: 13,
  title: 'El cobro',
  width: 380,
  height: 600,
  spawn: { x: 18, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 100, h: 36 } },
    {
      type: 'switch',
      id: 'sw_blackout',
      rect: { x: 55, y: 452, w: 44, h: 36 },
      fake: true,
      label: 'EDE',
      triggersBlackout: true,
    },
    { type: 'hazard', id: 'sp1', rect: { x: 120, y: 465, w: 44, h: 48 } },
    // Peldaño limpio (cae, pero sin puerta)
    { type: 'platform', id: 'p2', rect: { x: 172, y: 490, w: 56, h: 28 }, fallsOnTouch: true },
    { type: 'hazard', id: 'sp2', rect: { x: 250, y: 450, w: 40, h: 48 } },
    { type: 'platform', id: 'p3', rect: { x: 300, y: 400, w: 70, h: 30 } },
    // Cebo opcional abajo
    { type: 'platform', id: 'bait', rect: { x: 172, y: 380, w: 70, h: 26 } },
    { type: 'exit', id: 'fake', rect: { x: 183, y: 282, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'p4', rect: { x: 280, y: 270, w: 80, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 295, y: 172, w: 50, h: 98 }, real: true },
  ],
};
