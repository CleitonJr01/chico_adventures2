import { districtIndex, districts } from './neighborhoods';
import { facadeRoutes, type Landing } from './facade-routes';
import type { ArenaLayout, Platform, Rail } from './arena-layout';
import type { Point } from './campaign';
import type { ClimbRoute } from './signal-hub';
import { cityLobsters, localShops, plannedShopBlocks } from './city-places';
import type { ParkourItem } from './parkour-items';

export type CityStreet = {
  axis: 'x' | 'z';
  at: number;
  min: number;
  max: number;
  width: number;
  sidewalk: number;
  sidewalkY: number;
  name: string;
};

export type CityBlock = {
  x: number; z: number; w: number; d: number;
  ix: number; iz: number;
  kind: 'plaza' | 'garden' | 'urban';
  name?: string; district: number;
};

type Front = 'north' | 'south' | 'east' | 'west';
type BuildingStyle = 'rowhouse' | 'shop' | 'civic' | 'office' | 'warehouse' | 'apartment';

export type PlannedBuilding = {
  x: number; z: number; w: number; d: number; h: number;
  front: Front; style: BuildingStyle; color: number;
  name?: string; roofAccess?: boolean;
};

type Shop = Omit<(typeof localShops)[number], 'x' | 'z' | 'color' | 'accent'> & {
  x: number; z: number; color: number; accent: number;
};

export type CityPlan = {
  axesX: readonly number[];
  axesZ: readonly number[];
  bounds: typeof cityBounds;
  streets: CityStreet[];
  blocks: CityBlock[];
  buildings: PlannedBuilding[];
  landings: Landing[];
  shops: Shop[];
  lobsters: { id: string; name: string; at: Point; reward: number }[];
  parkourItems: ParkourItem[];
  tour: { eye: Point[]; look: Point[] };
};

const axesX = [-176, -132, -88, -48, 0, 48, 93, 138, 182];
const axesZ = [-140, -96, -52, -9, 36, 82, 127];
export const cityBounds = { minX: -192, maxX: 198, minZ: -156, maxZ: 143 } as const;
export const citySpawn = [-14, 0.12, 41.2] as const;
export const cityGuide = [-17.7, 0.12, 41.45] as const;

export function cityWalkways(plan: CityPlan, block: CityBlock) {
  const {x,z,w,d,ix,iz} = block;
  const streetsZ = plan.streets.filter(({axis}) => axis === 'z');
  const streetsX = plan.streets.filter(({axis}) => axis === 'x');
  const north = streetsX[iz].sidewalk, south = streetsX[iz+1].sidewalk;
  const west = streetsZ[ix].sidewalk, east = streetsZ[ix+1].sidewalk;
  const middle = d - north - south, centerZ = z + (north - south) / 2;
  return [
    {x, z:z-d/2+north/2, w, d:north}, {x, z:z+d/2-south/2, w, d:south},
    {x:x-w/2+west/2, z:centerZ, w:west, d:middle}, {x:x+w/2-east/2, z:centerZ, w:east, d:middle},
  ];
}

const westStreetNames = ['Contorno Oeste','Rua da Serraria','Rua das Palmeiras','Rua dos Jatobás',
  'Avenida do Cacau','Rua do Mercado','Rua das Mangueiras','Rua do Mirante','Contorno Leste'];
const eastStreetNames = ['Contorno Norte','Rua da Estação','Rua dos Trilhos','Avenida Itabuna',
  'Rua da Rádio','Rua do Comércio','Contorno Sul'];

export const cityDistrictNames = districts.map(([name]) => name);

const civicSpaces = new Map<string, readonly ['plaza' | 'garden', string]>([
  ['1/0', ['garden', 'Parque da Estação']], ['4/0', ['garden', 'Jardim do Norte']],
  ['3/2', ['plaza', 'Largo da Matriz']], ['4/3', ['plaza', 'Praça do Cacau']],
  ['2/4', ['garden', 'Jardim dos Jatobás']], ['6/4', ['garden', 'Parque das Mangueiras']],
  ['4/5', ['plaza', 'Praça da Rádio']], ['1/5', ['garden', 'Jardins do Sul']],
] as const);

