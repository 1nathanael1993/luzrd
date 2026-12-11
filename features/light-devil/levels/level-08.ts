import type { LevelDef } from '../types';

export const level08: LevelDef = {
  id: 8,
  title: 'Inversor dañado',
  width: 380,
  height: 600,
  spawn: { x: 18, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 90, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_invert',
      rect: { x: 100, y: 350, w: 36, h: 160 },
      action: 'invert_controls',
    },
    { type: 'hazard', id: 'sp1', rect: { x: 120, y: 470, w: 40, h: 48 } },
    { type: 'platform', id: 'p2', rect: { x: 168, y: 500, w: 52, h: 28 } },
    { type: 'hazard', id: 'sp2', rect: { x: 228, y: 455, w: 36, h: 52 } },
    { type: 'platform', id: 'p3', rect: { x: 272, y: 480, w: 52, h: 28 } },
    // Cebo en el piso
    { type: 'platform', id: 'bait', rect: { x: 310, y: 500, w: 64, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 318, y: 402, w: 48, h: 98 }, real: false, label: 'Salida' },
    // Camino real: subir desde p3
    { type: 'platform', id: 'high', rect: { x: 250, y: 340, w: 70, h: 26 } },
    { type: 'hazard', id: 'high_sp', rect: { x: 230, y: 300, w: 28, h: 36 } },
    { type: 'platform', id: 'goal', rect: { x: 280, y: 240, w: 80, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 295, y: 142, w: 50, h: 98 }, real: true },
  ],
};
