import { seededRandom, shuffle } from '../engine/random';
import type { ArenaLayout } from './arena-layout';
import { arenaRoster } from './arena-spawns';
import type { Chapter, Point } from './campaign';
import type { ArenaSnapshot } from './progress';
import { archetypes, bossKinds, type EnemyKind, type EnemySpawn } from './enemy-archetypes';

export interface ArenaWave {
  name: string;
  at: Point;
  roster: EnemySpawn[];
  modifier?: ArenaModifier;
}

type WaveStatus = 'combat' | 'reward' | 'complete';
export type ArenaItem = 'kit' | 'pulse' | 'spring' | 'boost' | 'shield';

interface ArenaWaveRules {
  health: number;
  damage: number;
  speed: number;
}

interface ArenaModifier {
  id: string;
  label: string;
  description: string;
  rules: ArenaWaveRules;
}
export interface ArenaUpgrades {
  damage: number;
  aerialDamage: number;
  maxHealth: number;
  armor: number;
  dash: number;
  dodge: number;
  reflect: boolean;
  trickCharge: boolean;
}

export interface ArenaCard {
  id: string;
  name: string;
  description: string;
  category: 'Ofensiva' | 'Defesa' | 'Mobilidade' | 'Recuperação' | 'Item';
  heal?: number;
}

interface CardRule extends ArenaCard {
  limit: number;
  fromWave?: number;
  item?: ArenaItem;
  upgrade?: (upgrades: ArenaUpgrades) => void;
}

const cards: readonly CardRule[] = [
  {
    id: 'punho-de-cobre', name: 'Punho de Cobre', category: 'Ofensiva',
    description: 'Aumenta o dano base dos golpes em 14%.',
    limit: 3, upgrade: (upgrades) => { upgrades.damage += 0.14; },
  },
  {
    id: 'casaco-forrado', name: 'Casaco Forrado', category: 'Defesa',
    description: 'Reduz o dano recebido em 12% durante a partida.',
    limit: 2, upgrade: (upgrades) => { upgrades.armor += 0.12; },
  },
  {
    id: 'bateria-extra', name: 'Bateria Extra', category: 'Mobilidade',
    description: 'Ganha uma carga máxima de dash e preenche a nova carga.',
    limit: 1, upgrade: (upgrades) => { upgrades.dash += 1; },
  },
  {
    id: 'folego-de-rua', name: 'Fôlego de Rua', category: 'Defesa',
    description: 'Aumenta a vida máxima em 24 e recupera 24 de vida.',
    limit: 2, heal: 24, upgrade: (upgrades) => { upgrades.maxHealth += 24; },
  },
  {
    id: 'passo-leve', name: 'Passo Leve', category: 'Mobilidade',
    description: 'Diminui em 18% a espera entre esquivas.',
    limit: 1, upgrade: (upgrades) => { upgrades.dodge *= 0.82; },
  },
  {
    id: 'curativo', name: 'Curativo', category: 'Recuperação',
    description: 'Recupera 34 de vida assim que você escolhe a carta.',
    limit: 3, heal: 34,
  },
  {
    id: 'kit-de-campo', name: 'Kit de Campo', category: 'Item',
    description: 'Guarda um kit que recupera 35 de vida quando usado.',
    limit: 3, item: 'kit',
  },
  {
    id: 'bobina-de-choque', name: 'Bobina de Choque', category: 'Item',
    description: 'Interrompe criaturas por perto ou abre uma brecha no chefe.',
    limit: 3, item: 'pulse',
  },
  {
    id: 'placa-refletora', name: 'Placa Refletora', category: 'Defesa',
    description: 'Um parry bem cronometrado pode devolver projéteis.',
    limit: 1, upgrade: (upgrades) => { upgrades.reflect = true; },
  },
  {
    id: 'luvas-do-nucleo', name: 'Luvas do Núcleo', category: 'Ofensiva',
    description: 'Aumenta em 24% o dano dos golpes aéreos e do impacto da queda.',
    limit: 1, fromWave: 3, upgrade: (upgrades) => { upgrades.aerialDamage += 0.24; },
  },
  {
    id: 'circuito-acrobatico', name: 'Circuito Acrobático', category: 'Mobilidade',
    description: 'Pouse duas poses após um deslize, parede ou corrimão e recupere um dash.',
    limit: 1, upgrade: (upgrades) => { upgrades.trickCharge = true; },
  },
];

