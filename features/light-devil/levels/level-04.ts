import type { LevelDef } from '../types';

export const level04: LevelDef = {
  id: 4,
  title: 'Apagón',
  width: 380,
  height: 600,
  spawn: { x: 18, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 80, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_blackout',
      rect: { x: 95, y: 360, w: 36, h: 150 },
      action: 'blackout',
    },
    { type: 'hazard', id: 'h1', rect: { x: 120, y: 470, w: 44, h: 48 } },
    { type: 'platform', id: 'p2', rect: { x: 172, y: 500, w: 50, h: 28 } },
    { type: 'hazard', id: 'h2', rect: { x: 230, y: 455, w: 40, h: 52 } },
    // Peldaño limpio (sin puerta)
    { type: 'platform', id: 'p3', rect: { x: 268, y: 460, w: 48, h: 28 } },
    // Cebo abajo a la derecha (callejón aparte)
    { type: 'platform', id: 'bait', rect: { x: 300, y: 520, w: 70, h: 28 } },
    { type: 'exit', id: 'fake', rect: { x: 312, y: 422, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'high', rect: { x: 290, y: 280, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 300, y: 182, w: 50, h: 98 }, real: true },
  ],
};
