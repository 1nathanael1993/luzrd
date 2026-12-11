export type OutageStatus = 'ACTIVE' | 'RESOLVING' | 'RESTORED' | 'UNSTABLE';

export interface OutageUIConfig {
  color: string;
  message: string;
}

export const OUTAGE_STATES: Record<OutageStatus, OutageUIConfig> = {
  ACTIVE: { color: '#E11D48', message: 'Sin luz' },
  RESOLVING: { color: '#EA580C', message: 'Restableciéndose' },
  RESTORED: { color: '#16A34A', message: 'Luz restaurada' },
  UNSTABLE: { color: '#CA8A04', message: 'Intermitente (Arbolito)' },
};
