import type { LevelDef } from '../types';

export const level09: LevelDef = {
  id: 9,
  title: 'Chispa traicionera',
  width: 380,
  height: 600,
  spawn: { x: 18, y: 440 },
  objects: [
    { type: 'platform', id: 'p1', rect: { x: 8, y: 500, w: 80, h: 36 } },
    {
      type: 'trigger_zone',
      id: 't_surprise',
      rect: { x: 95, y: 340, w: 44, h: 160 },
      action: 'surprise_spark',
      targetId: 'sp_hidden',
    },
    {
      type: 'hazard',
      id: 'sp_hidden',
      rect: { x: 160, y: 430, w: 48, h: 48 },
      surpriseOnTrigger: 't_surprise',
    },
    { type: 'platform', id: 'p2', rect: { x: 150, y: 500, w: 56, h: 28 } },
    { type: 'hazard', id: 'sp2', rect: { x: 216, y: 460, w: 36, h: 48 } },
    { type: 'platform', id: 'p3', rect: { x: 260, y: 440, w: 56, h: 28 }, fallsOnTouch: true },
    // Landing limpio
    { type: 'platform', id: 'p4', rect: { x: 300, y: 320, w: 70, h: 28 } },
    // Cebo más a la derecha / abajo visual
    { type: 'platform', id: 'bait', rect: { x: 300, y: 500, w: 70, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 310, y: 402, w: 48, h: 98 }, real: false, label: 'Salida' },
    // Real: a la izquierda desde p4
    { type: 'platform', id: 'real_p', rect: { x: 160, y: 230, w: 80, h: 26 } },
    { type: 'exit', id: 'real', rect: { x: 175, y: 132, w: 50, h: 98 }, real: true },
  ],
};
