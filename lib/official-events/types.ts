/**
 * Tipos de mantenimientos y avisos que muestra la app.
 * El estado que sale de los reportes de vecinos vive aparte.
 */

export const PARSER_VERSION = 'edeeste-pdf@1';
export const INSTAGRAM_PARSER_VERSION = 'edeeste-instagram@2';

export type OfficialSource =
  | 'edeeste_pdf'
  | 'edeeste_instagram'
  | 'user_reports';

export type EventKind =
  | 'scheduled_maintenance'
  | 'outage_notice'
  | 'restoration'
  | 'advisory';

export type EventStatus =
  | 'scheduled'
  | 'probable'
  | 'confirmed'
  | 'restored'
  | 'cancelled'
  | 'needs_review'
  | 'superseded';

export type AreaMappingStatus = 'mapped' | 'unknown' | 'review';

export type ValidationCode =
  | 'invalid_date'
  | 'invalid_time'
  | 'inverted_schedule'
  | 'missing_circuit'
  | 'missing_areas'
  | 'missing_cause'
  | 'missing_municipality'
  | 'incomplete_row'
  | 'ambiguous'
  | 'unknown_area'
  | 'structure_change'
  | 'duplicate';

export interface ValidationIssue {
  code: ValidationCode;
  message: string;
  field?: string;
}

export interface NormalizedArea {
  rawName: string;
  normalizedName: string;
  isPartial: boolean;
  mappingStatus: AreaMappingStatus;
  sectorSlug?: string;
  provinceSlug?: string;
}

export interface NormalizedEvent {
  source: OfficialSource;
  sourceConfidence: number;
  eventKind: EventKind;
  status: EventStatus;
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  municipality: string | null;
  municipalitySlug: string | null;
  circuitCode: string | null;
  circuitName: string | null;
  cause: string | null;
  areas: NormalizedArea[];
  parseConfidence: number;
  validationIssues: ValidationIssue[];
  fingerprint: string;
  raw: Record<string, unknown>;
}

export interface ParsedDocument {
  source: OfficialSource;
  title: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  parserVersion: string;
  warnings: ValidationIssue[];
}

export interface ParseResult {
  document: ParsedDocument;
  events: NormalizedEvent[];
}

export interface GeoAlias {
  alias: string;
  displayName: string;
  sectorSlug: string;
  provinceSlug: string;
  matchRadiusM?: number;
}

export const SOURCE_CONFIDENCE: Record<OfficialSource, number> = {
  edeeste_pdf: 1.0,
  edeeste_instagram: 0.85,
  user_reports: 0.45,
};

export const DEFAULT_MATCH_RADIUS_M = 1200;
export const PARTIAL_RADIUS_FACTOR = 0.6;
export const MVP_PROVINCE_SLUG = 'santo-domingo-este';
