import type { Vector3 } from 'three';

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function smoothstep(value: number) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

export function lerpAngle(from: number, to: number, weight: number) {
  const turn = Math.PI * 2;
  const difference = ((((to - from + Math.PI) % turn) + turn) % turn) - Math.PI;
  return from + difference * weight;
}

export function approach(velocity: Vector3, x: number, z: number, maxChange: number) {
  const dx = x - velocity.x;
  const dz = z - velocity.z;
  const length = Math.hypot(dx, dz);
  if (length <= maxChange) {
    velocity.x = x;
    velocity.z = z;
  } else {
    velocity.x += (dx / length) * maxChange;
    velocity.z += (dz / length) * maxChange;
  }
}
