import { seededRandom, shuffle } from '../engine/random';
import type { ArenaLayout } from './arena-layout';
import type { Chapter, Point } from './campaign';
import { parkourItems } from './parkour-items';

export const fieldSupplyInfo = {
  kit: { name: 'Kit de Campo', detail: 'Recupera 35 de vida.', color: 0xff6f78 },
  pulse: { name: 'Bobina de Choque', detail: 'Interrompe criaturas por perto ou abre uma brecha no chefe.', color: 0xc399ff },
  spring: { name: 'Mola de Salto', detail: 'Dá um impulso extra, mesmo no ar.', color: 0x70efdc },
  boost: { name: 'Turbina de Rua', detail: 'Acelera a corrida por um instante e ajuda a ganhar embalo.', color: 0xffc45c },
  shield: { name: 'Placa de Impacto', detail: 'Absorve um golpe dentro de 10 segundos.', color: 0x87bdff },
} as const;

type SupplyKind = keyof typeof fieldSupplyInfo;
type SupplySite = { at: Point; sector: number };
const kinds = Object.keys(fieldSupplyInfo) as SupplyKind[];

function isClear(layout: ArenaLayout, [x, y, z]: Point) {
  const clearance = 1.15;
  if (Math.hypot(x, z) > layout.radius - 4) return false;
  if (y > 0.15 && !layout.platforms.some((platform) =>
    !platform.hidden && Math.abs(platform.h - y) < 0.08 &&
    Math.abs(x - platform.x) <= platform.w / 2 - clearance &&
    Math.abs(z - platform.z) <= platform.d / 2 - clearance,
  )) return false;
  if (layout.platforms.some((platform) =>
    (platform.base ?? 0) < y + 1.95 && platform.h > y + 0.06 &&
    Math.abs(x - platform.x) < platform.w / 2 + clearance &&
    Math.abs(z - platform.z) < platform.d / 2 + clearance,
  )) return false;
  if (y < 1.2 && layout.jumpPads.some((pad) => Math.hypot(x - pad.x, z - pad.z) < 2.7)) return false;
  return !layout.ramps?.some((ramp) =>
    y > ramp.low - 3 && y < ramp.high + 0.6 &&
    Math.abs(x - ramp.x) < ramp.w / 2 + 0.9 && Math.abs(z - ramp.z) < ramp.d / 2 + 0.9,
  );
}

function locations(chapter: Chapter): SupplySite[] {
  const { layout, objectives } = chapter;
  const anchors = [layout.playerSpawn, ...objectives
    .filter(({ type }) => type === 'encounter' || type === 'boss')
    .map(({ respawnAt, at }) => respawnAt ?? at)];
  const existing = parkourItems[chapter.id] ?? [];
  const props = chapter.art?.props ?? [];
  const sites: SupplySite[] = [];
  const spaced = ([x, y, z]: Point, from: Point, distance: number) =>
    Math.abs(y - from[1]) > 2 || Math.hypot(x - from[0], z - from[2]) >= distance;
  const add = (at: Point, sector: number) => {
    if (!isClear(layout, at) || !sites.every((site) => spaced(at, site.at, 6)) ||
      !existing.every((item) => spaced(at, item.at, 3.2)) ||
      !props.every((prop) => spaced(at, prop.at, 2.5))) return false;
    sites.push({ at, sector });
    return true;
  };

  // Give each combat sector several options with different distances and approach directions.
  for (const [sector, anchor] of anchors.entries()) {
    const angle = sector * 0.74;
    for (const [slot, radius] of [8, 13, 19, 24].entries()) {
      const preference = angle + slot * Math.PI * 0.5;
      let placed = false;
      for (const distance of [radius, radius + 2.5, radius - 2.5]) {
        for (let option = 0; option < 16; option++) {
          const heading = preference + option * Math.PI / 8;
          const at = [anchor[0] + Math.sin(heading) * distance, 0, anchor[2] - Math.cos(heading) * distance] as const;
          if (!anchors.every((entry) => spaced(at, entry, 4)) || !add(at, sector)) continue;
          placed = true;
          break;
        }
        if (placed) break;
      }
    }
  }

  // Elevated caches follow known parkour routes. Only put them on the safe center of a solid roof.
  for (const { at } of existing.filter((item) => item.at[1] >= 1.9)) {
    const roofs = layout.platforms.filter((platform) =>
      !platform.hidden && Math.abs(platform.h - at[1]) < 0.08 &&
      Math.abs(platform.x - at[0]) <= platform.w / 2 && Math.abs(platform.z - at[2]) <= platform.d / 2,
    );
    const sector = anchors.reduce((best, point, index) =>
      Math.hypot(point[0] - at[0], point[2] - at[2]) <
      Math.hypot(anchors[best][0] - at[0], anchors[best][2] - at[2]) ? index : best, 0);
    for (const roof of roofs) {
      const options: Point[] = [[roof.x, roof.h, roof.z]];
      for (const x of [-0.26, 0, 0.26]) {
        for (const z of [-0.26, 0, 0.26]) options.push([roof.x + x * roof.w, roof.h, roof.z + z * roof.d]);
      }
      if (options.some((point) => add(point, sector))) break;
    }
  }
  return sites;
}

export function fieldSupplyLocations(chapter: Chapter) {
  return locations(chapter).map(({ at }) => at);
}

export function fieldSupplyPlacements(chapter: Chapter, seed: number) {
  const random = seededRandom(seed);
  const deck = shuffle(kinds, random);

  const sites = locations(chapter);
  const ground = new Map<number, SupplySite[]>();
  for (const site of sites.filter(({ at }) => at[1] === 0)) {
    const sector = ground.get(site.sector) ?? [];
    sector.push(site);
    ground.set(site.sector, sector);
  }
  const skipped = new Set([...ground.values()].filter((sector) => sector.length > 3)
    .map((sector) => sector[Math.floor(random() * sector.length)]));
  const sectorDecks = new Map([...ground.keys()].map((sector) => {
    const offset = sector % deck.length;
    const order = [...deck.slice(offset), ...deck.slice(0, offset)];
    const mobility = (kind: SupplyKind) => kind === 'spring' || kind === 'boost';
    if (!order.slice(0, 3).some(mobility)) {
      const index = order.findIndex(mobility);
      [order[2], order[index]] = [order[index], order[2]];
    }
    return [sector, order] as const;
  }));
  const counters = new Map<number, number>();
  return sites.filter((site) => !skipped.has(site)).map(({ at, sector }) => {
    const slot = counters.get(sector) ?? 0;
    counters.set(sector, slot + 1);
    const order = sectorDecks.get(sector) ?? deck;
    return { at, kind: order[slot % order.length] };
  });
}
