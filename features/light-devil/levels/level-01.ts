import type { LevelDef } from '../types';

/**
 * Tutorial cruel pero justo:
 * La "Salida" verde es un callejón a la altura del piso.
 * El camino real es SALTAR ARRIBA (peldaños limpios) hasta el rayo.
 * Nunca hay que aterrizar en la plataforma de la puerta falsa.
 */
export const level01: LevelDef = {
  id: 1,
  title: 'Primer paso',
  width: 380,
  height: 600,
  spawn: { x: 24, y: 440 },
  objects: [
    { type: 'platform', id: 'start', rect: { x: 10, y: 500, w: 100, h: 36 } },
    // Cebo al ras del piso (callejón)
    { type: 'platform', id: 'bait', rect: { x: 140, y: 500, w: 90, h: 36 } },
    { type: 'exit', id: 'fake', rect: { x: 158, y: 402, w: 50, h: 98 }, real: false, label: 'Salida' },
    { type: 'hazard', id: 'pit', rect: { x: 240, y: 540, w: 130, h: 40 } },
    // Camino real: subir (plataformas limpias, sin puertas)
    { type: 'platform', id: 'up1', rect: { x: 40, y: 390, w: 80, h: 26 } },
    { type: 'platform', id: 'up2', rect: { x: 160, y: 300, w: 80, h: 26 } },
    { type: 'platform', id: 'goal', rect: { x: 280, y: 250, w: 90, h: 28 } },
    { type: 'exit', id: 'real', rect: { x: 300, y: 152, w: 50, h: 98 }, real: true },
  ],
};
