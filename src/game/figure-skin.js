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

const handZone = (y) => smoothstep((y - 0.304) / 0.057);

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
