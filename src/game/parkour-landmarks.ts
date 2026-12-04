import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ChapterArt } from './campaign';

type Point = [number, number, number];
type GeometryBatch = { color: number; glow: boolean; pieces: THREE.BufferGeometry[] };

export function addParkourLandmark(scene: THREE.Scene, landmark: ChapterArt['landmark']) {
  const { kind, at, accent } = landmark;
  const group = new THREE.Group();
  group.name = `parkour-${kind}`;
  group.position.fromArray(at);
  const batches = new Map<string, GeometryBatch>();

  function part(geometry: THREE.BufferGeometry, color: number, glow = false) {
    const key = `${color}:${glow}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { color, glow, pieces: [] };
      batches.set(key, batch);
    }
    if (geometry.index) {
      batch.pieces.push(geometry.toNonIndexed());
      geometry.dispose();
    } else batch.pieces.push(geometry);
  }

  function block(size: Point, position: Point, color: number, glow = false) {
    part(new THREE.BoxGeometry(...size).translate(...position), color, glow);
  }

  function strut(from: Point, to: Point, width: number, color: number, round = false, glow = false) {
    const origin = new THREE.Vector3(...from);
    const tip = new THREE.Vector3(...to);
    const direction = tip.clone().sub(origin);
    const length = direction.length();
    const rotation = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.normalize(),
    );
    const transform = new THREE.Matrix4()
      .makeRotationFromQuaternion(rotation)
      .setPosition(origin.lerp(tip, 0.5));
    const geometry = round
      ? new THREE.CylinderGeometry(width / 2, width / 2, length, 6)
      : new THREE.BoxGeometry(width, length, width);
    part(geometry.applyMatrix4(transform), color, glow);
  }

  function ring(radius: number, tube: number, at: Point, color: number, glow = false, arc = Math.PI * 2) {
    part(new THREE.TorusGeometry(radius, tube, 5, 12, arc).translate(...at), color, glow);
  }

  if (kind === 'crane') {
    const iron = 0x534045;
    const painted = 0xc48451;
    for (const z of [-8.8, 8.8]) {
      block([1.55, 0.32, 1.55], [0, 0.16, z], iron);
      for (const x of [-0.42, 0.42]) {
        strut([x, 0.28, z - 0.44], [x, 16.35, z - 0.44], 0.2, painted);
        strut([x, 0.28, z + 0.44], [x, 16.35, z + 0.44], 0.2, painted);
        for (let index = 0; index < 7; index++) {
          const y = 0.6 + index * 2.2;
          const direction = index % 2 === 0 ? 1 : -1;
          strut([x, y, z + 0.44 * direction], [x, y + 2.12, z - 0.44 * direction], 0.134, iron);
          block([0.17, 0.15, 1.02], [x, y, z], painted);
        }
      }
      block([1.24, 0.2, 1.24], [0, 16.3, z], accent, true);
    }
    for (const x of [-0.85, 0.85]) {
      block([0.26, 0.32, 19.0], [x, 16.35, 0], painted);
      block([0.24, 0.27, 19.0], [x, 18.15, 0], painted);
      for (let z = -8.7; z < 8.7; z += 2.4) {
        strut([x, 16.4, z], [x, 18.12, z + 2.36], 0.17, iron);
      }
    }
    for (const z of [-0.84, 0.84]) {
      block([14.3, 0.38, 0.32], [-5.95, 16.35, z], painted);
      strut([-12.9, 16.45, z], [0.8, 18.18, z], 0.24, iron);
    }
    for (const x of [-11, -8, -5, -2]) block([0.13, 0.17, 1.9], [x, 16.22, 0], accent, true);
    block([2.12, 1.4, 1.65], [-7.8, 15.64, 0.43], 0x784735);
    block([1.78, 0.58, 0.05], [-7.8, 15.81, 1.27], 0x5f9c9d);
    strut([-10.8, 16.25, 0], [-10.8, 12.06, 0], 0.067, 0x322f35, true);
    block([0.76, 0.48, 0.66], [-10.8, 11.81, 0], painted);
    strut([-10.8, 11.65, 0], [-10.8, 11.32, 0.36], 0.16, accent, true);
  } else if (kind === 'pumps') {
    const iron = 0x385b60;
    const painted = 0x68938e;
    block([5.6, 1.1, 3.8], [0, 0.55, 0], iron);
    block([5.46, 5.7, 3.73], [0, 3.95, 0], painted);
    block([5.8, 0.28, 4.0], [0, 6.78, 0], iron);
    ring(1.98, 0.27, [0, 4.45, 2.03], iron);
    ring(1.93, 0.092, [0, 4.45, 2.275], accent, true);
    ring(0.58, 0.23, [0, 4.45, 2.41], 0x9c9d69);
    for (let spoke = 0; spoke < 6; spoke++) {
      const angle = (spoke * Math.PI) / 3;
      strut([0, 4.45, 2.25], [1.64 * Math.cos(angle), 4.45 + 1.64 * Math.sin(angle), 2.35], 0.22, iron);
    }
    for (const x of [-2.38, 2.38]) {
      strut([x, 1.05, 2.07], [x, 6.9, 2.07], 0.3, 0xb79a64, true);
      strut([x, 6.9, 2.07], [x, 7.72, -0.17], 0.3, 0xb79a64, true);
      block([0.56, 0.9, 0.68], [x, 4.33, 2.28], iron);
      block([0.32, 0.48, 0.05], [x, 4.33, 2.63], accent, true);
    }
    for (let n = -2; n <= 2; n++) block([0.62, 0.125, 0.14], [n * 0.86, 1.48, 1.94], 0xac9f72);
  } else if (kind === 'pavilion') {
    const copper = 0xa06c5b;
    const shade = 0x62415f;
    for (const x of [-4.25, 4.25]) {
      for (const z of [-1.2, 1.5]) {
        block([0.38, 0.34, 0.38], [x, 0.17, z], copper);
        strut([x, 0.2, z], [x, 3.95, z], 0.31, shade);
        block([0.42, 0.3, 0.42], [x, 3.15, z], copper);
      }
      strut([x, 2.75, -1.2], [x, 3.94, 1.5], 0.12, copper);
    }
    for (let index = 0; index < 12; index++) {
      const x = -4.42 + index * 0.8;
      const tone = index % 2 ? 0xf5a780 : 0xb45073;
      const pitch = Math.atan2(1.04, 1.87);
      part(new THREE.BoxGeometry(0.8, 0.12, 2.2).rotateX(pitch).translate(x, 4.24, 1.13), tone);
      part(new THREE.BoxGeometry(0.8, 0.12, 2.2).rotateX(-pitch).translate(x, 4.24, -0.74), tone);
      block([0.72, 0.39, 0.12], [x, 3.64, 2.08], tone);
    }
    strut([-4.86, 3.96, 1.96], [4.86, 3.96, 1.96], 0.12, copper);
    ring(0.89, 0.08, [0, 4.28, 2.15], accent, true, Math.PI * 1.68);
    ring(0.62, 0.055, [0.26, 4.42, 2.155], 0xffdda1, true, Math.PI * 1.2);
    for (const x of [-3.1, -1.73, 1.73, 3.1]) {
      strut([x, 3.94, 1.33], [x, 3.02, 1.63], 0.041, shade);
      block([0.28, 0.33, 0.26], [x, 2.9, 1.63], accent, true);
    }
  } else {
    const steel = 0x4d646e;
    const braces = 0x80919e;
    block([5.4, 0.54, 4], [0, 0.27, 0], steel);
    block([4.76, 10.8, 3.54], [0, 5.86, 0], steel);
    block([5.4, 0.45, 4], [0, 11.25, 0], braces);
    for (const x of [-1.87, 1.87]) {
      strut([x, 0.6, 1.82], [x, 12.1, 1.82], 0.41, braces);
      for (let y = 1.2; y <= 10.1; y += 2.0) block([0.39, 0.14, 0.13], [x, y, 2.06], accent, true);
    }
    ring(4.24, 0.29, [0, 14.7, 0.42], steel);
    ring(4.23, 0.116, [0, 14.7, 0.69], accent, true);
    ring(0.86, 0.206, [0, 14.7, 0.87], 0xc29a6b);
    for (let index = 0; index < 6; index++) {
      const angle = (index * Math.PI) / 3;
      const blade = new THREE.Shape()
        .moveTo(0.57, -0.29)
        .lineTo(3.43, -0.66)
        .lineTo(3.72, 0.11)
        .lineTo(1.14, 0.52)
        .lineTo(0.57, -0.29);
      part(new THREE.ShapeGeometry(blade).rotateZ(angle).translate(0, 14.7, 0.56), 0x8eadc7);
    }
    strut([0, 14.7, -0.46], [0, 14.7, 1.16], 0.91, 0x354552, true);
    block([0.47, 0.26, 0.47], [0, 19.14, 0.24], 0xff9777, true);
  }

  for (const { color, glow, pieces } of batches.values()) {
    const geometry = mergeGeometries(pieces)!;
    for (const piece of pieces) piece.dispose();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color,
        emissive: glow ? color : 0,
        emissiveIntensity: 0.85,
        metalness: 0.08,
        roughness: 0.92,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
    );
    mesh.castShadow = !glow;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  scene.add(group);
}
