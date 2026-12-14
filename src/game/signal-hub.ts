import type { ArenaLayout, Platform, Rail, Ramp } from './arena-layout';
import type { Point } from './campaign';
import { parkedVehicles } from './street-vehicles';
import { localParks, placeColliders } from './city-places';

export type ClimbRoute = { foot: Point; top: Point; exit: Point; label: string };
export type StreetPlace = {
  id: string;
  name: string;
  type: string;
  at: Point;
  color: string;
  category: string;
};

const climbs: ClimbRoute[] = [
  {
    foot: [-16.04, 0, 55.3],
    top: [-16.04, 5.52, 55.3],
    exit: [-16.04, 5.5, 57.15],
    label: 'Escada da oficina',
  },
  {
    foot: [-4.38, 0, 57.25],
    top: [-4.38, 6.13, 57.25],
    exit: [-4.38, 6.1, 59.2],
    label: 'Escada da Vira-Lata',
  },
];

const shops: StreetPlace[] = [
  {
    id: 'linha-solta',
    name: 'Linha Solta',
    type: 'ROUPA DE RUA',
    at: [-15, 2.02, 55.96],
    category: 'wear',
    color: '#c8fb54',
  },
  {
    id: 'passo-duplo',
    name: 'Passo Duplo',
    type: 'TÊNIS',
    at: [-10.7, 2.02, 55.96],
    category: 'shoes',
    color: '#ffb949',
  },
  {
    id: 'corte-fino',
    name: 'Corte Fino',
    type: 'BARBEARIA',
    at: [-6.8, 2.02, 55.96],
    category: 'head',
    color: '#fa8aae',
  },
  {
    id: 'vira-lata',
    name: 'Vira-Lata',
    type: 'ACESSÓRIOS',
    at: [-3.1, 2.0, 57.96],
    category: 'accessories',
    color: '#9ad1fa',
  },
  {
    id: 'ponto-zero',
    name: 'Ponto Zero',
    type: 'EQUIPAMENTO',
    at: [0.1, 2.0, 57.96],
    category: 'gear',
    color: '#ffb949',
  },
  {
    id: 'mordida',
    name: 'Mordida Quente',
    type: 'LANCHONETE',
    at: [3.65, 2.0, 57.96],
    category: 'food',
    color: '#ff8678',
  },
  {
    id: 'ponto-24',
    name: 'Ponto 24',
    type: 'CONVENIÊNCIA',
    at: [-18.55, 2.0, 49.96],
    category: 'supplies',
    color: '#b8e3ef',
  },
];

const blocks: Platform[] = [];
function block(
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  zone: number,
  base?: number,
  parkour = true,
) {
  blocks.push({ x, z, w, d, h, zone, base, parkour, surface: parkour ? 'metal' : 'concreto' });
}

block(-11, 60.1, 11.5, 8.2, 5.5, 3, undefined, false);
block(0.25, 62.5, 10.8, 9, 6.1, 5, undefined, false);
block(-18.2, 54, 4, 8, 4.3, 2, undefined, false);
// Balconies and canopy decks give an alternative to each painted ladder.
block(-11.25, 54.8, 6.6, 2.4, 3.16, 2, 2.82);
block(-15.25, 52.8, 2.3, 2.1, 1.72, 4);
block(-18.35, 51.6, 2.2, 1.8, 0.72, 4);
block(0.7, 56.7, 7.1, 2.6, 3.32, 2, 2.96);
block(5.4, 54.8, 2.4, 2.7, 2.06, 4);
block(7.7, 51.5, 2.5, 2.8, 1.12, 4);
block(-5.4, 61.25, 4.7, 2.7, 5.5, 2, 5.09);
block(-17, 58.6, 3.8, 2.2, 4.3, 1, 3.88);
// At street level this is a covered shortcut; a ramp and side staircase reach the plaza above it.
block(-5.8, 49.4, 12.4, 5.8, 3.05, 3, 2.65);
for (const x of [-11.35, -0.25]) for (const z of [47.02, 51.82]) block(x, z, 0.72, 0.72, 2.66, 1);
for (let i = 0; i < 6; i++) block(-13.88 - i * 0.79, 49.55, 0.82, 1.65, (6 - i) * 0.43, 4);
block(-7.4, 53.3, 2.4, 2.3, 3.52, 4, 3.11);
block(-7.4, 55.93, 2.8, 1.8, 4.52, 1, 4.22);
block(-1.9, 50.3, 2.2, 2.7, 3.78, 4, 3.05);
block(14.5, 49.5, 9, 0.78, 6.3, 4);
block(14.1, 53.7, 3.2, 2.4, 3.18, 2, 2.82);
block(15.5, 56.45, 3.8, 2.7, 4.2, 1, 3.88);
block(16.5, 61.9, 3.6, 5.0, 6.25, 2, 5.89);
block(13.1, 59.6, 3.3, 2.2, 6.8, 3, 6.48);
// Small containers at the start of the wall route.
block(11.5, 46.15, 2.6, 1.8, 1.02, 2);
block(16.4, 46.25, 3.1, 1.7, 1.18, 5);
block(19.15, 46.56, 2.5, 1.95, 3.96, 3, 3.62);
block(26, 39.1, 3.1, 2.7, 2.31, 4, 1.89);

