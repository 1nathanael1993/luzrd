import { normalizeKey } from './normalize';
import { MVP_PROVINCE_SLUG, type GeoAlias, type NormalizedArea } from './types';

/** Alias locales del parser (SDE primero). El servidor también tiene geo_area_aliases. */
export const SDE_GEO_ALIASES: GeoAlias[] = [
  { alias: 'los mameyes', displayName: 'Los Mameyes', sectorSlug: 'los-mameyes', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'mameyes', displayName: 'Los Mameyes', sectorSlug: 'los-mameyes', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'villa duarte', displayName: 'Villa Duarte', sectorSlug: 'villa-duarte', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'alma rosa', displayName: 'Alma Rosa', sectorSlug: 'alma-rosa', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'alma rosa i', displayName: 'Alma Rosa', sectorSlug: 'alma-rosa', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'alma rosa 1', displayName: 'Alma Rosa', sectorSlug: 'alma-rosa', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'alma rosa ii', displayName: 'Alma Rosa', sectorSlug: 'alma-rosa', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'alma rosa 2', displayName: 'Alma Rosa', sectorSlug: 'alma-rosa', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los mina', displayName: 'Los Mina', sectorSlug: 'los-mina', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los minas', displayName: 'Los Mina', sectorSlug: 'los-mina', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'cancino', displayName: 'Cancino', sectorSlug: 'cancino', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'cancino adentro', displayName: 'Cancino Adentro', sectorSlug: 'cancino-adentro', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'ensanche ozama', displayName: 'Ensanche Ozama', sectorSlug: 'ensanche-ozama', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'ozama', displayName: 'Ensanche Ozama', sectorSlug: 'ensanche-ozama', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'el almirante', displayName: 'El Almirante', sectorSlug: 'el-almirante', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'almirante', displayName: 'El Almirante', sectorSlug: 'el-almirante', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'lucerna', displayName: 'Lucerna', sectorSlug: 'lucerna', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los frailes', displayName: 'Los Frailes', sectorSlug: 'los-frailes', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los frailes i', displayName: 'Los Frailes I', sectorSlug: 'los-frailes-i', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los frailes 1', displayName: 'Los Frailes I', sectorSlug: 'los-frailes-i', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los frailes ii', displayName: 'Los Frailes II', sectorSlug: 'los-frailes-ii', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los frailes 2', displayName: 'Los Frailes II', sectorSlug: 'los-frailes-ii', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'hipodromo', displayName: 'Hipódromo', sectorSlug: 'hipodromo', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'mendoza', displayName: 'Mendoza', sectorSlug: 'mendoza', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'brisas del este', displayName: 'Brisas del Este', sectorSlug: 'brisas-del-este', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'san isidro', displayName: 'San Isidro', sectorSlug: 'san-isidro', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'san isidro este', displayName: 'San Isidro', sectorSlug: 'san-isidro', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'base aerea san isidro', displayName: 'San Isidro', sectorSlug: 'san-isidro', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'invivienda', displayName: 'Invivienda', sectorSlug: 'invivienda', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'invienda', displayName: 'Invivienda', sectorSlug: 'invivienda', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'invicea', displayName: 'Invicea', sectorSlug: 'invicea', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'las americas', displayName: 'Las Américas', sectorSlug: 'las-americas', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'isabelita', displayName: 'Isabelita', sectorSlug: 'isabelita', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'villa carmen', displayName: 'Villa Carmen', sectorSlug: 'villa-carmen', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'reparto metropolitano', displayName: 'Reparto Metropolitano', sectorSlug: 'reparto-metropolitano', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los tres brazos', displayName: 'Los Tres Brazos', sectorSlug: 'los-tres-brazos', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'savica', displayName: 'Savica', sectorSlug: 'savica', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'katanga', displayName: 'Katanga', sectorSlug: 'katanga', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'ralma', displayName: 'Ralma', sectorSlug: 'ralma', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'tropical metalurgica', displayName: 'Tropical Metalúrgica', sectorSlug: 'tropical-metalurgica', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'mata san juan', displayName: 'Mata San Juan', sectorSlug: 'mata-san-juan', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'el papelillo', displayName: 'El Papelillo', sectorSlug: 'el-papelillo', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'ciudad juan bosch', displayName: 'Ciudad Juan Bosch', sectorSlug: 'ciudad-juan-bosch', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'juan bosch', displayName: 'Ciudad Juan Bosch', sectorSlug: 'ciudad-juan-bosch', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'charles de gaulle', displayName: 'Charles de Gaulle', sectorSlug: 'charles-de-gaulle', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'ensanche itati', displayName: 'Ensanche Itatí', sectorSlug: 'ensanche-itati', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los farallones', displayName: 'Los Farallones', sectorSlug: 'los-farallones', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'hainamosa', displayName: 'Hainamosa', sectorSlug: 'hainamosa', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'el cachon', displayName: 'El Cachón', sectorSlug: 'el-cachon', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'la caleta', displayName: 'La Caleta', sectorSlug: 'la-caleta', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'caleta', displayName: 'La Caleta', sectorSlug: 'la-caleta', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'la urena', displayName: 'La Ureña', sectorSlug: 'la-urena', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'urena', displayName: 'La Ureña', sectorSlug: 'la-urena', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'los molinos', displayName: 'Los Molinos', sectorSlug: 'los-molinos', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'villa esfuerzo', displayName: 'Villa Esfuerzo', sectorSlug: 'villa-esfuerzo', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'prados de las canas', displayName: 'Prados de las Cañas', sectorSlug: 'prados-de-las-canas', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'brisa oriental', displayName: 'Brisa Oriental', sectorSlug: 'brisa-oriental', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'prado oriental', displayName: 'Prado Oriental', sectorSlug: 'prado-oriental', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'invidorex', displayName: 'Residencial Invi-Dorex', sectorSlug: 'invidorex', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'invi dorex', displayName: 'Residencial Invi-Dorex', sectorSlug: 'invidorex', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'invi-dorex', displayName: 'Residencial Invi-Dorex', sectorSlug: 'invidorex', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'residencial invi-dorex', displayName: 'Residencial Invi-Dorex', sectorSlug: 'invidorex', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'residencial invi dorex', displayName: 'Residencial Invi-Dorex', sectorSlug: 'invidorex', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'farallon norte', displayName: 'Residencial Invi-Dorex', sectorSlug: 'invidorex', provinceSlug: MVP_PROVINCE_SLUG },
  { alias: 'capotillo', displayName: 'Capotillo', sectorSlug: 'capotillo', provinceSlug: 'distrito-nacional' },
  { alias: 'mejoramiento social', displayName: 'Mejoramiento Social', sectorSlug: 'mejoramiento-social', provinceSlug: 'distrito-nacional' },
  { alias: 'ciudad colonial', displayName: 'Zona Colonial', sectorSlug: 'zona-colonial', provinceSlug: 'distrito-nacional' },
  { alias: 'zona colonial', displayName: 'Zona Colonial', sectorSlug: 'zona-colonial', provinceSlug: 'distrito-nacional' },
  { alias: 'ciudad nueva', displayName: 'Ciudad Nueva', sectorSlug: 'ciudad-nueva', provinceSlug: 'distrito-nacional' },
  { alias: 'gascue', displayName: 'Gascue', sectorSlug: 'gascue', provinceSlug: 'distrito-nacional' },
  { alias: 'gazcue', displayName: 'Gascue', sectorSlug: 'gascue', provinceSlug: 'distrito-nacional' },
  { alias: 'miraflores', displayName: 'Miraflores', sectorSlug: 'miraflores', provinceSlug: 'distrito-nacional' },
  { alias: 'villa juana', displayName: 'Villa Juana', sectorSlug: 'villa-juana', provinceSlug: 'distrito-nacional' },
  { alias: 'villa consuelo', displayName: 'Villa Consuelo', sectorSlug: 'villa-consuelo', provinceSlug: 'distrito-nacional' },
  { alias: 'villa francisca', displayName: 'Villa Francisca', sectorSlug: 'villa-francisca', provinceSlug: 'distrito-nacional' },
  { alias: 'ensanche luperon', displayName: 'Ensanche Luperón', sectorSlug: 'ensanche-luperon', provinceSlug: 'distrito-nacional' },
  { alias: 'simon bolivar', displayName: 'Simón Bolívar', sectorSlug: 'simon-bolivar', provinceSlug: 'distrito-nacional' },
  { alias: 'ensanche simon bolivar', displayName: 'Simón Bolívar', sectorSlug: 'simon-bolivar', provinceSlug: 'distrito-nacional' },
];

const ALIAS_INDEX = new Map<string, GeoAlias>();
for (const alias of SDE_GEO_ALIASES) {
  ALIAS_INDEX.set(normalizeKey(alias.alias), alias);
}

const GRAN_SANTO_DOMINGO = new Set([
  'distrito-nacional',
  'santo-domingo-este',
  'santo-domingo-norte',
  'santo-domingo-oeste',
]);

/** Mismo criterio que public.province_slugs_compatible en la base. */
export function provinceSlugsCompatible(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b || a === b) return true;
  return GRAN_SANTO_DOMINGO.has(a) && GRAN_SANTO_DOMINGO.has(b);
}

