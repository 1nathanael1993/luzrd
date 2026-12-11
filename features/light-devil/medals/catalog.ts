export type MedalId =
  | 'primer-paso'
  | 'chispas'
  | 'puerta-timida'
  | 'apagon-los-mina'
  | 'no-toque-interruptor'
  | 'breaker-sensible'
  | 'no-salida-falsa'
  | 'inversor-loco'
  | 'super-bateria'
  | 'cazador-fusibles'
  | 'maestro-vaiven'
  | 'contra-viento'
  | 'mitad-camino'
  | 'volvio-la-luz'
  | 'intactas'
  | 'se-fue-la-luz'
  | 'vi-el-anuncio';

export interface MedalDef {
  id: MedalId;
  title: string;
  hint: string;
}

export const LIGHT_DEVIL_MEDALS: MedalDef[] = [
  {
    id: 'primer-paso',
    title: 'Primer paso',
    hint: 'Completa el nivel 1.',
  },
  {
    id: 'chispas',
    title: 'No me electrocuté',
    hint: 'Completa el nivel 2 sobre las chispas.',
  },
  {
    id: 'puerta-timida',
    title: 'Atrapa la puerta',
    hint: 'Alcanza la puerta que huye en el nivel 3.',
  },
  {
    id: 'apagon-los-mina',
    title: 'Apagón en Los Mina',
    hint: 'Sobrevive a oscuras en el nivel 4.',
  },
  {
    id: 'no-toque-interruptor',
    title: 'Sobreviví al interruptor',
    hint: 'Termina el nivel 5 sin tocar el botón «Luz».',
  },
  {
    id: 'breaker-sensible',
    title: 'Pies ligeros',
    hint: 'Pasa el nivel 6 sobre plataformas que caen.',
  },
  {
    id: 'no-salida-falsa',
    title: 'Esa no era la salida',
    hint: 'Termina el nivel 7 sin caer en la puerta verde.',
  },
  {
    id: 'inversor-loco',
    title: 'Electricista con experiencia',
    hint: 'Gana el nivel 8 con los controles invertidos.',
  },
  {
    id: 'super-bateria',
    title: 'Salto de batería',
    hint: 'Rebota con la batería de inversor en el nivel 16.',
  },
  {
    id: 'cazador-fusibles',
    title: 'Cazador de fusibles',
    hint: 'Completa el puzzle de 3 fusibles en el nivel 25.',
  },
  {
    id: 'maestro-vaiven',
    title: 'Maestro del vaivén',
    hint: 'Supera las plataformas parpadeantes del nivel 31.',
  },
  {
    id: 'contra-viento',
    title: 'Contra viento y marea',
    hint: 'Pasa el nivel 36 con viento huracanado en contra.',
  },
  {
    id: 'mitad-camino',
    title: 'Medio Tendido (25/50)',
    hint: 'Llega a la mitad del juego (Nivel 25 completado).',
  },
  {
    id: 'volvio-la-luz',
    title: '¡PRESIDENTE DE LA CDEEE!',
    hint: '¡Completa los 50 niveles de Light Devil!',
  },
  {
    id: 'intactas',
    title: 'Bombillo intacto',
    hint: 'Pasa un nivel sin perder ninguna vida.',
  },
  {
    id: 'se-fue-la-luz',
    title: '¡Se fue la luz!',
    hint: 'Pierde las 3 vidas por primera vez.',
  },
  {
    id: 'vi-el-anuncio',
    title: 'Inversor prestado',
    hint: 'Continúa después de ver el anuncio.',
  },
];
