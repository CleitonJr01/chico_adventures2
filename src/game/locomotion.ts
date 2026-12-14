import type { Vector3 } from 'three';
import { approach, lerpAngle } from '../engine/math';
import { movement } from './movement';

export function steerMomentum(
  velocity: Vector3,
  input: Vector3 | null,
  targetSpeed: number,
  grounded: boolean,
  carry: boolean,
  dt: number,
) {
  const run = movement.run;
  if (!input) {
    approach(velocity, 0, 0, (grounded && !carry ? run.braking : run.airBraking) * dt);
    return false;
  }
  const speed = Math.hypot(velocity.x, velocity.z);
  const stick = Math.min(1, Math.hypot(input.x, input.z));
  const direction = Math.atan2(input.x, input.z);
  const current = speed > 0.08 ? Math.atan2(velocity.x, velocity.z) : direction;
  const turn = lerpAngle(current, direction, 1) - current;
  const reversing = grounded && !carry && speed > 4 && Math.cos(turn) < -run.quickTurn;
  if (reversing) {
    approach(
      velocity,
      Math.sin(direction) * targetSpeed * stick,
      Math.cos(direction) * targetSpeed * stick,
      run.quickTurnAcceleration * dt,
    );
    return true;
  }
  const angle = current + turn * (1 - Math.exp(-(grounded ? run.groundedTurn : run.airTurn) * dt));
  const top = targetSpeed * stick;
  const rate =
    speed <= top
      ? grounded
        ? run.acceleration
        : run.air
      : carry || !grounded
        ? run.airBraking
        : run.braking;
  const nextSpeed = speed + Math.sign(top - speed) * Math.min(rate * dt, Math.abs(top - speed));
  velocity.x = Math.sin(angle) * nextSpeed;
  velocity.z = Math.cos(angle) * nextSpeed;
  return false;
}

export function movementState(actor: {
  st: string;
  grounded: boolean;
  vel: Vector3;
  gesture: string | null;
  takeoff: number;
  landing: number;
}) {
  const moves: Record<string, string> = {
    slide: 'Sliding',
    roll: 'Landing',
    wall: 'WallRunning',
    hang: 'LedgeGrab',
    climb: 'Climbing',
    vault: 'Vaulting',
    mantle: 'Mantling',
    grind: 'Grinding',
    dash: 'Dashing',
    dodge: 'Dodging',
  };
  if (moves[actor.st]) return moves[actor.st];
  if (!actor.grounded) {
    if (actor.gesture === 'wall-jump' && actor.takeoff > 0.08) return 'WallJumping';
    return actor.vel.y > 0 ? 'Jumping' : 'Falling';
  }
  if (actor.landing > 0.08) return 'Landing';
  const speed = Math.hypot(actor.vel.x, actor.vel.z);
  return speed < 0.35 ? 'Idle' : speed <= movement.run.walk + 0.45 ? 'Walking' : 'Running';
}