const roofs = new Map([
  ['1/1', 'Estação'], ['1/2', 'Passarelas da Serraria'], ['3/3', 'Mirante da Baixa'],
  ['3/4', 'Rua da Rádio'], ['4/4', 'Mercado do Cacau'], ['5/3', 'Galeria Itabuna'],
  ['5/4', 'Alameda'], ['6/1', 'Armazéns da Estação'], ['6/2', 'Mirante do Norte'],
  ['5/5', 'Jardins'], ['2/3', 'Oficinas'],
]);

const creams = [0xffad67, 0xffdb83, 0xe98079, 0x77cfbd, 0x91bbee];
const clays = [0xd29777, 0xc4826d, 0xe3b381, 0xd49b77, 0xc99776];
const pastels = [0xabdb87, 0x57bdb7, 0xf5b056, 0xb9c9bd, 0xbdc9d2];
const cool = [0xb7c4c8, 0x9ab4b1, 0xabbec9, 0xd4cbb9, 0xa4b3c2];

function avenue(axis: 'x' | 'z', at: number) {
  return axis === 'x' ? at === -9 : at === 0;
}

function makeStreet(axis: 'x' | 'z', at: number, name: string): CityStreet {
  const perpendicular = axis === 'x' ? axesX : axesZ;
  const central = avenue(axis, at);
  return { axis, at, name, width: central ? 11 : 8, sidewalk: central ? 3.1 : 2.5, sidewalkY: .12,
    min: perpendicular[0] - 4, max: perpendicular[perpendicular.length - 1] + 4 };
}

