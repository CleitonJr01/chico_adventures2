import type { ArenaLayout, Platform } from './arena-layout';
import { expandParkour, foundryCourse } from './parkour-layouts';

type Block = [x: number, z: number, w: number, d: number, top: number, zone: number, base?: number];
const blocks: Block[] = [
  // Fachadas da fundição e passarela entre galpões.
  [-14, 19, 8, 14, 7, 0],
  [15, 20, 10, 17, 8, 0],
  [-18, 1, 9, 16, 11, 1],
  [19, 1, 8, 18, 10, 1],
  [0, 12, 3.5, 2, 1.05, 2],
  [6, 14, 3, 4, 1.15, 2],
  [8, 10, 5, 4, 2.35, 2],
  [8, 3, 10, 8, 4.8, 3, 3.85],
  [3.5, 3, 1, 7, 3.9, 3],
  [12.5, 3, 1, 7, 3.9, 3],
  [-6, 12, 5, 4, 1.7, 4],
  [-9, 8, 4, 4, 3.3, 4],
  [-11, 2.5, 7, 7, 5.4, 4],
  [-6, -0.5, 4, 3, 4.8, 3, 3.85],
  [0, -0.5, 8, 3, 4.8, 3, 3.85],
  // Pátio de expedição e caminho de manutenção até a antena.
  [-12, -10, 5, 11, 6, 0],
  [13, -12, 5, 13, 7, 0],
  [-19, -12, 8, 14, 9, 1],
  [21, -13, 9, 13, 12, 1],
  [-10, -18.8, 3, 3, 1.1, 2],
  [10, -19, 3, 3, 1.4, 2],
  [-13, -29, 4, 18, 7.6, 4],
  [13, -29, 4, 18, 7.6, 4],
  [-8, -33, 3.5, 5.2, 2.55, 3],
  [8, -33, 3.5, 5.2, 2.55, 3],
  [-5, -42, 6, 3, 4, 5],
  [5, -42, 6, 3, 4, 5],
  [0, -44, 11, 3, 8, 5],
  // Limites e silhuetas do distrito.
  [-23, 24, 6, 13, 13, 1],
  [23, 25, 6, 15, 11, 1],
  [-24, -29, 8, 14, 17, 1],
  [24, -29, 8, 14, 14, 1],
  [-10, 35, 11, 4, 8, 0],
  [10, 35, 11, 4, 8, 0],
  [-27, 5, 5, 31, 13, 1],
  [27, 5, 5, 31, 13, 1],
];

export const district: ArenaLayout = expandParkour(
  {
    radius: 49,
    playerSpawn: [0, 0, 28],
    platforms: blocks.map(([x, z, w, d, h, zone, base]): Platform => ({
      x,
      z,
      w,
      d,
      h,
      zone,
      base,
      surface: zone === 2 || zone === 3 || zone === 4 ? 'metal' : 'concreto',
    })),
    enemySpawns: [
      [-6, -10],
      [0, -14],
      [6, -10],
      [-8, -24],
      [8, -24],
      [0, -34],
      [-5, 17],
      [5, 20],
      [0, 5],
    ],
    jumpPads: [
      { x: 4.2, z: 8.1, power: 22.8 },
      { x: -7.5, z: -31.5, power: 17 },
      { x: 8, z: -30, power: 17 },
    ],
  },
  foundryCourse,
);

export const checkpoints = {
  depot: [0, 0, 19],
  barrier: [0, 1.05, 12],
  roof: [8, 4.8, 3],
  yard: [0, 0, -7],
  antenna: [0, 0, -24],
  exit: [0, 0, -39],
  secret: [52, 11.2, -1.7],
} as const;
