import { smoothstep } from '../engine/math';
import { bindFigure } from './chiconerd-rig';

const joints = [
  ['hips', null, [0, 0.36, 0]],
  ['torso', 'hips', [0, 0.44, 0]],
  ['head', 'torso', [0, 0.652, 0.018]],
  ['sL', 'torso', [0.144, 0.583, -0.002]],
  ['eL', 'sL', [0.195, 0.473, -0.003]],
  ['sR', 'torso', [-0.144, 0.583, -0.002]],
  ['eR', 'sR', [-0.195, 0.473, -0.003]],
  ['hpL', 'hips', [0.077, 0.34, -0.007]],
  ['knL', 'hpL', [0.105, 0.168, -0.012]],
  ['hpR', 'hips', [-0.077, 0.34, -0.007]],
  ['knR', 'hpR', [-0.105, 0.168, -0.012]],
  ['hL', 'eL', [0.219, 0.386, 0.012]],
  ['hR', 'eR', [-0.219, 0.386, 0.012]],
];

const sleeve = (y) => smoothstep((y - 0.44) / 0.071);
const trouser = (y) => smoothstep((y - 0.12) / 0.102);

// The overlay pieces of the supplied model (glasses, lapels and chain) follow their parent parts.
const parts = [
  [91, 'head'], [119, 'torso'], [573, 'head'], [753, 'torso'],
  [797, 'sR', 'eR', sleeve], [841, 'hR'], [900, 'torso'],
  [944, 'sL', 'eL', sleeve], [988, 'hL'], [994, 'torso'], [1038, 'hips'],
  [1090, 'hpR', 'knR', trouser], [1166, 'knR'],
  [1218, 'hpL', 'knL', trouser], [1294, 'knL'], [1724, 'torso'],
];

export function bindLevi(source) {
  return bindFigure(source, 'Levi Feras', joints, parts, 3251);
}
