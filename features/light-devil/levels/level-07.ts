import type { LevelDef } from '../types';

export const level07: LevelDef = {
  id: 7,
  title: 'Puerta mentirosa',
  width: 380,
  height: 600,
  spawn: { x: 20, y: 440 },
  objects: [
    { type: 'platform', id: 'floor', rect: { x: 0, y: 500, w: 140, h: 36 } },
    { type: 'hazard', id: 'floor_pit', rect: { x: 140, y: 540, w: 100, h: 40 } },
    { type: 'platform', id: 'bait', rect: { x: 150, y: 500, w: 90, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 168, y: 402, w: 54, h: 98 }, real: false, label: 'Salida' },
    { type: 'hazard', id: 'under_fake', rect: { x: 250, y: 480, w: 40, h: 48 } },
    { type: 'platform', id: 'top1', rect: { x: 16, y: 380, w: 70, h: 24 } },
    { type: 'platform', id: 'top2', rect: { x: 120, y: 290, w: 64, h: 24 }, fallsOnTouch: true },
    { type: 'hazard', id: 'air', rect: { x: 200, y: 250, w: 36, h: 40 } },
    { type: 'platform', id: 'top3', rect: { x: 260, y: 210, w: 90, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 280, y: 112, w: 50, h: 98 }, real: true },
  ],
};
