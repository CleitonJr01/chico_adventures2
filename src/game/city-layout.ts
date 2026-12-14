import type { ArenaLayout, Platform, Rail, Ramp } from './arena-layout';
import type { Point } from './campaign';

const streetStep = 3.5;
export type StreetTile = { x: number; z: number; links: number };
const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

export function cityStreets(layout: ArenaLayout): StreetTile[] {
  const half = Math.ceil(layout.radius / streetStep);
  const side = half * 2 + 1;
  const count = side * side;
  const blocked = new Uint8Array(count);
  const coordinate = (index: number) => (index - half) * streetStep;

  function reserve(x: number, z: number, width: number, depth: number) {
    const left = Math.max(0, Math.ceil((x - width / 2) / streetStep) + half);
    const right = Math.min(side - 1, Math.floor((x + width / 2) / streetStep) + half);
    const top = Math.max(0, Math.ceil((z - depth / 2) / streetStep) + half);
    const bottom = Math.min(side - 1, Math.floor((z + depth / 2) / streetStep) + half);
    for (let row = top; row <= bottom; row++) blocked.fill(1, row * side + left, row * side + right + 1);
  }

  for (const { x, z, w, d, base } of layout.platforms) {
    if ((base ?? 0) < 2.1) reserve(x, z, w + streetStep + .3, d + streetStep + .3);
  }
  for (const { x, z, w, d } of layout.ramps ?? []) reserve(x, z, w + streetStep, d + streetStep);
  for (const { x, z } of layout.jumpPads) reserve(x, z, 5.2, 5.2);

  const [spawnX, , spawnZ] = layout.playerSpawn;
  let root = -1;
  let closest = Infinity;
  for (let index = 0; index < count; index++) {
    if (blocked[index]) continue;
    const x = coordinate(index % side);
    const z = coordinate(Math.floor(index / side));
    if (Math.hypot(x, z) > layout.radius - 7) {
      blocked[index] = 1;
      continue;
    }
    const distance = Math.hypot(x - spawnX, z - spawnZ);
    if (distance >= closest) continue;
    root = index;
    closest = distance;
  }
  if (root < 0) return [];

  const queue = new Int32Array(count);
  const parent = new Int32Array(count).fill(-1);
  parent[root] = root;
  queue[0] = root;
  let size = 1;
  for (let index = 0; index < size; index++) {
    const from = queue[index];
    const col = from % side;
    const row = Math.floor(from / side);
    for (const [dx, dz] of directions) {
      const next = (row + dz) * side + col + dx;
      if (col + dx < 0 || col + dx >= side || row + dz < 0 || row + dz >= side ||
        blocked[next] || parent[next] >= 0) continue;
      parent[next] = from;
      queue[size++] = next;
    }
  }

  const links = new Map<number, number>();
  const reaches = [[0, -.72], [.69, -.21], [.67, .4], [.12, .73], [-.65, .37], [-.66, -.27], [-.33, -.64]];
  for (const district of layout.districts ?? []) {
    const [x,z] = district.road[0];
    reaches.push([x/layout.radius,z/layout.radius]);
  }
  for (const [dx, dz] of reaches) {
    let end = root;
    let distance = Infinity;
    for (let index = 0; index < size; index++) {
      const tile = queue[index];
      const x = coordinate(tile % side);
      const z = coordinate(Math.floor(tile / side));
      const gap = (x - dx * layout.radius) ** 2 + (z - dz * layout.radius) ** 2;
      if (gap >= distance) continue;
      end = tile;
      distance = gap;
    }
    while (end !== root) {
      const previous = parent[end];
      const delta = previous - end;
      const sideBit = delta === -side ? 0 : delta === 1 ? 1 : delta === side ? 2 : 3;
      const incoming = 1 << sideBit;
      if ((links.get(end) ?? 0) & incoming) break;
      links.set(end, (links.get(end) ?? 0) | incoming);
      links.set(previous, (links.get(previous) ?? 0) | (1 << ((sideBit + 2) % 4)));
      end = previous;
    }
  }
  return [...links].map(([index, links]) => ({
    x: coordinate(index % side), z: coordinate(Math.floor(index / side)), links,
  }));
}

export function neighborhoodParkour(layout: ArenaLayout, reserved: Point[]) {
  const platforms: Platform[] = [];
  const ramps: Ramp[] = [];
  const rails: Rail[] = [];
  const footprints = [
    ...layout.platforms,
    ...(layout.ramps ?? []),
    ...layout.jumpPads.map((pad) => ({ ...pad, w: 3, d: 3 })),
  ];
  const offsets = [0, 9, -9, 18, -18, 27, -27, 36, -36];
  for (const [targetX, targetZ] of [[-58, 24], [61, 25]]) {
    const candidates = offsets.flatMap((dx) => offsets.map((dz) => [targetX + dx, targetZ + dz]));
    const lot = candidates.find(([x, z]) =>
      Math.hypot(x, z + 7) < layout.radius - 16 &&
      !reserved.some(([px, , pz]) => Math.hypot(px - x, pz - z - 7) < 17) &&
      !footprints.some((p) => Math.abs(p.x - x) < p.w / 2 + 6 && Math.abs(p.z - z - 5) < p.d / 2 + 11),
    );
    if (!lot) continue;
    const [x, z] = lot;
    ramps.push({ x, z, w: 3.6, d: 5, low: 0, high: 1.52, axis: 'z', reverse: true });
    platforms.push(
      { x, z: z + 4.3, w: 4.4, d: 3.6, h: 1.52, zone: 1, parkour: true },
      { x, z: z + 8.5, w: 4.4, d: 3.6, h: 2.55, zone: 3, parkour: true, surface: 'metal' },
      { x: x + 2.9, z: z + 12.9, w: 5.6, d: 4.2, h: 3.65, zone: 2, parkour: true },
    );
    for (let tread = 0; tread < 3; tread++) {
      platforms.push({ x: x + 2.53 + tread * .66, z: z + 4.3, w: .67, d: 1.9,
        h: (3 - tread) * .38, zone: 1, parkour: true });
    }
    rails.push({ start: [x - 1.6, 2.98, z + 7.4], end: [x + .8, 4.08, z + 12.7] });
  }
  return { platforms, ramps, rails };
}

export { streetStep };
