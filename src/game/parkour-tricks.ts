export const trickPoses = {
  wings: { name: 'Abre-Asas', duration: 0.23, points: 16 },
  dive: { name: 'Mergulho', duration: 0.25, points: 18 },
  scissors: { name: 'Tesoura', duration: 0.25, points: 18 },
  cross: { name: 'Travessa', duration: 0.24, points: 20 },
} as const;

export const maxTricks = 2;
const sourcePoints = { slide: 12, wall: 18, rail: 22 } as const;

type Trick = { kind: keyof typeof trickPoses; side: number };
type Source = keyof typeof sourcePoints;
type ActiveTrick = Trick & { elapsed: number };

export function trickFromInput(x: number, forward: number): Trick {
  if (Math.max(Math.abs(x), Math.abs(forward)) < 0.24) return { kind: 'wings', side: 1 };
  if (Math.abs(x) >= Math.abs(forward)) return { kind: 'cross', side: Math.sign(x) };
  return { kind: forward > 0 ? 'dive' : 'scissors', side: 1 };
}

export function createTrickSequence() {
  return {
    active: null as ActiveTrick | null,
    started: [] as Trick['kind'][],
    completed: [] as Trick['kind'][],
    source: null as Source | null,
    cancelled: false,
    x: 0,
    z: 0,
  };
}

type Sequence = ReturnType<typeof createTrickSequence>;

export function linkTrick(sequence: Sequence, source: Source) {
  if (!sequence.source || sourcePoints[source] > sourcePoints[sequence.source]) sequence.source = source;
}

export function beginTrick(sequence: Sequence, trick: Trick, x: number, z: number) {
  if (sequence.cancelled || sequence.active || sequence.started.length >= maxTricks ||
      sequence.started.includes(trick.kind)) return false;
  if (sequence.started.length === 0) {
    sequence.x = x;
    sequence.z = z;
  }
  sequence.started.push(trick.kind);
  sequence.active = { ...trick, elapsed: 0 };
  return true;
}

export function advanceTrick(sequence: Sequence, dt: number, free: boolean) {
  const trick = sequence.active;
  if (!trick) return;
  if (!free) {
    sequence.active = null;
  } else if ((trick.elapsed += dt) + 1e-6 >= trickPoses[trick.kind].duration) {
    sequence.completed.push(trick.kind);
    sequence.active = null;
  }
}

export function landTricks(sequence: Sequence, x: number, z: number, hardLanding: boolean) {
  if (sequence.cancelled || sequence.started.length === 0) return null;
  const { active, completed, source } = sequence;
  if (active || hardLanding || completed.length === 0) {
    return { message: hardLanding ? 'POUSO DURO · ROLE PARA SALVAR A MANOBRA' : 'MANOBRA INCOMPLETA', points: 0 };
  }
  if (!source && Math.hypot(x - sequence.x, z - sequence.z) < 1.75) {
    return { message: 'GANHE EMBALO PARA PONTUAR', points: 0 };
  }
  const points = completed.reduce((sum, id) => sum + trickPoses[id].points, 0) +
    (completed.length === maxTricks ? 13 : 0) + (source ? sourcePoints[source] : 0);
  const family = source ? 'parkour-link' : completed.length === maxTricks ? 'parkour-chain' : 'parkour-trick';
  return { message: completed.map((id) => trickPoses[id].name.toUpperCase()).join(' + '), points, family };
}
