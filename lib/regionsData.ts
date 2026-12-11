export interface SectorData {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  zoom: number;
}

export interface ProvinceData {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  zoom: number;
  sectors: Record<string, SectorData>;
}

/** Sentinel option in UI selects for custom sector entry. */
export const OTHER_SECTOR_SLUG = '__other__';

function sector(
  slug: string,
  name: string,
  lat: number,
  lng: number,
  zoom = 14.5
): SectorData {
  return { slug, name, lat, lng, zoom };
}

function sectorMap(
  entries: Array<[string, string, number, number, number?]>
): Record<string, SectorData> {
  const out: Record<string, SectorData> = {};
  for (const [slug, name, lat, lng, zoom] of entries) {
    out[slug] = sector(slug, name, lat, lng, zoom);
  }
  return out;
}

export const REGIONS: Record<string, ProvinceData> = {
  'distrito-nacional': {
    slug: 'distrito-nacional',
    name: 'Distrito Nacional',
    lat: 18.47,
    lng: -69.92,
    zoom: 12.5,
    sectors: sectorMap([
      ['piantini', 'Piantini', 18.471, -69.932],
      ['naco', 'Naco', 18.475, -69.928],
      ['bella-vista', 'Bella Vista', 18.46, -69.945],
      ['gazcue', 'Gazcue', 18.47, -69.905],
      ['evaristo-morales', 'Evaristo Morales', 18.473, -69.94],
      ['los-prados', 'Los Prados', 18.478, -69.95],
      ['el-millon', 'El Millón', 18.472, -69.952],
      ['mirador-norte', 'Mirador Norte', 18.465, -69.948],
      ['mirador-sur', 'Mirador Sur', 18.452, -69.955],
      ['zona-colonial', 'Zona Colonial', 18.473, -69.885],
      ['la-esperilla', 'La Esperilla', 18.466, -69.918],
      ['paraiso', 'Paraíso', 18.458, -69.935],
      ['serralles', 'Serrallés', 18.462, -69.925],
      ['los-cacicazgos', 'Los Cacicazgos', 18.455, -69.94],
      ['arroyo-hondo', 'Arroyo Hondo', 18.492, -69.955],
      ['cristobal-colon', 'Cristóbal Colón', 18.468, -69.91],
      ['san-geronimo', 'San Gerónimo', 18.48, -69.955],
      ['jardines-del-norte', 'Jardines del Norte', 18.488, -69.948],
      ['villa-juana', 'Villa Juana', 18.488, -69.905],
      ['villa-consuelo', 'Villa Consuelo', 18.492, -69.895],
      ['mejoramiento-social', 'Mejoramiento Social', 18.4898449, -69.8934972],
      ['capotillo', 'Capotillo', 18.5074065, -69.9040852],
      ['simon-bolivar', 'Simón Bolívar', 18.505, -69.9],
      ['cristo-rey', 'Cristo Rey', 18.495, -69.925],
      ['ensanche-luperon', 'Ensanche Luperón', 18.5, -69.915],
      ['la-fe', 'La Fe', 18.478, -69.89],
      ['ciudad-nueva', 'Ciudad Nueva', 18.475, -69.895],
      ['san-carlos', 'San Carlos', 18.482, -69.888],
      ['villa-francisca', 'Villa Francisca', 18.485, -69.882],
      ['miraflores', 'Miraflores', 18.47, -69.915],
      ['gascue', 'Gascue', 18.472, -69.908],
    ]),
  },
  'santo-domingo-este': {
    slug: 'santo-domingo-este',
    name: 'Santo Domingo Este',
    lat: 18.485,
    lng: -69.85,
    zoom: 12.5,
    sectors: sectorMap([
      ['alma-rosa', 'Alma Rosa', 18.4918726, -69.8559554],
      ['ensanche-ozama', 'Ensanche Ozama', 18.4931320, -69.8690342],
      ['los-mina', 'Los Mina', 18.5059029, -69.8650193],
      ['villa-duarte', 'Villa Duarte', 18.4801971, -69.8766964],
      ['el-almirante', 'El Almirante', 18.5264148, -69.8098126],
      ['lucerna', 'Lucerna', 18.5189333, -69.8453234],
      ['los-frailes', 'Los Frailes', 18.47460, -69.79690],
      ['los-frailes-i', 'Los Frailes I', 18.4726799, -69.8178051],
      ['los-frailes-ii', 'Los Frailes II', 18.47100, -69.80510],
      ['hipodromo', 'Hipódromo', 18.4788411, -69.7727388],
      ['cancino', 'Cancino', 18.5112041, -69.8423473],
      ['cancino-adentro', 'Cancino Adentro', 18.5365067, -69.8405702],
      ['mendoza', 'Mendoza', 18.5024519, -69.8470991],
      ['brisas-del-este', 'Brisas del Este', 18.4811150, -69.8220634],
      ['brisa-oriental', 'Brisa Oriental', 18.4900499, -69.7955829],
      ['prado-oriental', 'Prado Oriental', 18.4908734, -69.7836047],
      ['san-isidro', 'San Isidro', 18.5267705, -69.7721205],
      ['invivienda', 'Invivienda', 18.5111153, -69.8206319],
      ['las-americas', 'Las Américas', 18.4824319, -69.8601140],
      ['isabelita', 'Isabelita', 18.4731053, -69.8411485],
      ['villa-carmen', 'Villa Carmen', 18.5045110, -69.8245710],
      ['reparto-metropolitano', 'Reparto Metropolitano', 18.5, -69.845],
      ['los-tres-brazos', 'Los Tres Brazos', 18.52, -69.855],
      ['savica', 'Savica', 18.508, -69.835],
      ['katanga', 'Katanga', 18.5164943, -69.8666040],
      ['ralma', 'Ralma', 18.4956854, -69.8371155],
      ['tropical-metalurgica', 'Tropical Metalúrgica', 18.515, -69.85],
      ['mata-san-juan', 'Mata San Juan', 18.53, -69.82],
      ['el-papelillo', 'El Papelillo', 18.525, -69.8],
      ['los-mameyes', 'Los Mameyes', 18.4728412, -69.8621346],
      ['ciudad-juan-bosch', 'Ciudad Juan Bosch', 18.4973711, -69.7466243],
      ['charles-de-gaulle', 'Charles de Gaulle', 18.5, -69.87],
      ['ensanche-itati', 'Ensanche Itatí', 18.485, -69.865],
      ['los-farallones', 'Los Farallones', 18.4769684, -69.8383984],
      ['hainamosa', 'Hainamosa', 18.518, -69.8225],
      ['el-cachon', 'El Cachón', 18.5223, -69.8465],
      ['residencial-amalia', 'Residencial Amalia', 18.5085, -69.7940],
      ['residencial-kolosal', 'Residencial CD Kolosal', 18.5090, -69.7865],
      ['brisas-del-eden', 'Brisas del Edén', 18.5030, -69.8080],
      ['la-toronja', 'La Toronja', 18.5160, -69.8060],
      ['invidorex', 'Residencial Invi-Dorex', 18.4820202, -69.7829937],
      ['aguas-locas', 'Aguas Locas', 18.4740, -69.7550],
      ['luz-maria', 'Luz María', 18.4680, -69.7650],
      ['nueva-jerusalen', 'Nueva Jerusalén', 18.4830, -69.7620],
      ['el-tamarindo', 'El Tamarindo', 18.5350, -69.8150],
    ]),
  },
  'santo-domingo-oeste': {
    slug: 'santo-domingo-oeste',
    name: 'Santo Domingo Oeste',
    lat: 18.48,
    lng: -69.99,
    zoom: 12.5,
    sectors: sectorMap([
      ['herrera', 'Herrera', 18.475, -69.98],
      ['las-caobas', 'Las Caobas', 18.482, -70.002],
      ['alameda', 'Alameda', 18.49, -70.015],
      ['manoguayabo', 'Manoguayabo', 18.495, -70.03],
      ['hato-nuevo', 'Hato Nuevo', 18.51, -70.02],
      ['engombe', 'Engombe', 18.47, -70.01],
      ['bayona', 'Bayona', 18.46, -70.0],
      ['palave', 'Palavé', 18.505, -70.04],
      ['los-alcarrizos', 'Los Alcarrizos', 18.52, -70.02],
      ['pueblo-nuevo', 'Pueblo Nuevo', 18.5, -69.995],
      ['buenaventura', 'Buenaventura', 18.485, -70.025],
      ['la-cia', 'La CIA', 18.478, -69.995],
      ['zona-industrial', 'Zona Industrial de Herrera', 18.47, -69.99],
      ['jardines-del-sur', 'Jardines del Sur', 18.465, -70.005],
      ['santo-domingo-country-club', 'Santo Domingo Country Club', 18.455, -69.985],
    ]),
  },
  'santo-domingo-norte': {
    slug: 'santo-domingo-norte',
    name: 'Santo Domingo Norte',
    lat: 18.55,
    lng: -69.91,
    zoom: 12.5,
    sectors: sectorMap([
      ['villa-mella', 'Villa Mella', 18.545, -69.905],
      ['sabana-perdida', 'Sabana Perdida', 18.535, -69.865],
      ['guaricanos', 'Guaricanos', 18.56, -69.92],
      ['la-victoria', 'La Victoria', 18.57, -69.88],
      ['los-mameyes-norte', 'Los Mameyes', 18.55, -69.88],
      ['pueblo-nuevo-norte', 'Pueblo Nuevo', 18.555, -69.9],
      ['bonao-viejo', 'Bonao Viejo', 18.565, -69.91],
      ['doble-seis', 'Doble Seis', 18.54, -69.89],
      ['hatillo', 'Hatillo', 18.58, -69.9],
      ['la-zurza', 'La Zurza', 18.52, -69.91],
      ['duquesa', 'Duquesa', 18.575, -69.94],
      ['san-felipe', 'San Felipe', 18.53, -69.9],
    ]),
  },
  santiago: {
    slug: 'santiago',
    name: 'Santiago',
    lat: 19.45,
    lng: -70.69,
    zoom: 12.5,
    sectors: sectorMap([
      [
        'los-jardines-metropolitanos',
        'Los Jardines Metropolitanos',
        19.458,
        -70.685,
      ],
      ['villa-olga', 'Villa Olga', 19.445, -70.678],
      ['gurabo', 'Gurabo', 19.485, -70.67],
      ['cerros-de-gurabo', 'Cerros de Gurabo', 19.465, -70.675],
      ['jardines-del-este', 'Jardines del Este', 19.45, -70.66],
      ['los-jardines', 'Los Jardines', 19.455, -70.68],
      ['centro-de-la-ciudad', 'Centro de la Ciudad', 19.45, -70.695],
      ['la-zurza-santiago', 'La Zurza', 19.46, -70.7],
      ['pekin', 'Pekín', 19.44, -70.7],
      ['cienfuegos', 'Cienfuegos', 19.47, -70.71],
      ['tamboril', 'Tamboril', 19.48, -70.61],
      ['licey', 'Licey al Medio', 19.43, -70.65],
    ]),
  },
};

/** Helper para obtener una provincia por su slug */
export function getProvinceBySlug(slug: string): ProvinceData | undefined {
  return REGIONS[slug.toLowerCase()];
}

/** Helper para obtener un sector por su slug de provincia y de sector */
export function getSectorBySlug(
  provinceSlug: string,
  sectorSlug: string
): SectorData | undefined {
  const province = getProvinceBySlug(provinceSlug);
  if (!province) return undefined;
  return province.sectors[sectorSlug.toLowerCase()];
}

/** Obtiene una lista plana de todos los sectores con sus provincias */
export interface FlatSector extends SectorData {
  provinceSlug: string;
  provinceName: string;
}

export function getFlatSectors(): FlatSector[] {
  const flat: FlatSector[] = [];
  Object.values(REGIONS).forEach((province) => {
    Object.values(province.sectors).forEach((sectorItem) => {
      flat.push({
        ...sectorItem,
        provinceSlug: province.slug,
        provinceName: province.name,
      });
    });
  });
  return flat;
}

/** Slugify a custom sector name for DB upsert */
export function slugifySectorName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}
