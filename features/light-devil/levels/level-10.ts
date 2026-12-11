import type { LevelDef } from '../types';

export const level10: LevelDef = {
  id: 10,
  title: 'Corte programado',
  width: 380,
  height: 600,
  spawn: { x: 14, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 6, y: 500, w: 50, h: 36 } },
    { type: 'platform', id: 'f1', rect: { x: 68, y: 485, w: 42, h: 22 }, fallsOnTouch: true },
    { type: 'platform', id: 'f2', rect: { x: 122, y: 460, w: 42, h: 22 }, fallsOnTouch: true },
    { type: 'hazard', id: 'mid', rect: { x: 170, y: 430, w: 28, h: 40 } },
    { type: 'platform', id: 'f3', rect: { x: 206, y: 440, w: 42, h: 22 }, fallsOnTouch: true },
    { type: 'platform', id: 'f4', rect: { x: 260, y: 410, w: 42, h: 22 }, fallsOnTouch: true },
    // Landing limpio
    { type: 'platform', id: 'goal', rect: { x: 310, y: 360, w: 60, h: 28 } },
    // Cebo arriba
    { type: 'platform', id: 'bait', rect: { x: 310, y: 200, w: 60, h: 26 } },
    { type: 'exit', id: 'fake', rect: { x: 316, y: 102, w: 48, h: 98 }, real: false, label: 'Salida' },
    // Real: izquierda desde goal
    { type: 'platform', id: 'secret', rect: { x: 180, y: 280, w: 80, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 195, y: 182, w: 50, h: 98 }, real: true },
    { type: 'hazard', id: 'pit', rect: { x: 55, y: 555, w: 270, h: 40 } },
  ],
};
