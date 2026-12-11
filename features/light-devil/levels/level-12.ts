import type { LevelDef } from '../types';

export const level12: LevelDef = {
  id: 12,
  title: 'Puerta saltarina',
  width: 380,
  height: 600,
  spawn: { x: 18, y: 440 },
  objects: [
    { type: 'platform', id: 'floor_l', rect: { x: 8, y: 500, w: 120, h: 36 } },
    { type: 'hazard', id: 'pit', rect: { x: 130, y: 540, w: 120, h: 40 } },
    { type: 'platform', id: 'floor_r', rect: { x: 250, y: 500, w: 120, h: 36 } },
    { type: 'platform', id: 'high1', rect: { x: 110, y: 370, w: 64, h: 24 }, fallsOnTouch: true },
    { type: 'hazard', id: 'mid_sp', rect: { x: 190, y: 340, w: 36, h: 40 } },
    { type: 'platform', id: 'high2', rect: { x: 240, y: 260, w: 90, h: 26 } },
    {
      type: 'exit',
      id: 'jumping_exit',
      rect: { x: 40, y: 402, w: 50, h: 98 },
      real: true,
      runsAwayOnApproach: true,
      runDistanceX: 220,
      runDistanceY: -140,
    },
  ],
};