const inventoryLimit = 3;
const minDistance = 6.5;
const maxDistance = 21;
const normalWave: ArenaWaveRules = { health: 1, damage: 1, speed: 1 };
const modifiers: readonly ArenaModifier[] = [
  {
    id: 'carapaca', label: 'Carapaça', description: 'Inimigos têm 22% a mais de vida.',
    rules: { ...normalWave, health: 1.22 },
  },
  {
    id: 'furia', label: 'Fúria', description: 'Inimigos causam 18% a mais de dano.',
    rules: { ...normalWave, damage: 1.18 },
  },
  {
    id: 'correria', label: 'Correria', description: 'Inimigos se movem 18% mais rápido.',
    rules: { ...normalWave, speed: 1.18 },
  },
  {
    id: 'sobrecarga', label: 'Sobrecarga', description: 'Inimigos se movem 10% mais rápido e causam 10% a mais de dano.',
    rules: { ...normalWave, damage: 1.10, speed: 1.10 },
  },
];

const packs = [
  { name: 'Caçada', front: ['assassin', 'gecko', 'pursuer'], support: ['gunner', 'wisp'], heavy: ['guard', 'beetle'] },
  { name: 'Cerco de Escória', front: ['pursuer', 'gecko'], support: ['gunner', 'wisp'], heavy: ['brute', 'beetle', 'guard'] },
  { name: 'Interferência', front: ['assassin', 'pursuer'], support: ['wisp', 'gunner', 'elite'], heavy: ['beetle', 'guard'] },
  { name: 'Enxame de Calha', front: ['gecko', 'pursuer'], support: ['wisp', 'gunner'], heavy: ['beetle', 'guard'] },
] as const;

function pick<T>(options: readonly T[], random: () => number): T {
  return options[Math.floor(random() * options.length)];
}

function outsideSolid(layout: ArenaLayout, x: number, y: number, z: number, margin: number, height: number) {
  return !layout.platforms.some((block) =>
    (block.base ?? 0) < y + height && block.h > y + 0.06 &&
    Math.abs(block.x - x) < block.w / 2 + margin && Math.abs(block.z - z) < block.d / 2 + margin,
  );
}

function clearGround(layout: ArenaLayout, at: Point, spawn: EnemySpawn) {
  const { x, y = 0, z, kind } = spawn;
  const steps = Math.ceil(Math.hypot(x - at[0], z - at[2]) / 1.25);
  const radius = archetypes[kind].radius + 0.18;
  if (Math.hypot(x, z) + radius + 1 > layout.radius || !outsideSolid(layout, x, y, z, radius, 2.2)) return false;
  if (layout.jumpPads.some((pad) => Math.hypot(x - pad.x, z - pad.z) < 2.2 && y < 0.2)) return false;
  if (layout.ramps?.some((ramp) =>
    Math.abs(ramp.x - x) < ramp.w / 2 + radius && Math.abs(ramp.z - z) < ramp.d / 2 + radius && y < ramp.high,
  )) return false;
  if (at[1] > 0.15 || y > 0.15) return true;
  for (let step = 1; step < steps; step++) {
    const progress = step / steps;
    if (!outsideSolid(layout, at[0] + (x - at[0]) * progress, 0, at[2] + (z - at[2]) * progress, 0.34, 1.72))
      return false;
  }
  return true;
}

function wavePack(
  layout: ArenaLayout, at: Point, requested: readonly EnemySpawn[], heading: number, authored: readonly EnemySpawn[],
) {
  const roster: EnemySpawn[] = [];
  for (const requestedSpawn of requested) {
    const { kind } = requestedSpawn;
    const valid = (spawn: EnemySpawn) => {
      const distance = Math.hypot(spawn.x - at[0], spawn.z - at[2]);
      return distance >= minDistance && distance <= maxDistance && clearGround(layout, at, spawn) && roster.every((other) =>
        Math.hypot(spawn.x - other.x, spawn.z - other.z) > 2.6,
      );
    };
    if (valid(requestedSpawn)) {
      roster.push(requestedSpawn);
      continue;
    }
    const local = authored.find((spawn) =>
      spawn.kind === kind && Math.abs((spawn.y ?? 0) - at[1]) <= 2.2 && valid(spawn),
    );
    if (local) {
      roster.push(local);
      continue;
    }
    let spawn: EnemySpawn | undefined;
    // Offset the angle of each new arrival to spread a pack across the street.
    const start = heading + roster.length * Math.PI / 2.5;
    for (const radius of [8, 11, 14, 17, 20]) {
      for (let index = 0; index < 16; index++) {
        const azimuth = start + index * Math.PI / 8;
        const candidate = { kind, x: at[0] + Math.sin(azimuth) * radius, z: at[2] + Math.cos(azimuth) * radius };
        if (!valid(candidate)) continue;
        spawn = candidate;
        break;
      }
      if (spawn) break;
    }
    if (spawn) roster.push(spawn);
  }
  return roster;
}

