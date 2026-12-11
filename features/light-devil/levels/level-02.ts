import type { LevelDef } from '../types';

/** Chispas en el piso; la falsa está en un callejón abajo, la real arriba. */
export const level02: LevelDef = {
  id: 2,
  title: 'Chispas',
  width: 380,
  height: 600,
  spawn: { x: 18, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 70, h: 36 } },
    { type: 'hazard', id: 'h1', rect: { x: 82, y: 470, w: 40, h: 48 } },
    { type: 'platform', id: 'p2', rect: { x: 128, y: 500, w: 52, h: 28 } },
    { type: 'hazard', id: 'h2', rect: { x: 188, y: 455, w: 36, h: 52 } },
    { type: 'platform', id: 'p3', rect: { x: 232, y: 490, w: 52, h: 28 } },
    // Cebo: callejón con falsa (no es peldaño del camino real)
    { type: 'platform', id: 'bait', rect: { x: 300, y: 500, w: 70, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 402, w: 48, h: 98 }, real: false, label: 'Salida' },
    // Camino real: subir desde p3
    { type: 'platform', id: 'up1', rect: { x: 220, y: 380, w: 64, h: 26 } },
    { type: 'hazard', id: 'h3', rect: { x: 290, y: 360, w: 32, h: 40 } },
    { type: 'platform', id: 'up2', rect: { x: 290, y: 280, w: 80, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 305, y: 182, w: 50, h: 98 }, real: true },
  ],
};
