import type { ClimbRoute } from './signal-hub';

export interface Platform {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  zone: number;
  base?: number;
  hidden?: boolean;
  parkour?: boolean;
  building?: 'home' | 'market' | 'pier';
  facing?: import('./city-frontage').Facing;
  surface?: 'concreto' | 'metal';
}

export interface JumpPad {
  x: number;
  z: number;
  power: number;
}

export interface Ramp {
  x: number;
  z: number;
  w: number;
  d: number;
  low: number;
  high: number;
  axis: 'x' | 'z';
  reverse?: boolean;
}
export interface Rail {
  start: readonly [number, number, number];
  end: readonly [number, number, number];
  sag?: number;
}
export interface ArenaLayout {
  urban?: boolean;
  cityPlan?: import('./planned-city').CityPlan;
  districts?: readonly import('./city-districts').CityDistrict[];
  avenues?: readonly import('./city-connections').Avenue[];
  frontageWalks?: readonly {from:readonly [number,number];to:readonly [number,number];width:number}[];
  climbs?: readonly ClimbRoute[];
  radius: number;
  playerSpawn: readonly [x: number, y: number, z: number];
  enemySpawns: readonly (readonly [x: number, z: number])[];
  platforms: readonly Platform[];
  jumpPads: readonly JumpPad[];
  ramps?: readonly Ramp[];
  rails?: readonly Rail[];
  streets?: readonly import('./city-layout').StreetTile[];
}

const platforms: [x: number, z: number, width: number, depth: number, height: number, zone: number][] = [
  // Centro
  [11, -6, 6, 6, 6, 0],
  [-13, 8, 5, 5, 9, 0],
  [0, -17, 9, 3, 3.2, 0],
  [-3, -3, 3, 3, 11, 0],
  [-8, -27, 3, 3, 1.6, 0],
  [-14, -30, 4, 4, 2.8, 0],
  [16, 12, 4, 4, 1.8, 0],
  [-18, -8, 3, 3, 3.5, 0],
  // Escadaria leste
  [24, 10, 5, 5, 2, 1],
  [30, 13.5, 5, 5, 4, 1],
  [36, 17, 5, 5, 6, 1],
  [42, 20.5, 5, 5, 8, 1],
  [48, 24, 5, 5, 10, 1],
  [42, 31, 6, 6, 12, 1],
  // Cânion noroeste
  [-26, -34, 2, 16, 15, 2],
  [-19, -34, 2, 16, 15, 2],
  [-22.5, -45, 9, 6, 15, 2],
  // Telhados ao sul
  [-32, 42, 6, 8, 5, 3],
  [-22, 45, 6, 6, 7, 3],
  [-12, 41, 7, 7, 6, 3],
  [-1, 46, 6, 8, 9, 3],
  [10, 42, 6, 6, 8, 3],
  [20, 47, 7, 7, 11, 3],
  [31, 43, 6, 8, 9, 3],
  // Pilares nordeste
  [20, -30, 3, 3, 3, 4],
  [26, -34, 3, 3, 4.5, 4],
  [32, -38, 2.6, 2.6, 6, 4],
  [38, -34, 2.6, 2.6, 5, 4],
  [44, -30, 2.6, 2.6, 7, 4],
  [48, -23, 2.6, 2.6, 9, 4],
  [44, -16, 3, 3, 11, 4],
  // Paredes oeste
  [-48, 12, 1.6, 34, 10, 5],
  [-41.5, 12, 1.6, 34, 10, 5],
  [-44.75, -9, 8, 6, 10, 5],
  // Torres leste
  [20, -8, 4, 4, 16, 6],
  [29, -8, 4, 4, 16, 6],
  // Pátio sudoeste
  [-22, 24, 8, 2, 4.5, 7],
  [-22, 30, 8, 2, 4.5, 7],
  [-32, 28, 3, 3, 2.5, 7],
  [-36, 23, 3, 3, 4, 7],
];

export const retroArena: ArenaLayout = {
  radius: 60,
  playerSpawn: [0, 0, 8],
  enemySpawns: [
    [-8, -4],
    [8, 2],
    [0, -10],
    [-4, 14],
    [18, 24],
    [-26, -8],
    [34, 0],
    [-30, 8],
    [10, -26],
  ],
  platforms: platforms.map(([x, z, w, d, h, zone]) => ({ x, z, w, d, h, zone })),
  jumpPads: [{ x: 20, z: -3, power: 36 }],
};
