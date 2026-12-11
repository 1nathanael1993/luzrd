/**
 * Nombres de rango (UI). El registro empieza en 50 pts = Linterna nueva.
 * El peso del voto es aparte (SQL): ≥90 ×2, ≥70 ×1.5, ≤20 ×0.2.
 */

export type TrustRank = {
  min: number;
  max: number;
  name: string;
  shortName: string;
  color: string;
  bg: string;
  icon:
    | "flashlight-outline"
    | "bulb-outline"
    | "battery-charging-outline"
    | "flash-outline"
    | "git-network-outline"
    | "flash";
  blurb: string;
};

export const TRUST_RANKS: TrustRank[] = [
  {
    min: 0,
    max: 99,
    name: "Linterna nueva",
    shortName: "Linterna",
    color: "#94a3b8",
    bg: "#475569",
    icon: "flashlight-outline",
    blurb: "Acabas de llegar con 50 pts. Todavía andas con la linterna del celular.",
  },
  {
    min: 100,
    max: 129,
    name: "Bombillo del patio",
    shortName: "Bombillo",
    color: "#38bdf8",
    bg: "#0284c7",
    icon: "bulb-outline",
    blurb: "Ya se te ve en el barrio. Un bombillo, pero tuyo.",
  },
  {
    min: 130,
    max: 159,
    name: "Inversor del bloque",
    shortName: "Inversor",
    color: "#3b82f6",
    bg: "#2563eb",
    icon: "battery-charging-outline",
    blurb: "Cuando se va, los del bloque preguntan si tú tienes luz.",
  },
  {
    min: 160,
    max: 189,
    name: "Planta del sector",
    shortName: "Planta",
    color: "#10b981",
    bg: "#059669",
    icon: "flash-outline",
    blurb: "Tú eres la planta de la esquina. El sector te tiene de referencia.",
  },
  {
    min: 190,
    max: 219,
    name: "Dueño del circuito",
    shortName: "Circuito",
    color: "#a78bfa",
    bg: "#7c3aed",
    icon: "git-network-outline",
    blurb: "El circuito parece tuyo. Si reportas, el barrio te cree.",
  },
  {
    min: 220,
    max: Infinity,
    name: "Rey del transformador",
    shortName: "Transformador",
    color: "#f59e0b",
    bg: "#d97706",
    icon: "flash",
    blurb: "Nadie discute tu reputación. Hasta el transformador te saluda.",
  },
];

export function getTrustRank(score: number): TrustRank {
  const safe = Number.isFinite(score) ? score : 50;
  return (
    TRUST_RANKS.find((r) => safe >= r.min && safe <= r.max) ?? TRUST_RANKS[0]
  );
}

export function getNextTrustRank(score: number): TrustRank | null {
  const idx = TRUST_RANKS.findIndex(
    (r) => score >= r.min && score <= r.max,
  );
  if (idx < 0 || idx >= TRUST_RANKS.length - 1) return null;
  return TRUST_RANKS[idx + 1];
}

/** Texto corto del peso de voto según trust (misma lógica SQL). */
export function getVoteWeightLabel(score: number): string {
  if (score >= 90) return "Peso del voto: ×2";
  if (score >= 70) return "Peso del voto: ×1.5";
  if (score <= 20) return "Peso del voto: ×0.2";
  return "Peso del voto: ×1";
}

export const TRUST_HOW_IT_WORKS = [
  "Tus puntos de confianza y el ranking son lo mismo. Suben al completar misiones, no por pulsar el botón muchas veces.",
  "Misiones de cuenta: +10 al vincular Google y +5 al elegir tu apodo (una sola vez cada una).",
  "Misiones del mapa: +10 el primer «Se fue» con GPS del día (tú pintas o confirmas) y +5 el primer «Volvió» del día si ya había apagón. El vaivén después entra al mapa, sin más puntos.",
  "Misión del chat: +3 por tu primera publicación o respuesta del día en tu sector.",
  "Avisar a distancia (casa, mamá, trabajo) no suma ni resta. Si mandas demasiados, se pausan un rato.",
  "No te bajamos puntos por reportar. A más puntos, más pesa tu voto en la colmena (×1.5 desde 70, el doble desde 90).",
] as const;
