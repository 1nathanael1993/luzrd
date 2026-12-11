export const LIGHT_DEVIL_STORAGE = {
  unlockedLevel: '@luzrd/light-devil/unlockedLevel',
  bestCompleted: '@luzrd/light-devil/bestCompleted',
  medals: '@luzrd/light-devil/medals',
} as const;

export const ADMOB_TEST = {
  androidApp: 'ca-app-pub-3940256099942544~3347511713',
  iosApp: 'ca-app-pub-3940256099942544~1458002511',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
} as const;

export const PHYSICS = {
  gravity: 0.65,
  moveAccel: 1.45,
  airAccel: 0.85,
  maxSpeedX: 4.8,
  jumpVelocity: -14.2,
  jumpCut: 0.55,
  friction: 0.38,
  coyoteFrames: 12,
  jumpBufferFrames: 12,
  invulnFrames: 45,
  playerW: 42,
  playerH: 52,
  terminalVy: 16,
} as const;

export const DOMINICAN_DEATH_QUOTES = [
  '¡Diablo, se explotó el transformador!',
  '¡Maldita EDEESTE!',
  '¡Se fue la luz, carajo!',
  '¡Prende la planta rápido!',
  '¡Ese breaker no aguantó!',
  '¡Búscame una vela!',
  '¡Tremendo bajón de voltaje!',
  '¡Te cortaron la luz por mala paga!',
  '¡Llama a Edesur a ver qué dicen!',
  '¡Se quemó el inversor!',
  '¡Hasta la batería se vació!',
  '¡Eso fue un circuito bravo!',
  '¡Se fue el circuito 4!',
  '¡Cuidado con ese cable pelao!',
  '¡Ni con planta eléctrica pasas esto!',
  '¡Te electrocutaste como un gato en poste!',
  '¡Pasa la tarjeta de prepago a ver!',
  '¡Se frieron los plomos!',
] as const;

export const GAME_COLORS = {
  bg: '#0b1220',
  platform: '#1e293b',
  platformEdge: '#334155',
  accent: '#facc15',
  fakeExit: '#3d8b4a',
  bouncePad: '#eab308',
  fuse: '#38bdf8',
} as const;

export const INITIAL_LIVES = 3;
export const TOTAL_LEVELS = 50;
