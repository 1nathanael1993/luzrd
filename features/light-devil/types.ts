export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export type ArrowDirection = 'up' | 'down' | 'left' | 'right';

export type TrollTriggerType =
  | 'door_run'          // La puerta huye cuando te acercas
  | 'blackout'          // Pantalla negra total a oscuras
  | 'falling_platform'  // Piso que se desploma al pisarlo
  | 'invert_controls'   // Controles invertidos por batería mala
  | 'surprise_spark'    // Chispa sorpresa que aparece cerca
  | 'fake_exit_taunt'   // Puerta falsa que se burla
  | 'wind_gust';        // Ráfaga repentina de viento

export type LevelObject =
  | {
      type: 'platform';
      id: string;
      rect: Rect;
      fallsOnTouch?: boolean;
      fallDelayMs?: number;
      ghost?: boolean; // Se desvanece al tocar (ilusión)
      moving?: { axis: 'x' | 'y'; distance: number; speed: number };
      blinking?: { onDuration: number; offDuration: number; offset?: number };
    }
  | {
      type: 'hazard';
      id: string;
      rect: Rect;
      spawnOnSwitch?: string;
      surpriseOnTrigger?: string;
      moving?: { axis: 'x' | 'y'; distance: number; speed: number };
    }
  | {
      type: 'exit';
      id: string;
      rect: Rect;
      real: boolean;
      label?: string;
      runsAwayOnApproach?: boolean;
      runDistanceX?: number;
      runDistanceY?: number;
      requiresFuses?: number; // Requiere recoger N fusibles para abrir
    }
  | {
      type: 'switch';
      id: string;
      rect: Rect;
      fake: boolean;
      label?: string;
      removesPlatformId?: string;
      spawnsHazardId?: string;
      triggersBlackout?: boolean;
      invertsControls?: boolean;
    }
  | {
      type: 'arrow';
      id: string;
      x: number;
      y: number;
      direction: ArrowDirection;
      decoy?: boolean;
    }
  | {
      type: 'trigger_zone';
      id: string;
      rect: Rect;
      action: TrollTriggerType;
      targetId?: string;
    }
  | {
      type: 'bounce_pad'; // Batería de inversor / trampolín
      id: string;
      rect: Rect;
      power?: number;
    }
  | {
      type: 'fuse'; // Fusible para restaurar la luz de la puerta
      id: string;
      rect: Rect;
    };

export interface LevelDef {
  id: number;
  title: string;
  subtitle?: string;
  hint?: string;
  width: number;
  height: number;
  spawn: Vec2;
  objects: LevelObject[];
  blackoutOnStart?: boolean;
  wind?: number; // Viento horizontal constante (-2.0 a 2.0)
  gravityScale?: number; // 0.6 = bajo voltaje (flotas), 1.2 = sobretensión (pesas)
  screenWrap?: boolean; // Pac-Man wrap: traspasar la pared izquierda te teletransporta a la derecha
}

export interface ShardParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vRot: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  onGround: boolean;
  facing: 1 | -1;
  coyote: number;
  jumpBuf: number;
  invuln: number;
  squashY: number;
  squashX: number;
}

export type GamePhase = 'playing' | 'gameover' | 'complete';
