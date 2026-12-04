import type { ArenaLayout } from './arena-layout';
import type { EnemyKind, EnemySpawn } from './enemy-archetypes';

function pack(
  kinds: readonly EnemyKind[],
  places: readonly (readonly [number, number, number?])[],
): EnemySpawn[] {
  return places.map(([x, z, y], i) => ({ kind: kinds[i], x, y, z }));
}

const sectorPacks = [
  // Cais, ponte rolante e escória.
  pack(
    ['beetle', 'gecko', 'wisp', 'pursuer'],
    [
      [35, 43],
      [44, 34],
      [52, -1.7, 11.2],
      [33, 24],
    ],
  ),
  // Estamparia e telhados ferroviários.
  pack(
    ['gecko', 'wisp', 'gunner', 'beetle'],
    [
      [77, -24, 4],
      [103, -35, 9],
      [106, -103],
      [113, -109],
    ],
  ),
  // Torres de água e acessos do norte.
  pack(
    ['beetle', 'wisp', 'elite', 'gecko'],
    [
      [19, -64],
      [67, -104, 8.3],
      [27, -92],
      [56, -96],
    ],
  ),
  // Fornalhas e oficina.
  pack(
    ['brute', 'gecko', 'wisp', 'assassin'],
    [
      [-117, 10],
      [-112, 13],
      [-98, -46, 14],
      [-122, -10],
    ],
  ),
  // Ruas do sul e os arcos.
  pack(
    ['beetle', 'pursuer', 'gunner', 'gecko'],
    [
      [-36, 59, 3.2],
      [-22, 53],
      [0, 57],
      [-29, 76],
    ],
  ),
  // Borda sudoeste, além dos silos.
  pack(
    ['wisp', 'gecko', 'assassin', 'guard'],
    [
      [-68, 76, 13],
      [-92, 78],
      [-65, 92],
      [-45, 98],
    ],
  ),
];

export function arenaRoster(layout: ArenaLayout): EnemySpawn[] {
  const central = pack(
    ['pursuer', 'guard', 'gunner', 'gecko', 'beetle', 'guard', 'pursuer', 'wisp', 'gunner'],
    layout.enemySpawns,
  );
  return [...central, ...sectorPacks.flat()];
}
