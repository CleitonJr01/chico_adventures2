import { LineCurve3, QuadraticBezierCurve3, Vector3 } from 'three';
import type { Rail } from './arena-layout';

export function railPath({ start, end, sag }: Rail) {
  const from = new Vector3(...start);
  const to = new Vector3(...end);
  const chord = to.clone().sub(from);
  const middle = from.clone().lerp(to, 0.5);
  middle.y -= 2 * (sag ?? 0);
  const curve = sag ? new QuadraticBezierCurve3(from, middle, to) : new LineCurve3(from, to);
  const lengths = curve.getLengths();
  const length = lengths[lengths.length - 1];
  function progressAt(t: number) {
    if (!sag || t >= 1) return t;
    const sample = t * (lengths.length - 1);
    const index = Math.floor(sample);
    return (lengths[index] + (lengths[index + 1] - lengths[index]) * (sample - index)) / length;
  }
  return { from, chord, curve, length, cable: Boolean(sag), progressAt };
}
