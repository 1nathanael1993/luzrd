import type { LevelDef } from '../types';
import { level01 } from './level-01';
import { level02 } from './level-02';
import { level03 } from './level-03';
import { level04 } from './level-04';
import { level05 } from './level-05';
import { level06 } from './level-06';
import { level07 } from './level-07';
import { level08 } from './level-08';
import { level09 } from './level-09';
import { level10 } from './level-10';
import { level11 } from './level-11';
import { level12 } from './level-12';
import { level13 } from './level-13';
import { level14 } from './level-14';
import { level15 } from './level-15';
import {
  level16,
  level17,
  level18,
  level19,
  level20,
  level21,
  level22,
  level23,
  level24,
  level25,
} from './chapter-02';
import {
  level26,
  level27,
  level28,
  level29,
  level30,
  level31,
  level32,
  level33,
  level34,
  level35,
} from './chapter-03';
import {
  level36,
  level37,
  level38,
  level39,
  level40,
  level41,
  level42,
  level43,
  level44,
  level45,
} from './chapter-04';
import {
  level46,
  level47,
  level48,
  level49,
  level50,
} from './chapter-05';

export const LIGHT_DEVIL_LEVELS: LevelDef[] = [
  level01,
  level02,
  level03,
  level04,
  level05,
  level06,
  level07,
  level08,
  level09,
  level10,
  level11,
  level12,
  level13,
  level14,
  level15,
  level16,
  level17,
  level18,
  level19,
  level20,
  level21,
  level22,
  level23,
  level24,
  level25,
  level26,
  level27,
  level28,
  level29,
  level30,
  level31,
  level32,
  level33,
  level34,
  level35,
  level36,
  level37,
  level38,
  level39,
  level40,
  level41,
  level42,
  level43,
  level44,
  level45,
  level46,
  level47,
  level48,
  level49,
  level50,
];

export function getLevelById(id: number): LevelDef | undefined {
  return LIGHT_DEVIL_LEVELS.find((l) => l.id === id);
}

export const MAX_LIGHT_DEVIL_LEVEL = LIGHT_DEVIL_LEVELS.length;
