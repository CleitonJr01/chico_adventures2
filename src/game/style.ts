const ranks = [
  { label: 'D', threshold: 0 },
  { label: 'C', threshold: 65 },
  { label: 'B', threshold: 135 },
  { label: 'A', threshold: 220 },
  { label: 'S', threshold: 320 },
  { label: 'SS', threshold: 430 },
  { label: 'SSS', threshold: 550 },
] as const;

export function createStyle(onRankUp: (rank: string) => void = () => {}) {
  let meter = 0;
  let score = 0;
  let inactivity = 0;
  let rankIndex = 0;
  let peak = 0;
  const recent: string[] = [];

  function updateRank(celebrate: boolean) {
    const next = ranks.reduce((index, entry, next) => (meter >= entry.threshold ? next : index), 0);
    if (celebrate && next > rankIndex) onRankUp(ranks[next].label);
    rankIndex = next;
    peak = Math.max(peak, next);
  }

  return {
    get meter() {
      return meter;
    },
    get score() {
      return Math.round(score);
    },
    get rank() {
      return ranks[rankIndex].label;
    },
    get peak() {
      return ranks[peak].label;
    },
    get fill() {
      const threshold = ranks[rankIndex].threshold;
      return Math.max(
        0,
        Math.min(1, (meter - threshold) / ((ranks[rankIndex + 1]?.threshold ?? 620) - threshold)),
      );
    },
    award(action: string, value: number) {
      const repeated = recent.filter((entry) => entry === action).length;
      recent.unshift(action);
      if (recent.length > 6) recent.pop();
      const points = value * Math.pow(0.61, repeated);
      meter = Math.min(620, meter + points);
      score += points * (1 + 0.22 * rankIndex);
      inactivity = 0;
      updateRank(true);
      return points;
    },
    restore(points: number, bestRank: string) {
      meter = inactivity = rankIndex = 0;
      score = points;
      peak = Math.max(
        0,
        ranks.findIndex((rank) => rank.label === bestRank),
      );
      recent.length = 0;
    },
    damage() {
      meter *= 0.62;
      recent.length = 0;
      updateRank(false);
    },
    step(dt: number) {
      inactivity += dt;
      if (inactivity > 3 && meter > 0) {
        meter = Math.max(0, meter - dt * (12 + rankIndex * 5));
        updateRank(false);
      }
    },
    reset() {
      meter = score = inactivity = rankIndex = peak = 0;
      recent.length = 0;
    },
  };
}