export function resolveAreaName(
  rawName: string,
  preferredProvince = MVP_PROVINCE_SLUG,
): NormalizedArea {
  const isPartial = /\(\s*parcial\s*\)|parcial\b/i.test(rawName);
  const cleaned = rawName.replace(/\(\s*parcial\s*\)/gi, '').replace(/\s+/g, ' ').trim();
  const key = normalizeKey(cleaned);

  const exact = ALIAS_INDEX.get(key);
  if (exact && provinceSlugsCompatible(exact.provinceSlug, preferredProvince)) {
    return {
      rawName: rawName.trim(),
      normalizedName: exact.displayName,
      isPartial,
      mappingStatus: 'mapped',
      sectorSlug: exact.sectorSlug,
      provinceSlug: exact.provinceSlug,
    };
  }

  let best: GeoAlias | null = null;
  for (const alias of SDE_GEO_ALIASES) {
    const aliasKey = normalizeKey(alias.alias);
    if (
      alias.provinceSlug === preferredProvince &&
      (key === aliasKey || key.endsWith(` ${aliasKey}`) || aliasKey.endsWith(` ${key}`))
    ) {
      if (!best || aliasKey.length > normalizeKey(best.alias).length) best = alias;
    }
  }

  if (best) {
    return {
      rawName: rawName.trim(),
      normalizedName: best.displayName,
      isPartial,
      mappingStatus: 'mapped',
      sectorSlug: best.sectorSlug,
      provinceSlug: best.provinceSlug,
    };
  }

  return {
    rawName: rawName.trim(),
    normalizedName: cleaned,
    isPartial,
    mappingStatus: key ? 'unknown' : 'review',
  };
}
