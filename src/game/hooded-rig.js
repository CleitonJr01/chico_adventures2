import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const outfits = {
  pursuer: { hood: 0xb52a35, lining: 0x792232, scarf: 0xff8a3d, glove: 0xd9503c, eyes: 0xfff2a8 },
  guard: { hood: 0x93522d, lining: 0x674129, scarf: 0xe1a651, glove: 0x9d6940, eyes: 0xffeac3 },
  gunner: { hood: 0x3f678c, lining: 0x2a3f69, scarf: 0x70bded, glove: 0x4c82aa, eyes: 0xc8fbff },
};

export const hoodedKinds = Object.keys(outfits);

export function createHoodedSource(kind) {
  const outfit = outfits[kind];
  const root = new THREE.Group();
  root.name = kind;
  const bones = [];

  function joint(name, parent, x, y, z) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    bone.userData.index = bones.length;
    bones.push(bone);
    parent.add(bone);
    return bone;
  }

  const hips = joint('hips', root, 0, 0.64, 0);
  const torso = joint('torso', hips, 0, 0.08, 0);
  const head = joint('head', torso, 0, 0.5, 0);
  const sL = joint('sL', torso, 0.32, 0.38, 0);
  const eL = joint('eL', sL, 0, -0.22, 0);
  const sR = joint('sR', torso, -0.32, 0.38, 0);
  const eR = joint('eR', sR, 0, -0.22, 0);
  const hpL = joint('hpL', hips, 0.14, -0.05, 0);
  const knL = joint('knL', hpL, 0, -0.2, 0);
  const hpR = joint('hpR', hips, -0.14, -0.05, 0);
  const knR = joint('knR', hpR, 0, -0.2, 0);
  const handL = joint('hL', eL, 0, -0.28, 0);
  const handR = joint('hR', eR, 0, -0.28, 0);
  const tail = joint('tail', torso, 0, 0.48, -0.28);
  root.updateMatrixWorld(true);

  const cloth = [];
  const glow = [];
  const local = new THREE.Object3D();
  const world = new THREE.Matrix4();
  const color = new THREE.Color();

  function piece(bone, geometry, hex, position, { rotation, scale, light = false } = {}) {
    local.position.fromArray(position);
    local.rotation.fromArray(rotation ?? [0, 0, 0]);
    local.scale.fromArray(scale ?? [1, 1, 1]);
    local.updateMatrix();
    geometry.applyMatrix4(world.multiplyMatrices(bone.matrixWorld, local.matrix));

    const count = geometry.attributes.position.count;
    const indices = new Uint16Array(count * 4);
    const weights = new Float32Array(count * 4);
    const colors = new Float32Array(count * 3);
    color.setHex(hex);
    for (let i = 0; i < count; i++) {
      indices[i * 4] = bone.userData.index;
      weights[i * 4] = 1;
      color.toArray(colors, i * 3);
    }
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (light ? glow : cloth).push(geometry);
  }

  const sphere = (radius, width = 7, height = 5) => new THREE.SphereGeometry(radius, width, height);
  const cone = (radius, height, sides = 6, open = false) =>
    new THREE.ConeGeometry(radius, height, sides, 1, open);
  const cuff = (radius, length) => new THREE.CylinderGeometry(radius, radius, length, 6);
  const coat = kind === 'guard' ? 0x28212b : 0x1c0f18;
  const dark = 0x15101c;

  // A máscara preta, o capuz afilado e o cachecol vêm da silhueta da arena original.
  piece(hips, sphere(0.24), coat, [0, 0, 0], { scale: [1, 0.8, 0.9] });
  piece(torso, sphere(0.3), coat, [0, 0.24, 0], { scale: [kind === 'guard' ? 1.19 : 1, 1.1, 0.9] });
  piece(head, sphere(0.46, 8, 6), dark, [0, 0.42, 0]);
  piece(head, new THREE.SphereGeometry(0.64, 7, 5, 0, Math.PI * 2, 0, 2.05), outfit.hood, [0, 0.5, -0.08], {
    rotation: [-0.8, 0, 0],
  });
  piece(head, cone(0.42, 0.75), outfit.hood, [0, 1.25, -0.5], { rotation: [-0.5, 0, 0] });
  piece(head, cone(0.2, 0.6, 5), outfit.hood, [0, 1.7, -0.85], { rotation: [-1.2, 0, 0] });
  piece(head, new THREE.TorusGeometry(0.45, 0.037, 4, 9), outfit.lining, [0, 0.46, 0.26]);
  for (const side of [-1, 1]) {
    piece(head, cone(0.09, kind === 'guard' ? 0.42 : 0.34, 4), 0xffd9a0, [side * 0.55, 0.95, -0.1], {
      rotation: [0, 0, -side * 0.7],
    });
    piece(head, sphere(0.1, 6, 4), outfit.eyes, [side * 0.17, 0.4, 0.43], {
      scale: [1, kind === 'gunner' ? 0.82 : 1.5, 0.3],
      light: true,
    });
  }
  piece(torso, cone(0.44, 0.3, 6, true), outfit.scarf, [0, 0.5, 0], { rotation: [Math.PI, 0, 0] });
  piece(torso, cone(0.2, 0.42, 3), outfit.scarf, [0, 0.3, 0.28], { rotation: [Math.PI + 0.35, 0, 0] });
  piece(tail, cone(0.15, 0.55, 3), outfit.scarf, [0, 0, -0.28], { rotation: [-Math.PI / 2, 0, 0] });
  for (const [shoulder, elbow, hand] of [
    [sL, eL, handL],
    [sR, eR, handR],
  ]) {
    piece(shoulder, new THREE.CylinderGeometry(0.065, 0.055, 0.22, 5), coat, [0, -0.11, 0]);
    piece(elbow, new THREE.CylinderGeometry(0.065, 0.055, 0.2, 5), coat, [0, -0.1, 0]);
    piece(elbow, cuff(kind === 'guard' ? 0.15 : 0.105, 0.11), outfit.lining, [0, -0.19, 0]);
    piece(hand, sphere(0.2, 6, 4), outfit.glove, [0, -0.02, 0], { scale: [1, 0.9, 1] });
  }
  for (const [hip, knee] of [
    [hpL, knL],
    [hpR, knR],
  ]) {
    piece(hip, cuff(0.065, 0.2), coat, [0, -0.1, 0]);
    piece(knee, cuff(0.055, 0.2), coat, [0, -0.1, 0]);
    piece(knee, sphere(0.22, 6, 4), outfit.glove, [0, -0.26, 0.07], { scale: [1.05, 0.62, 1.45] });
  }
  if (kind === 'gunner') {
    piece(handR, cuff(0.15, 0.15), outfit.lining, [0, 0.16, 0.055]);
    piece(handR, sphere(0.07, 6, 4), outfit.eyes, [0, 0.16, 0.19], { light: true });
  }

  const surface = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.96,
    side: THREE.DoubleSide,
  });
  const lights = new THREE.MeshBasicMaterial({ vertexColors: true });
  const geometry = mergeGeometries([mergeGeometries(cloth), mergeGeometries(glow)], true);
  const mesh = new THREE.SkinnedMesh(geometry, [surface, lights]);
  mesh.name = `${kind}_hooded`;
  root.add(mesh);
  mesh.bind(new THREE.Skeleton(bones));
  return root;
}
