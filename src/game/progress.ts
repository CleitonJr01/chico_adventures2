import { cityBounds, citySpawn } from './planned-city';

const KEY = 'chico.distrito.v1';

export interface Records {
  bestTime: number | null;
  routeScore: number;
  arenaScore: number;
  extraDash: boolean;
  foundSignal: boolean;
}

export function readRecords(): Records {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      bestTime: typeof saved.bestTime === 'number' && saved.bestTime > 0 ? saved.bestTime : null,
      routeScore: Number.isFinite(saved.routeScore) ? Math.max(0, saved.routeScore) : 0,
      arenaScore: Number.isFinite(saved.arenaScore) ? Math.max(0, saved.arenaScore) : 0,
      extraDash: saved.extraDash === true,
      foundSignal: saved.foundSignal === true,
    };
  } catch {
    return { bestTime: null, routeScore: 0, arenaScore: 0, extraDash: false, foundSignal: false };
  }
}

export function saveRecords(value: Records) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* A sessão pode continuar sem armazenamento. */
  }
}

export function formatTime(seconds: number) {
  const tenths = Math.max(0, Math.floor(seconds * 10));
  const minutes = Math.floor(tenths / 600);
  return `${String(minutes).padStart(2, '0')}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
}

const CHECKPOINT_KEY = 'chico.distrito.checkpoint.v1';
const checkpointPoints = ['yard', 'antenna', 'outer-1', 'outer-2'] as const;
export type CheckpointPoint = (typeof checkpointPoints)[number];

export interface RouteCheckpoint {
  chapter?: string;
  point: CheckpointPoint | 'manual';
  seconds: number;
  deaths: number;
  found: boolean;
  score: number;
  peak: string;
  manual?: { index: number; at: [number, number, number]; engaging: boolean; talked: number };
}

function validStats(save: Pick<RouteCheckpoint, 'seconds' | 'deaths' | 'score' | 'peak'>) {
  return [save.seconds, save.deaths, save.score].every((value) => Number.isFinite(value) && value >= 0) &&
    ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'].includes(save.peak);
}

export function readCheckpoint(): RouteCheckpoint | null {
  try {
    const save = JSON.parse(localStorage.getItem(CHECKPOINT_KEY) ?? 'null');
    if (!save || !validStats(save)) return null;
    if (save.point === 'manual') {
      const manual = save.manual;
      if (!manual || !Number.isInteger(manual.index) || manual.index < 0 ||
        !Array.isArray(manual.at) || manual.at.length !== 3 || !manual.at.every(Number.isFinite) ||
        typeof manual.engaging !== 'boolean' || ![0, 1, 2].includes(manual.talked)) return null;
    } else if (!checkpointPoints.includes(save.point)) return null;
    return { ...save, found: save.found === true };
  } catch {
    return null;
  }
}

export function saveCheckpoint(value: RouteCheckpoint | null) {
  try {
    if (value) localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(value));
    else localStorage.removeItem(CHECKPOINT_KEY);
    return true;
  } catch {
    return false;
  }
}

const ARENA_KEY = 'chico.origens.arena.v1';
const CITY_KEY = 'chico.origens.city.v2';
const OLD_CITY_KEY = 'chico.origens.city.v1';
const PROLOGUE_KEY = 'chico.origens.prologue.v3';

export function readPrologueCompleted() {
  try {
    return localStorage.getItem(PROLOGUE_KEY) === '1';
  } catch {
    return false;
  }
}

export function savePrologueCompleted() {
  try {
    localStorage.setItem(PROLOGUE_KEY, '1');
  } catch {
    /* A sessão pode continuar sem armazenamento. */
  }
}

export function readCityCheckpoint(): [number, number, number] | null {
  try {
    const point = JSON.parse(localStorage.getItem(CITY_KEY) ?? 'null');
    if (Array.isArray(point) && point.length === 3 && point.every(Number.isFinite) &&
      point[1] >= 0 && point[1] < 40 && point[0] >= cityBounds.minX && point[0] <= cityBounds.maxX &&
      point[2] >= cityBounds.minZ && point[2] <= cityBounds.maxZ) return point as [number, number, number];
    const previous = JSON.parse(localStorage.getItem(OLD_CITY_KEY) ?? 'null');
    if (Array.isArray(previous) && previous.length === 3 && previous.every(Number.isFinite)) return [...citySpawn];
  } catch { /* The city can be played without local storage. */ }
  return null;
}

export function saveCityCheckpoint(point: readonly [number, number, number]) {
  try {
    localStorage.setItem(CITY_KEY, JSON.stringify(point));
    return true;
  } catch {
    return false;
  }
}
export type ArenaSnapshot = Pick<RouteCheckpoint, 'seconds' | 'deaths' | 'score' | 'peak'> & {
  chapter: string; seed: number; wave: number; hp: number;
  cards: [string, number][]; items: string[]; draws: number;
};

export function readArenaCheckpoint(): ArenaSnapshot | null {
  try {
    const save = JSON.parse(localStorage.getItem(ARENA_KEY) ?? 'null');
    if (!save || !validStats(save) || typeof save.chapter !== 'string' ||
      !Number.isInteger(save.seed) || save.seed < 0 || save.seed > 0xffffffff ||
      !Number.isInteger(save.wave) || save.wave < 1 || save.wave > 6 ||
      !Number.isInteger(save.draws) || save.draws < 0 || save.draws > (save.wave - 1) * 3 ||
      !Number.isFinite(save.hp) || save.hp <= 0 || !Array.isArray(save.cards) ||
      !save.cards.every((card: unknown) => Array.isArray(card) && card.length === 2 &&
        typeof card[0] === 'string' && Number.isInteger(card[1]) && card[1] > 0) ||
      !Array.isArray(save.items) || save.items.length > 3 ||
      !save.items.every((item: string) => ['kit', 'pulse', 'spring', 'boost', 'shield'].includes(item))) return null;
    return save;
  } catch {
    return null;
  }
}

export function saveArenaCheckpoint(value: ArenaSnapshot | null) {
  try {
    if (value) localStorage.setItem(ARENA_KEY, JSON.stringify(value));
    else localStorage.removeItem(ARENA_KEY);
    return true;
  } catch {
    return false;
  }
}

const CAMPAIGN_KEY = 'chico.campanha.v1';
export interface ChapterResult {
  time: number;
  score: number;
}
export type CampaignRecords = Record<string, ChapterResult>;

export function readCampaign(): CampaignRecords {
  try {
    const stored = JSON.parse(localStorage.getItem(CAMPAIGN_KEY) ?? '{}');
    return Object.fromEntries(
      Object.entries(stored).filter(([, raw]) => {
        const value = raw as ChapterResult;
        return (
          value &&
          Number.isFinite(value.time) &&
          value.time > 0 &&
          Number.isFinite(value.score) &&
          value.score >= 0
        );
      }),
    ) as CampaignRecords;
  } catch {
    return {};
  }
}

export function recordChapter(id: string, time: number, score: number) {
  const campaign = readCampaign();
  const previous = campaign[id];
  const record = !previous || time < previous.time;
  campaign[id] = { time: record ? time : previous.time, score: Math.max(score, previous?.score ?? 0) };
  try {
    localStorage.setItem(CAMPAIGN_KEY, JSON.stringify(campaign));
  } catch {
    /* Resultados da sessão continuam disponíveis. */
  }
  return record;
}

export function earnedAbilities(campaign = readCampaign()) {
  return { reflect: !!campaign.metro, aerialRecovery: !!campaign.feira };
}
