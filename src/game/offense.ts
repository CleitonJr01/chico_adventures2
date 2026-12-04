export const offenseTiming = {
  sequenceLimit: 4,
  airLimit: 3,
  rest: 0.34,
  missed: 0.11,
  buffer: 0.23,
  counterRecovery: 0.055,
} as const;

export function createOffense() {
  return { strikes: 0, airStrikes: 0, recovery: 0, closesSequence: false, idle: 0 };
}

type Offense = ReturnType<typeof createOffense>;

export function canAttack(offense: Offense, airborne: boolean) {
  return offense.recovery <= 0 && offense.strikes < offenseTiming.sequenceLimit &&
    (!airborne || offense.airStrikes < offenseTiming.airLimit);
}

export function beginAttack(offense: Offense, airborne: boolean) {
  if (!canAttack(offense, airborne)) return false;
  offense.strikes++;
  if (airborne) offense.airStrikes++;
  offense.idle = 0;
  return true;
}

export function finishAttack(
  offense: Offense, contact: boolean, finisher: boolean, animationLeft: number, afterImpact: number,
) {
  offense.closesSequence = finisher || offense.strikes >= offenseTiming.sequenceLimit;
  const animationRecovery = animationLeft + (contact ? 0 : offenseTiming.missed);
  const endOfSequence = offense.closesSequence ? offenseTiming.rest - afterImpact : 0;
  offense.recovery = Math.max(animationRecovery, endOfSequence);
}

export function openCounterWindow(offense: Offense) {
  offense.recovery = Math.min(offense.recovery, offenseTiming.counterRecovery);
}

export function advanceOffense(offense: Offense, dt: number, attacking: boolean, grounded: boolean) {
  if (grounded) offense.airStrikes = 0;
  if (attacking) return;
  offense.recovery = Math.max(0, offense.recovery - dt);
  offense.idle += dt;
  if (offense.recovery === 0 && (offense.closesSequence || offense.idle >= offenseTiming.rest)) {
    offense.strikes = 0;
    offense.closesSequence = false;
  }
}
