import * as THREE from 'three';
import type { ChapterArt } from './campaign';

type Ring = [length: number, width: number, bottom: number, top: number, shoulder: number];
function bodyshell(sections: Ring[], roofChop: number, material: THREE.Material) {
  const meshVertices: number[] = [];
  const surface = (a: number[], b: number[], c: number[], d: number[]) =>
    meshVertices.push(...a, ...b, ...c, ...a, ...c, ...d);
  const contours = sections.map(([z, half, bottom, top, shoulder]) => [
    [-half * 0.75, bottom, z],
    [half * 0.75, bottom, z],
    [half, bottom + 0.22, z],
    [half, shoulder, z],
    [half * roofChop, top, z],
    [-half * roofChop, top, z],
    [-half, shoulder, z],
    [-half, bottom + 0.22, z],
  ]);
  for (let index = 1; index < contours.length; index++) {
    const first = contours[index - 1],
      second = contours[index];
    for (let i = 0; i < first.length; i++) {
      const j = (i + 1) % first.length;
      surface(first[i], second[i], second[j], first[j]);
    }
  }
  for (const [rowIndex, contour] of [
    [0, contours[0]],
    [1, contours.at(-1)!],
  ] as const) {
    const mid = [0, (contour[0][1] + contour[4][1]) * 0.5, contour[0][2]];
    for (let i = 0; i < contour.length; i++) {
      const next = (i + 1) % contour.length;
      if (rowIndex) meshVertices.push(...mid, ...contour[i], ...contour[next]);
      else meshVertices.push(...mid, ...contour[next], ...contour[i]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(meshVertices, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function addStreetProps(scene: THREE.Scene, props: ChapterArt['props']) {
  const mats = new Map<number, THREE.MeshStandardMaterial>();
  const finish = (color: number, emissive = 0) => {
    let material = mats.get(color);
    if (!material) {
      material = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.88,
        emissive,
        emissiveIntensity: 0.65,
        side: THREE.DoubleSide,
      });
      mats.set(color, material);
    }
    return material;
  };
  const block = (
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: number,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), finish(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const conduit = (parent: THREE.Group, points: THREE.Vector3[], radius: number, color: number) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(10, points.length * 4), radius, 6, false),
      finish(color),
    );
    parent.add(mesh);
    return mesh;
  };
  const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  for (const prop of props) {
    const group = new THREE.Group();
    group.position.fromArray(prop.at);
    group.rotation.y = prop.yaw ?? 0;
    if (prop.kind === 'arch') {
      const arch = (x: number) => point(x, x > 4.7 || x < -4.7 ? 3.95 : 6.21 - 0.087 * x * x, 0);
      for (const blend of [-1, 1]) {
        const path = [
          point(-5.5, 0, blend * 0.31),
          point(-5.5, 3.6, blend * 0.31),
          arch(-3.5),
          arch(0),
          arch(3.5),
          point(5.5, 3.6, blend * 0.31),
          point(5.5, 0, blend * 0.31),
        ];
        conduit(group, path, 0.28, 0x515e5e);
        conduit(
          group,
          path.map((v) => point(v.x, v.y + 0.05, v.z + blend * 0.15)),
          0.046,
          0xc7b486,
        );
      }
      for (const x of [-4.7, 0, 4.7]) {
        const y = x === 0 ? 6 : 3.55;
        block(group, 1.03, 0.13, 0.73, x, y, 0.06, 0x244954);
        block(group, 0.8, 0.15, 0.52, x, y - 0.095, 0.06, 0x93e2c7).material = finish(0x93e2c7, 0x93e2c7);
      }
    } else if (prop.kind === 'reactor') {
      group.add(
        bodyshell(
          [
            [-1.15, 1.38, 0.11, 3.1, 2.73],
            [-0.76, 1.58, 0.03, 4.5, 3.4],
            [0.78, 1.58, 0.03, 4.5, 3.4],
            [1.17, 1.35, 0.11, 3.06, 2.71],
          ],
          0.63,
          finish(0x566082),
        ),
      );
      for (const x of [-0.94, 0, 0.94]) {
        block(group, 0.2, 2.22, 0.1, x, 1.78, 1.18, 0x78d6e0).material = finish(0x78d6e0, 0x78d6e0);
        conduit(
          group,
          [point(x, 3.37, 0.55), point(x, 4.58, 0.5), point(x, 5.02, -0.1), point(x, 5, -1.36)],
          0.082,
          0xd0a98d,
        );
      }
      for (let i = 0; i < 6; i++) block(group, 2.06, 0.067, 0.19, 0, 0.46 + i * 0.19, 1.23, 0x2d425d);
    } else if (prop.kind === 'train') {
      group.add(
        bodyshell(
          [
            [-6, 1.31, 0.4, 2.62, 2.32],
            [-5.76, 1.47, 0.35, 2.92, 2.42],
            [3.8, 1.47, 0.35, 2.92, 2.42],
            [4.78, 1.36, 0.39, 2.69, 2.31],
            [5.23, 1.04, 0.52, 2.48, 2.15],
          ],
          0.77,
          finish(0x52767c),
        ),
      );
      for (let i = 0; i < 6; i++)
        for (const side of [-1, 1]) {
          const z = -5.46 + i * 1.49;
          block(group, 0.03, 0.63, 1.12, side * 1.48, 1.79, z, 0x182b36);
          block(group, 0.041, 0.09, 1.1, side * 1.49, 2.08, z, 0x8499a0);
          block(group, 0.046, 0.11, 1.23, side * 1.492, 1.27, z, 0xeaa953);
          block(group, 0.04, 0.38, 0.06, side * 1.5, 1.72, z + 0.27, 0x74858d);
        }
      block(group, 1.66, 0.48, 0.03, 0, 1.85, 5.19, 0x283e4b);
      for (const x of [-0.72, 0.72])
        block(group, 0.25, 0.22, 0.08, x, 0.73, 5.23, 0x9addbd).material = finish(0x9addbd, 0x9addbd);
      for (const x of [-0.92, 0.92])
        conduit(group, [point(x, 2.86, -5), point(x, 2.96, -2), point(x, 2.94, 3.75)], 0.053, 0xcab579);
    } else if (prop.kind === 'duct') {
      group.add(
        bodyshell(
          [
            [-1.75, 0.62, 0.1, 1.8, 1.54],
            [-1.25, 0.78, 0, 2.25, 2.03],
            [1.2, 0.78, 0, 2.25, 2.03],
            [1.7, 0.62, 0.1, 1.8, 1.54],
          ],
          0.75,
          finish(0x4b7171),
        ),
      );
      for (let i = 0; i < 7; i++) block(group, 0.03, 0.12, 2.2, 0.792, 0.44 + i * 0.19, 0, 0x203944);
      for (const offset of [-0.45, 0.45])
        conduit(
          group,
          [
            point(offset, 1.94, -1),
            point(offset, 2.81, -0.95),
            point(offset, 3.3, 0.2),
            point(offset, 3.33, 1.7),
          ],
          0.16,
          0x9a835d,
        );
    } else if (prop.kind === 'stall') {
      for (const x of [-1.08, 1.08])
        for (const z of [-0.72, 0.72])
          conduit(group, [point(x, 0, z), point(x, 1.36, z), point(x * 0.91, 2.34, z)], 0.045, 0xb78e75);
      for (let i = 0; i < 5; i++) {
        const strip = bodyshell(
          [
            [-0.99, 0.21, 2.28, 2.38, 2.36],
            [-0.5, 0.21, 2.59, 2.67, 2.64],
            [0.49, 0.21, 2.49, 2.56, 2.54],
            [1.0, 0.21, 2.28, 2.34, 2.32],
          ],
          1,
          finish(i % 2 === 0 ? 0xbc627c : 0xefb381),
        );
        strip.position.x = (i - 2) * 0.425;
        group.add(strip);
      }
      const stand = bodyshell(
        [
          [-0.68, 1.02, 0.35, 1.31, 1.21],
          [0.7, 1.02, 0.35, 1.31, 1.21],
        ],
        0.94,
        finish(0x685373),
      );
      group.add(stand);
      for (const x of [-0.62, -0.19, 0.28, 0.72])
        group.add(
          bodyshell(
            [
              [-0.2, 0.14, 1.31, 1.55, 1.5],
              [0.23, 0.14, 1.31, 1.55, 1.5],
            ],
            0.8,
            finish(0xcc936e),
          ).translateX(x),
        );
    } else if (prop.kind === 'transformer') {
      group.add(
        bodyshell(
          [
            [-0.63, 0.62, 0.12, 1.77, 1.56],
            [0.68, 0.7, 0, 2.25, 1.92],
            [1.0, 0.55, 0.11, 1.93, 1.65],
          ],
          0.89,
          finish(0x615f61),
        ),
      );
      for (const x of [-0.36, 0, 0.36]) {
        conduit(
          group,
          [point(x, 2, 0.5), point(x, 2.66, 0.56), point(x, 2.8, 0.98), point(x, 2.82, 1.38)],
          0.053,
          0xdbad7e,
        );
        for (let i = 0; i < 5; i++) block(group, 0.19, 0.05, 0.055, x, 1.3 - i * 0.14, 1.015, 0x283b42);
      }
      block(group, 0.49, 0.11, 0.06, 0, 1.61, 1.02, 0x9aefcf).material = finish(0x9aefcf, 0x9aefcf);
    } else {
      group.add(
        bodyshell(
          [
            [-0.53, 0.49, 0.04, 0.49, 0.42],
            [-0.38, 0.67, 0.04, 0.52, 0.41],
            [0.4, 0.67, 0.04, 0.52, 0.41],
            [0.54, 0.48, 0.04, 0.49, 0.42],
          ],
          0.97,
          finish(0xa77c64),
        ),
      );
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const x = Math.sin(a) * 0.33,
          z = Math.cos(a) * 0.31;
        conduit(
          group,
          [
            point(0, 0.45, 0),
            point(x * 0.7, 0.84 + (i % 3) * 0.12, z * 0.7),
            point(x * 1.9, 1.22 + (i % 2) * 0.21, z * 1.6),
          ],
          0.028,
          0x435b4b,
        );
        const leaf = bodyshell(
          [
            [-0.32, 0.022, 0.99, 1.02, 1.01],
            [-0.1, 0.17, 1.1, 1.29, 1.21],
            [0.22, 0.11, 1.2, 1.3, 1.24],
            [0.39, 0.015, 1.22, 1.24, 1.235],
          ],
          0.77,
          finish(i % 2 === 0 ? 0x71af88 : 0x4c896e),
        );
        leaf.position.set(x, 0.05, z);
        leaf.rotation.y = a;
        group.add(leaf);
      }
    }
    scene.add(group);
  }
}
