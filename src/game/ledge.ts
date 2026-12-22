import { Vector3 } from 'three';
import { clamp } from '../engine/math';
import type { Platform } from './arena-layout';

export function ledgePoints(platform: Platform, normal: Vector3, feet: Vector3, radius: number) {
  const side = Math.abs(normal.x) >= Math.abs(normal.z);
  const outward = side ? new Vector3(Math.sign(normal.x), 0, 0) : new Vector3(0, 0, Math.sign(normal.z));
  const halfDepth = (side ? platform.w : platform.d) / 2;
  const halfSpan = (side ? platform.d : platform.w) / 2;
  const center = side ? platform.z : platform.x;
  const offset = (side ? feet.z : feet.x) - center;
  const handMargin = Math.min(.29, halfSpan * .65);
  const across = clamp(offset, -halfSpan + handMargin, halfSpan - handMargin);
  // Contacts at the end of a wall belong to the next face if this face cannot fit the hands.
  if (Math.abs(across - offset) > .18) return null;
  const edge = side ? new Vector3(platform.x, platform.h, center + across)
    : new Vector3(center + across, platform.h, platform.z);
  edge.addScaledVector(outward, halfDepth);
  return {
    edge,
    outward,
    hang: edge.clone().addScaledVector(outward, radius + .046).add(new Vector3(0, -1.26, 0)),
    top: edge.clone().addScaledVector(outward, -Math.min(radius + .17, halfDepth)),
  };
}