export function arenaWaves(chapter: Chapter): ArenaWave[] {
  const { layout, objectives } = chapter;
  const boss = objectives.find(({ type }) => type === 'boss');
  const bossSpawn = boss?.roster?.find(({ kind }) => bossKinds.some((bossKind) => kind === bossKind));
  if (!boss || !bossSpawn) throw new Error(`Arena sem chefe definido em ${chapter.name}.`);
  const fights = objectives.filter(({ type }) => type === 'encounter');
  const yard = fights.find(({ checkpoint }) => checkpoint === 'yard');
  const outposts = fights.filter((objective) => objective !== yard);
  const authored = chapter.id === 'sinal' ? arenaRoster(layout) : [];
  const opening: EnemyKind[] = chapter.id === 'metro' ? ['pursuer', 'wisp', 'gunner'] :
    chapter.id === 'feira' ? ['pursuer', 'gecko', 'assassin'] :
      chapter.id === 'praca' ? ['pursuer', 'gecko', 'guard'] : ['pursuer', 'gecko', 'wisp'];

  const makeWave = (
    name: string, at: Point, kinds: readonly EnemyKind[], heading: number, preferred: readonly EnemySpawn[] = [],
  ): ArenaWave => ({
    name,
    at,
    roster: wavePack(layout, at, [...preferred, ...kinds.map((kind) => ({ kind, x: at[0], z: at[2] }))], heading, authored),
  });
  const sector = (name: string, index: number, kinds: readonly EnemyKind[], heading: number) => {
    const objective = outposts[index];
    return makeWave(name, objective?.respawnAt ?? objective?.at ?? layout.playerSpawn, kinds, heading, objective?.roster);
  };

  return [
    makeWave('Primeiro contato', layout.playerSpawn, opening, Math.PI),
    makeWave('Pátio em disputa', yard?.respawnAt ?? yard?.at ?? layout.playerSpawn, ['beetle'], 0, yard?.roster),
    sector('Invasão do bairro', 0, ['wisp'], Math.PI / 2),
    sector('Cerco', 1, ['gecko'], -Math.PI / 2),
    makeWave('Última patrulha', boss.at, ['elite', 'beetle', 'gecko', 'guard', 'wisp', 'assassin', 'pursuer'], 0),
    { name: archetypes[bossSpawn.kind].name, at: boss.at, roster: [bossSpawn] },
  ];
}

function generateRunWaves(chapter: Chapter, startingWaves: ArenaWave[], random: () => number): ArenaWave[] {
  const [start, ...otherWaves] = startingWaves;
  const boss = otherWaves.pop()!;
  const sectors = [start, ...shuffle(otherWaves, random)];
  const families = shuffle(packs, random);
  const challenges = shuffle(modifiers, random);
  const challengeRounds = new Set(shuffle([2, 3, 4], random).slice(0, 2));
  const waves = sectors.map((sector, index): ArenaWave => {
    const { at } = sector;
    const { name, front, support, heavy } = families[index % families.length];
    const kinds: EnemyKind[] = index === 0
      ? ['pursuer', pick(['gecko', 'guard'], random), pick(['wisp', 'gunner'], random)]
      : [pick(front, random), pick(support, random), pick(heavy, random), pick(front, random)];
    if (index >= 2) kinds.push(pick([...heavy, ...support], random));
    if (index >= 3) kinds.push(pick(index === 3 ? front : ['elite', 'assassin', 'beetle'], random));
    if (index >= 4) kinds.push(pick([...front, ...support], random));
    const requested = kinds.map((kind) => ({ kind, x: at[0], z: at[2] }));
    const heading = random() * 2 * Math.PI;
    let roster = wavePack(chapter.layout, at, requested, heading, []);
    if (roster.length < requested.length) {
      const retry = wavePack(chapter.layout, at, requested, heading + Math.PI / 20, sector.roster);
      if (retry.length > roster.length) roster = retry;
    }
    return {
      name: index === 0 ? start.name : name,
      at,
      roster: roster.length ? roster : sector.roster,
      modifier: challengeRounds.has(index) ? challenges.pop() : undefined,
    };
  });
  return [...waves, boss];
}