const ramps: Ramp[] = [{ x: 5, z: 48.8, w: 9.2, d: 2.7, low: 0, high: 3.05, axis: 'x' }];

const rails: Rail[] = [
  { start: [-20, 4.55, 56.8], end: [-13.4, 5.68, 58.6] },
  { start: [-1.8, 6.24, 60.2], end: [13.1, 6.98, 59.6] },
  { start: [15.8, 4.35, 56.6], end: [19.1, 0.47, 67.8] },
  { start: [-5.2, 5.8, 62.4], end: [-21.1, 0.45, 69] },
  { start: [19.15, 4.13, 46.56], end: [26, 2.47, 39.1] },
];
for (const {x,z} of localParks) rails.push({ start:[x-4.8,.63,z+1.37], end:[x-1.85,1.71,z+1.37] });

export const signalHub = {
  spawn: [0, 0, 40] as Point,
  area: [-26, 21, 39, 74] as const,
  road: [
    [-24, 41.9],
    [22, 41.9],
    [22, 73],
    [-24, 73],
  ] as const,
  crossings: [
    [9, 41.9],
    [-24, 56],
    [22, 65],
    [-8, 73],
  ] as const,
  tour: {
    eye: [
      [8, 8.4, 48],
      [25, 12, 54],
      [22, 17, 75],
      [-22, 14, 75],
      [-26, 11, 52],
      [-10, 10.8, 40],
    ] as Point[],
    look: [
      [-12, 3.5, 55],
      [-7, 4.5, 54],
      [4, 6, 60],
      [-8, 4, 61],
      [-10, 4, 52],
      [8, 3, 50],
    ] as Point[],
  },
  shops,
  climbs,
  routes: [
    [
      [-21, 46],
      [-9, 45.55],
      [7, 45.55],
      [19, 46],
      [19, 68.7],
      [16, 70.2],
      [-6, 70.2],
      [-21, 69.8],
    ],
    [
      [-21, 62.7],
      [-21, 58.4],
      [-16, 56.2],
      [-16, 53.3],
      [-13.2, 53.3],
      [-9, 53.3],
      [-3.5, 54.3],
      [4.5, 53.2],
    ],
    [
      [-21, 47.4],
      [-21, 66],
      [-19, 69.5],
      [-8, 70.2],
      [3, 70.2],
      [19, 70.2],
      [19, 53],
      [19, 46.2],
    ],
    [
      [8.9, 38.2],
      [8.9, 38.85],
      [8.9, 45.6],
      [4, 46.2],
      [1.9, 45.5],
      [-2, 45.5],
    ],
  ] as const,
  spots: [
    {
      id: 'pantera',
      at: [-12.7, 3.9, 56.02],
      width: 4.2,
      height: 2.35,
      seed: 41,
      text: 'PAN TERA',
      color: '#c8fb54',
    },
    {
      id: 'onda',
      at: [0.38, 4.6, 57.97],
      width: 5.0,
      height: 2.25,
      seed: 13,
      text: 'SINAL VIVO',
      color: '#ff87c9',
    },
    {
      id: 'dois',
      at: [14.4, 3.65, 49.08],
      width: 6.6,
      height: 3.3,
      seed: 77,
      text: '2º ANDAR',
      color: '#ffc74d',
    },
    {
      id: 'beco',
      at: [-18.2, 2.22, 49.96],
      width: 3.8,
      height: 1.75,
      seed: 92,
      text: 'NOVA RUA',
      color: '#8ae5ff',
    },
    {
      id: 'sul',
      at: [-10.8, 3.25, 64.23],
      width: 5.75,
      height: 3.1,
      seed: 32,
      text: 'CHEGA MAIS',
      color: '#ff937d',
      reverse: true,
    },
  ],
} as const;

export function addSignalHub(layout: ArenaLayout) {
  const parked = parkedVehicles.map(({ x, z, yaw, spec }): Platform => {
    const [width, height, length] = spec.size;
    const sideways = Math.abs(Math.sin(yaw)) > 0.5;
    return {
      x,
      z,
      w: sideways ? length : width,
      d: sideways ? width : length,
      h: height,
      zone: 2,
      hidden: true,
      surface: 'metal',
    };
  });
  return {
    ...layout,
    platforms: [...layout.platforms, ...blocks, ...parked, ...placeColliders()],
    ramps: [...(layout.ramps ?? []), ...ramps],
    rails: [...(layout.rails ?? []), ...rails],
    climbs,
    urban: true,
  };
}
