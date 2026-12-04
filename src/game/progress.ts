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
  point: CheckpointPoint;
  seconds: number;
  deaths: number;
  found: boolean;
  score: number;
  peak: string;
}

export function readCheckpoint(): RouteCheckpoint | null {
  try {
    const save = JSON.parse(localStorage.getItem(CHECKPOINT_KEY) ?? 'null');
    if (!save || !checkpointPoints.includes(save.point)) return null;
    if (![save.seconds, save.deaths, save.score].every((value) => Number.isFinite(value) && value >= 0))
      return null;
    if (!['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'].includes(save.peak)) return null;
    return { ...save, found: save.found === true };
  } catch {
    return null;
  }
}

export function saveCheckpoint(value: RouteCheckpoint | null) {
  try {
    if (value) localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(value));
    else localStorage.removeItem(CHECKPOINT_KEY);
  } catch {
    /* Os pontos de retorno continuam disponíveis durante a sessão. */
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