export function createArenaRun(chapter: Chapter, seedOrRandom?: number | (() => number), saved?: ArenaSnapshot) {
  const customRandom = typeof seedOrRandom === 'function';
  const seed = (typeof seedOrRandom === 'number' ? seedOrRandom : customRandom ? 0 : Math.random() * 0x100000000) >>> 0;
  const random = customRandom ? seedOrRandom : seededRandom(seed ^ 0x7e214f51);
  const startingWaves = arenaWaves(chapter);
  const waves = customRandom ? startingWaves : generateRunWaves(chapter, startingWaves, seededRandom(seed));
  const picked = new Map<string, number>();
  const items: ArenaItem[] = [];
  const upgrades: ArenaUpgrades = {
    damage: 1, aerialDamage: 1, maxHealth: 0, armor: 0, dash: 0, dodge: 1, reflect: false, trickCharge: false,
  };
  let index = 0;
  let status: WaveStatus = 'combat';
  let choices: CardRule[] = [];
  let draws = 0;
  if (saved && saved.chapter === chapter.id && saved.wave <= waves.length) {
    index = saved.wave - 1;
    for (const [id, count] of new Map(saved.cards)) {
      const card = cards.find((option) => option.id === id);
      if (!card || count > card.limit) continue;
      picked.set(id, count);
      for (let repetition = 0; repetition < count; repetition++) card.upgrade?.(upgrades);
    }
    items.push(...saved.items as ArenaItem[]);
    for (draws = 0; draws < saved.draws; draws++) random();
  }

  return {
    seed,
    get status() { return status; },
    get wave() { return index + 1; },
    get totalWaves() { return waves.length; },
    get name() { return waves[index].name; },
    get at() { return waves[index].at; },
    get roster() { return waves[index].roster; },
    get modifier() { return waves[index].modifier ?? null; },
    get waveRules() { return waves[index].modifier?.rules ?? normalWave; },
    get choices(): readonly ArenaCard[] { return choices; },
    get items(): readonly ArenaItem[] { return items; },
    get activeCards() {
      return cards.filter((card) => card.upgrade && picked.has(card.id))
        .map(({ id, name }) => ({ name, count: picked.get(id) ?? 0 }));
    },
    upgrades,
    snapshot() {
      return { seed, wave: index + 1, draws, cards: [...picked], items: [...items] };
    },
    clearWave() {
      if (status !== 'combat') return false;
      if (index === waves.length - 1) {
        status = 'complete';
        return true;
      }
      const pool = cards.filter((card) =>
        index + 1 >= (card.fromWave ?? 1) && (picked.get(card.id) ?? 0) < card.limit &&
        (!card.item || items.length < inventoryLimit),
      );
      choices = Array.from({ length: Math.min(3, pool.length) }, () => {
        draws++;
        return pool.splice(Math.floor(random() * pool.length), 1)[0];
      });
      status = 'reward';
      return true;
    },
    choose(id: string): ArenaCard | null {
      const card = status === 'reward' && choices.find((candidate) => candidate.id === id);
      if (!card) return null;
      picked.set(id, (picked.get(id) ?? 0) + 1);
      card.upgrade?.(upgrades);
      if (card.item) items.push(card.item);
      choices = [];
      index++;
      status = 'combat';
      return card;
    },
    addItem(item: ArenaItem) {
      if (status !== 'combat' || items.length >= inventoryLimit) return false;
      items.push(item);
      return true;
    },
    useItem(slot = 0): ArenaItem | null {
      if (status !== 'combat' || !Number.isInteger(slot) || slot < 0 || slot >= items.length) return null;
      return items.splice(slot, 1)[0];
    },
  };
}
