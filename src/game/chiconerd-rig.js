import {
  Bone,
  Float32BufferAttribute,
  Group,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import { smoothstep } from '../engine/math';

// Rest pivots of the supplied mesh, in the joint order used by the animation controller.
const joints = [
  ['hips', null, [0, 0.36, 0]],
  ['torso', 'hips', [0, 0.42, 0]],
  ['head', 'torso', [0, 0.603, 0.003]],
  ['sL', 'torso', [0.133, 0.528, -0.002]],
  ['eL', 'sL', [0.183, 0.407, 0.006]],
  ['sR', 'torso', [-0.133, 0.528, -0.002]],
  ['eR', 'sR', [-0.183, 0.407, 0.006]],
  ['hpL', 'hips', [0.059, 0.332, 0.005]],
  ['knL', 'hpL', [0.132, 0.168, -0.001]],
  ['hpR', 'hips', [-0.059, 0.332, 0.005]],
  ['knR', 'hpR', [-0.132, 0.168, -0.001]],
  ['hL', 'eL', [0.229, 0.323, 0.013]],
  ['hR', 'eR', [-0.229, 0.323, 0.013]],
];

const elbowZone = (y) => smoothstep((y - 0.382) / 0.056);
const handZone = (y) => smoothstep((y - 0.304) / 0.057);
const kneeZone = (y) => smoothstep((y - 0.123) / 0.094);

// Last triangle of each authored part. Use the topology instead of coordinate cuts so
// overlapping features (lenses, collar, suspenders) stay attached to the intended part.
const parts = [
  [263, 'head'],
  [323, 'torso'],
  [351, 'sR', 'eR', elbowZone],
  [379, 'torso'],
  [407, 'sR', 'eR', elbowZone, 'hR'],
  [435, 'sL', 'eL', elbowZone],
  [463, 'torso'],
  [491, 'sL', 'eL', elbowZone, 'hL'],
  [537, 'torso'],
  [569, 'hips'],
  [609, 'hpR', 'knR', kneeZone],
  [661, 'knR'],
  [701, 'hpL', 'knL', kneeZone],
  [753, 'knL'],
  [871, 'torso'],
  [1221, 'head'],
];

export function bindChicoNerd(source) {
  return bindFigure(source, 'ChicoNerd', joints, parts, 2416);
}

export function bindFigure(source, name, joints, parts, vertexCount) {
  const { geometry } = source;
  const position = geometry?.getAttribute('position');
  const triangles = geometry?.getIndex();
  if (position?.count !== vertexCount || triangles?.count !== (parts.at(-1)[0] + 1) * 3)
    throw new Error(`A malha de ${name} mudou. Revise a ligação com o esqueleto.`);

  const jointIndex = Object.fromEntries(joints.map(([joint], i) => [joint, i]));
  const ids = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  let first = 0;
  for (const [last, upper, lower, amount, hand] of parts) {
    for (let i = first * 3; i < (last + 1) * 3; i++) {
      const vertex = triangles.getX(i);
      const slot = vertex * 4;
      const y = position.getY(vertex);
      const blend = amount ? amount(y) : 1;
      const held = hand ? 1 - handZone(y) : 0;
      ids[slot] = jointIndex[upper];
      ids[slot + 1] = jointIndex[lower ?? upper];
      ids[slot + 2] = jointIndex[hand ?? upper];
      weights[slot] = blend;
      weights[slot + 1] = (1 - blend) * (1 - held);
      weights[slot + 2] = (1 - blend) * held;
    }
    first = last + 1;
  }
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(ids, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));

  const root = new Group();
  root.name = `${name}Rig`;
  const restPositions = joints.map(([, , point]) => new Vector3(...point));
  const bones = joints.map(([name, parent], i) => {
    const bone = new Bone();
    bone.name = name;
    bone.position.copy(restPositions[i]);
    if (parent) bone.position.sub(restPositions[jointIndex[parent]]);
    return bone;
  });
  joints.forEach(([, parent], i) => {
    (parent ? bones[jointIndex[parent]] : root).add(bones[i]);
  });
  const mesh = new SkinnedMesh(geometry, source.material);
  mesh.name = source.name;
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new Skeleton(bones));
  return root;
}
