import type { LevelDef } from '../types';

/** La puerta huye; detrás hay chispas. */
export const level03: LevelDef = {
  id: 3,
  title: 'La puerta tímida',
  width: 380,
  height: 600,
  spawn: { x: 20, y: 440 },
  objects: [
    { type: 'platform', id: 'floor', rect: { x: 8, y: 500, w: 200, h: 36 } },
    { type: 'hazard', id: 'mid', rect: { x: 170, y: 460, w: 40, h: 48 } },
    { type: 'platform', id: 'right', rect: { x: 250, y: 500, w: 120, h: 36 } },
    { type: 'hazard', id: 'corner', rect: { x: 340, y: 430, w: 30, h: 70 } },
    {
      type: 'exit',
      id: 'runner',
      rect: { x: 90, y: 402, w: 50, h: 98 },
      real: true,
      runsAwayOnApproach: true,
      runDistanceX: 180,
    },
  ],
};
