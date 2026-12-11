import type { LevelDef } from '../types';

export const level11: LevelDef = {
  id: 11,
  title: 'Buscando la vela',
  width: 380,
  height: 600,
  spawn: { x: 18, y: 440 },
  blackoutOnStart: true,
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 70, h: 36 } },
    { type: 'hazard', id: 'h1', rect: { x: 88, y: 465, w: 40, h: 48 } },
    { type: 'platform', id: 'p2', rect: { x: 136, y: 490, w: 52, h: 28 } },
    { type: 'hazard', id: 'h2', rect: { x: 196, y: 450, w: 36, h: 52 } },
    { type: 'platform', id: 'p3', rect: { x: 240, y: 470, w: 52, h: 28 }, fallsOnTouch: true },
    // Landing limpio (sin puerta)
    { type: 'platform', id: 'p4', rect: { x: 300, y: 380, w: 70, h: 28 } },
    // Cebo abajo a la derecha
    { type: 'platform', id: 'bait', rect: { x: 300, y: 500, w: 70, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 402, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'high', rect: { x: 200, y: 260, w: 80, h: 26 } },
    { type: 'hazard', id: 'ceil', rect: { x: 180, y: 180, w: 50, h: 30 } },
    { type: 'exit', id: 'real', rect: { x: 215, y: 162, w: 50, h: 98 }, real: true },
  ],
};
