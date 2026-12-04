export const FIXED_STEP = 1 / 60;
const MAX_STEPS = 5;

export function startFrameLoop(
  step: (dt: number) => void,
  render: (dt: number, alpha: number, now: number) => void,
) {
  let last = performance.now();
  let pending = 0;
  let frameId: number;
  let stopped = false;

  function frame(now: number) {
    const elapsed = Math.min(Math.max(0, (now - last) / 1000), MAX_STEPS * FIXED_STEP);
    last = now;
    pending += elapsed;
    while (pending >= FIXED_STEP) {
      step(FIXED_STEP);
      pending -= FIXED_STEP;
    }
    if (stopped) return;
    render(elapsed, pending / FIXED_STEP, now);
    frameId = requestAnimationFrame(frame);
  }

  frameId = requestAnimationFrame(frame);
  return () => {
    stopped = true;
    cancelAnimationFrame(frameId);
  };
}