export function createPlannedCity(): ArenaLayout {
  const vertical = axesX.map((x, i) => makeStreet('z', x, westStreetNames[i]));
  const horizontal = axesZ.map((z, i) => makeStreet('x', z, eastStreetNames[i]));
  const streets = [...vertical, ...horizontal];
  const blocks: CityBlock[] = [];
  const buildings: PlannedBuilding[] = [];
  const platforms: Platform[] = [];
  const climbs: ClimbRoute[] = [];
  const rails: Rail[] = [];
  const roofBlocks = new Map<string, { north: PlannedBuilding[]; south: PlannedBuilding[] }>();
  const shops: Shop[] = localShops.map((shop, i) => ({ ...shop, x: 12.05, z: 54.5 + i * 11.6,
    color: i ? 0x9ab9a8 : 0xe3ba85, accent: i ? 0x497f76 : 0xaf5849 }));

  for (let iz = 0; iz < axesZ.length - 1; iz++) {
    for (let ix = 0; ix < axesX.length - 1; ix++) {
      const [west, east] = [vertical[ix], vertical[ix + 1]];
      const [north, south] = [horizontal[iz], horizontal[iz + 1]];
      const left = west.at + west.width / 2, right = east.at - east.width / 2;
      const top = north.at + north.width / 2, bottom = south.at - south.width / 2;
      const key = ix + '/' + iz;
      const space = civicSpaces.get(key);
      const district = districtIndex(ix,iz);
      blocks.push({ x: (left + right) / 2, z: (top + bottom) / 2, w: right - left, d: bottom - top,
        ix, iz, district, kind: space?.[0] ?? 'urban', name: space?.[1] });
      if (space) continue;
      const roof = roofs.get(key);
      const prologueLot = key === '3/4';
      const shopsLot = key === '4/4';
      const logistics = iz < 2 && (ix < 3 || ix >= 6);
      const central = iz >= 2 && iz <= 4 && ix >= 2 && ix <= 5;
      const rowStart = left + west.sidewalk + (shopsLot ? 8 : 1.0);
      const rowEnd = right - east.sidewalk - 1.0;
      const fronts: { north: PlannedBuilding[]; south: PlannedBuilding[] } = { north: [], south: [] };
      for (const front of ['north', 'south'] as const) {
        const fromNorth = front === 'north';
        const seed = ix * 11 + iz * 7 + (fromNorth ? 2 : 5);
        let start = rowStart;
        if (prologueLot && fromNorth) start = Math.max(start, -23.5);
        const gap = roof ? 3.0 : logistics ? 2.8 : 1.65;
        const count = prologueLot && fromNorth || logistics || rowEnd - start < 25 ? 2 : 3;
        const w = (rowEnd - start - (count - 1) * gap) / count;
        for (let lot = 0; lot < count; lot++) {
          const x = start + w / 2 + lot * (w + gap);
          const d = (central ? 9.25 : logistics ? 10.3 : 8.4) + (seed + lot) % 3 * .45;
          const z = fromNorth ? top + north.sidewalk + .8 + d / 2 : bottom - south.sidewalk - .8 - d / 2;
          const tower = !logistics && !prologueLot && !shopsLot && lot === 2 && (central || seed%4===0);
          const library = key === '3/3' && fromNorth && lot === 1;
          const culturalCenter = key === '4/2' && fromNorth && lot === 0;
          const style: BuildingStyle = library || culturalCenter ? 'civic' : logistics ? 'warehouse' : tower ? 'office' : central
            ? (lot === 0 || fromNorth ? 'shop' : 'apartment')
            : (lot === 1 && iz % 2 === 0 ? 'apartment' : 'rowhouse');
          const palette = logistics ? cool : central ? creams : district % 2 === 1 ? clays : pastels;
          const color = library ? 0xb57963 : culturalCenter ? 0x9dbbb1 : (seed+lot)%3===0 ? districts[district][2] : palette[(seed + lot * 2) % palette.length];
          const h = district===9 && lot===1 ? 31+iz : tower ? 21 + ((ix*11+iz*7)%5)*3.1 : roof ? 7.4 + (iz % 3) * 1.05 + lot * .45 :
            style === 'apartment' ? 10.7 + (seed % 3) * 2.6 :
            style === 'warehouse' ? 6.5 + (seed % 3) * .65 : style === 'shop' ? 7.0 + (seed % 3) * 1.25 :
            5.75 + (seed + lot) % 3 * .53;
          const building: PlannedBuilding = { x, z, w, d, h, front: culturalCenter ? 'west' : front, style, color, roofAccess: true };
          if (library || culturalCenter) building.name = library ? 'BIBLIOTECA DA MATRIZ' : 'CASA DE CULTURA';
          if (style === 'shop' && seed % 3 === 0 && lot === 0) building.name = iz === 2 ? 'CASA DO CACAU' : iz === 3 ? 'GALERIA ITABUNA' : 'COMÉRCIO DA BAIXA';
          fronts[front].push(building);
          buildings.push(building);
        }
      }
      if (roof) {
        roofBlocks.set(key, fronts);
        for (const row of [fronts.north, fronts.south]) {
          const b = row[0];
          const direction = b.front === 'north' ? -1 : 1;
          const edge = b.z + direction * b.d / 2;
          const x = b.x - b.w / 2 + 1.45;
          climbs.push({ foot: [x, 0, edge + direction * .43],
            top: [x, b.h + .04, edge + direction * .43],
            exit: [x, b.h, edge - direction * 1.35], label: 'Escada · ' + roof });
        }
      }
    }
  }

  for (const [first, next] of [['1/1', '1/2'], ['3/3', '3/4'], ['5/3', '5/4'], ['5/4', '5/5'], ['6/1', '6/2']]) {
    const start = roofBlocks.get(first)!.south[1];
    const end = roofBlocks.get(next)!.north[1];
    rails.push({ start: [start.x, start.h + .64, start.z + start.d / 2 - .88],
      end: [end.x, end.h + .64, end.z - end.d / 2 + .88], sag: .73 });
  }

  // The rear courtyards of these blocks are crossed with a second, shorter line.
  for (const key of ['2/3', '4/4', '5/3']) {
    const { north, south } = roofBlocks.get(key)!;
    const a = north.at(-1)!, b = south.at(-1)!;
    rails.push({ start: [a.x - .9, a.h + .65, a.z + a.d / 2 - .74],
      end: [b.x - .9, b.h + .65, b.z - b.d / 2 + .74], sag: .60 });
  }

  const plaza = blocks.find(({name}) => name === 'Praça do Cacau')!;
  const radio = blocks.find(({name}) => name === 'Praça da Rádio')!;
  const names = ['Telhados da Baixa','Monumento do Cacau','Da Rádio ao Mirante','Acima da Estação',
    'Cobertura do Mercado','Mirante do Norte','Último armazém','Praça da Rádio'];
  const roofPoint = (key: string): Point => {
    const b = roofBlocks.get(key)!.south.at(-1)!;
    return [b.x, b.h, b.z];
  };
  const rewards: Point[] = [roofPoint('3/3'), [plaza.x, .64, plaza.z + 1.44], roofPoint('3/4'),
    roofPoint('1/1'), roofPoint('4/4'), roofPoint('6/2'), roofPoint('6/1'), [radio.x - 4.8, 0, radio.z - 3.7]];
  const lobsters = cityLobsters.map(({id, reward}, i) => ({ id, reward, name: names[i], at: rewards[i] }));

  for (const { x, z, w, d, h, roofAccess } of buildings)
    platforms.push({ x, z, w, d, h, zone: 0, hidden: true, parkour: roofAccess, surface: 'concreto' });
  for (const shop of shops)
    for (const wall of plannedShopBlocks)
      platforms.push({ ...wall, x: shop.x + wall.x, z: shop.z + wall.z, hidden: true, surface: 'concreto' });
  for (const block of blocks.filter(({kind}) => kind !== 'urban')) {
    const { x, z } = block;
    if (block.kind === 'plaza') {
      platforms.push({ x, z, w: 3.55, d: 3.55, h: .64, zone: 0, hidden: true, surface: 'concreto' });
      platforms.push({ x, z, w: 1.18, d: 1.18, h: block.name === 'Praça da Rádio' ? 9.3 : block.name === 'Praça do Cacau' ? 3.1 : 1.18,
        base: .64, zone: 0, hidden: true, surface: 'concreto' });
    }
  }

  // The waterfront has a walkable quay and two raised crossings.
  for (const x of [-24,24]) platforms.push({x,z:137,w:4,d:11,h:.42,zone:0,hidden:true,surface:'metal'});
  const tour: CityPlan['tour'] = {
    eye: [[1, 13, 5], [4, 12, 23], [27, 17, 30], [39, 18, 53],
      [9, 10.4, 75], [-19, 13, 78], [-43, 18, 51], [-42, 18, 19]],
    look: [[4, 4.5, 29], [21, 4, 45], [25, 3, 53], [11, 4, 51],
      [-3, 4.8, 38], [-17, 4.7, 49], [-15, 4, 36], [-9, 4.8, 12]],
  };

  const parkourItems: ParkourItem[] = [
    { kind: 'dash', at: roofPoint('3/3'), title: 'Célula de dash · Mirante' },
    { kind: 'egg', at: [-40.4, 0, 56.3], title: 'Rádio de bolso',
      text: 'Só pega duas estações. A terceira é o vizinho reclamando da antena torta.' },
    { kind: 'boost', at: roofPoint('5/3'), title: 'Impulso da Galeria', launch: [-15, 8, 0] },
  ];
  const canopy = roofBlocks.get('3/3')!.south.at(-1)!;
  parkourItems[0].at = [canopy.x - 1.65, canopy.h, canopy.z + 1.25];
  const landings = facadeRoutes(buildings, climbs, platforms);
  const cityPlan = { landings, axesX, axesZ, streets, blocks, buildings, shops, lobsters, parkourItems, bounds: cityBounds, tour };
  for (const block of blocks)
    for (const walk of cityWalkways(cityPlan, block))
      platforms.push({ ...walk, h: .12, zone: 0, hidden: true, parkour: false, surface: 'concreto' });

  return { urban: true, cityPlan,
    radius: 248, playerSpawn: citySpawn, enemySpawns: [], platforms, jumpPads: [], climbs, rails };
}
