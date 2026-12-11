import type { LevelDef } from '../types';

export const level14: LevelDef = {
  id: 14,
  title: 'Todo al revés',
  width: 380,
  height: 600,
  spawn: { x: 18, y: 440 },
  blackoutOnStart: true,
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 70, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_inv',
      rect: { x: 82, y: 350, w: 36, h: 160 },
      action: 'invert_controls',
    },
    { type: 'hazard', id: 'sp1', rect: { x: 105, y: 465, w: 40, h: 48 } },
    { type: 'platform', id: 'p2', rect: { x: 154, y: 490, w: 48, h: 28 } },
    { type: 'hazard', id: 'sp2', rect: { x: 210, y: 450, w: 36, h: 52 } },
    { type: 'platform', id: 'p3', rect: { x: 254, y: 470, w: 44, h: 28 }, fallsOnTouch: true },
    { type: 'exit', id: 'fake', rect: { x: 300, y: 402, w: 48, h: 98 }, real: false, label: 'Salida' },
    { type: 'platform', id: 'p4', rect: { x: 310, y: 500, w: 60, h: 36 } },
    { type: 'platform', id: 'high', rect: { x: 200, y: 280, w: 70, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 210, y: 182, w: 50, h: 98 }, real: true },
  ],
};
