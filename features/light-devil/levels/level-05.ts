import type { LevelDef } from '../types';

export const level05: LevelDef = {
  id: 5,
  title: 'Interruptor mentiroso',
  width: 380,
  height: 600,
  spawn: { x: 20, y: 350 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 8, y: 410, w: 90, h: 36 } },
    { type: 'platform', id: 'up1', rect: { x: 12, y: 300, w: 70, h: 26 } },
    { type: 'hazard', id: 'sp1', rect: { x: 70, y: 470, w: 48, h: 48 } },
    { type: 'platform', id: 'center', rect: { x: 130, y: 500, w: 70, h: 32 } },
    { type: 'exit', id: 'fake', rect: { x: 140, y: 402, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'hazard', id: 'sp2', rect: { x: 220, y: 470, w: 48, h: 48 } },
    { type: 'platform', id: 'step', rect: { x: 280, y: 400, w: 80, h: 30 } },
    { type: 'platform', id: 'tower', rect: { x: 286, y: 280, w: 80, h: 30 } },
    { type: 'exit', id: 'real', rect: { x: 300, y: 182, w: 50, h: 98 }, real: true },
    { type: 'platform', id: 'switch-plat', rect: { x: 140, y: 180, w: 80, h: 28 } },
    {
      type: 'switch',
      id: 'fake-luz',
      rect: { x: 158, y: 132, w: 44, h: 36 },
      fake: true,
      label: 'Luz',
      removesPlatformId: 'step',
    },
    { type: 'hazard', id: 'ceiling', rect: { x: 140, y: 80, w: 80, h: 30 } },
  ],
};
