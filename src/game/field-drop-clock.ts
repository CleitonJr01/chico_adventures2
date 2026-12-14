export const fieldDropTiming = { first: 15, interval: 60, lifetime: 150, batch: 2, notice: 9 } as const;

export function createFieldDropClock() {
  let remaining: number = fieldDropTiming.first;
  return (dt: number) => {
    remaining -= dt;
    if (remaining > 1e-6) return false;
    remaining += fieldDropTiming.interval;
    return true;
  };
}
