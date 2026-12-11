import type { LevelDef } from '../types';

export const level06: LevelDef = {
  id: 6,
  title: 'Breaker sensible',
  width: 380,
  height: 600,
  spawn: { x: 16, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 60, h: 36 } },
    { type: 'platform', id: 'fall1', rect: { x: 90, y: 470, w: 52, h: 24 }, fallsOnTouch: true },
    { type: 'hazard', id: 'gap1', rect: { x: 148, y: 500, w: 28, h: 40 } },
    { type: 'platform', id: 'fall2', rect: { x: 182, y: 440, w: 52, h: 24 }, fallsOnTouch: true },
    { type: 'hazard', id: 'gap2', rect: { x: 240, y: 470, w: 28, h: 40 } },
    { type: 'platform', id: 'fall3', rect: { x: 274, y: 400, w: 52, h: 24 }, fallsOnTouch: true },
    // Landing limpio (sin puerta)
    { type: 'platform', id: 'safe', rect: { x: 300, y: 300, w: 70, h: 28 } },
    // Cebo arriba a la derecha
    { type: 'platform', id: 'bait', rect: { x: 300, y: 180, w: 70, h: 26 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 82, w: 48, h: 98 }, real: false, label: 'Salida' },
    // Real: volver a la izquierda desde safe
    { type: 'platform', id: 'real_plat', rect: { x: 160, y: 220, w: 80, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 175, y: 122, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'sp_bottom', rect: { x: 70, y: 560, w: 250, h: 36 } },
  ],
};
