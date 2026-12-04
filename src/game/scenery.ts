import * as THREE from 'three';
import type { ArenaLayout } from './arena-layout';
import type { ChapterArt } from './campaign';
import { addStreetProps } from './street-props';
import { addParkourLandmark } from './parkour-landmarks';
import { JUMP_PAD_RADIUS } from './physics';

const WALL_COLORS = [0x485a63, 0x303d50, 0x856447, 0x3d5a60, 0x655863, 0x794435, 0x465569, 0x56616a];
const TRIMS = [0x90aaad, 0x5b748e, 0xe5a648, 0x78bdad, 0xb288a1, 0xd67a49, 0x728fa5, 0x849eaa];
function noise(x: number, y: number) {
  const value = Math.sin(x * 128.13 + y * 489.11) * 34108.684;
  return value - Math.floor(value);
}

function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestMipmapLinearFilter;
  return map;
}

function groundTexture(side: number) {
  const map = texture(256, 256, (ctx) => {
    ctx.fillStyle = '#344048';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const n = noise(x, y),
          grey = 65 + Math.floor(n * 30);
        ctx.fillStyle = `rgba(${grey - 20},${grey},${grey + 5},.36)`;
        ctx.fillRect(x * 2, y * 2, 2, 2);
      }
    ctx.strokeStyle = '#29343a';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeStyle = '#526069';
    ctx.lineWidth = 1;
    ctx.strokeRect(2, 2, 252, 252);
    for (let i = 0; i < 25; i++) {
      ctx.fillStyle = i % 3 ? '#29353a88' : '#69777955';
      ctx.fillRect(noise(i, 2) * 250, noise(i, 3) * 250, 6 + noise(i, 4) * 39, 1 + noise(i, 5) * 3);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.setScalar(side / 8.2);
  return map;
}

function label(text: string, sub: string, accent: string) {
  return texture(512, 128, (ctx) => {
    ctx.fillStyle = '#142027';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 14, 128);
    ctx.fillRect(30, 100, 448, 3);
    ctx.font = 'bold 46px monospace';
    ctx.fillStyle = '#eee4cc';
    ctx.fillText(text, 29, 64, 450);
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = accent;
    ctx.fillText(sub, 31, 87, 444);
    ctx.fillStyle = '#bac4aa';
    ctx.fillRect(463, 27, 16, 6);
    ctx.fillRect(463, 40, 16, 6);
  });
}

function graffiti() {
  return texture(512, 256, (ctx) => {
    ctx.translate(35, 30);
    ctx.rotate(-0.11);
    ctx.font = 'italic bold 118px sans-serif';
    ctx.lineWidth = 15;
    ctx.strokeStyle = '#17232e';
    ctx.strokeText('VIVO', 4, 133);
    ctx.fillStyle = '#e07491';
    ctx.fillText('VIVO', 4, 133);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f4c17a';
    ctx.strokeText('VIVO', 4, 126);
    ctx.fillStyle = '#61cdb3';
    ctx.beginPath();
    ctx.moveTo(0, 160);
    ctx.lineTo(420, 138);
    ctx.lineTo(305, 174);
    ctx.lineTo(401, 175);
    ctx.lineTo(34, 190);
    ctx.fill();
  });
}

export function createScenery(layout: ArenaLayout, art?: ChapterArt) {
  const scene = new THREE.Scene();
  const horizon = layout.radius + 130;
  scene.fog = new THREE.FogExp2(art?.fog ?? 0x566c78, 0.0075);

  const skyMap = texture(1024, 512, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, art?.sky[0] ?? '#121c30');
    gradient.addColorStop(0.42, art?.sky[1] ?? '#4e6574');
    gradient.addColorStop(0.61, art?.sky[2] ?? '#83766d');
    gradient.addColorStop(1, art?.sky[3] ?? '#313e47');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#aeb8b410' : '#152b3e18';
      ctx.fillRect(
        noise(i, 12) * 1024,
        155 + noise(i, 13) * 148,
        8 + noise(i, 18) * 146,
        1 + noise(i, 20) * 7,
      );
    }
  });
  skyMap.magFilter = THREE.LinearFilter;
  skyMap.minFilter = THREE.LinearMipmapLinearFilter;
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(horizon, 32, 16),
      new THREE.MeshBasicMaterial({ map: skyMap, side: THREE.BackSide, fog: false }),
    ),
  );

  const sunDisk = new THREE.Mesh(
    new THREE.CircleGeometry(11, 36),
    new THREE.MeshBasicMaterial({ color: 0xf9c285, fog: false }),
  );
  const skyScale = horizon / 195;
  sunDisk.position.set(-34, 29, -140).multiplyScalar(skyScale);
  sunDisk.scale.setScalar(skyScale);
  sunDisk.lookAt(0, 2, 0);
  if (!art || art.light !== 0xb5f0c9) scene.add(sunDisk);

  scene.add(new THREE.HemisphereLight(0xd0edf6, art?.fill ?? 0x6a4455, 1.85));
  const sun = new THREE.DirectionalLight(art?.light ?? 0xffc890, 2.15);
  sun.position.set(-19, 35, -13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.035;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 95 });
  scene.add(sun, sun.target);

  const side = (layout.radius + 12) * 2;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(side, side),
    new THREE.MeshStandardMaterial({ map: groundTexture(side), roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const groups = new Map<
    string,
    { color: number; emissive: boolean; shadow: boolean; matrices: THREE.Matrix4[] }
  >();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const object = new THREE.Object3D();
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    shadow = true,
    emissive = false,
    rz = 0,
  ) {
    const tile = `${Math.floor((x + 32) / 64)}/${Math.floor((z + 32) / 64)}`;
    const key = `${tile}/${color}/${shadow}/${emissive}`;
    let group = groups.get(key);
    if (!group) {
      group = { color, emissive, shadow, matrices: [] };
      groups.set(key, group);
    }
    object.position.set(x, y, z);
    object.scale.set(w, h, d);
    object.rotation.z = rz;
    object.updateMatrix();
    group.matrices.push(object.matrix.clone());
  }

  for (let i = 0; i < 82; i++) {
    const angle = (i / 82) * Math.PI * 2;
    const r = layout.radius + 16 + noise(i, 70) * 32;
    const height = 7 + Math.pow(noise(i, 18), 1.8) * 43;
    const x = Math.cos(angle) * r,
      z = Math.sin(angle) * r;
    const color = i % 2 ? 0x314252 : 0x3b4f60;
    box(x, height / 2 - 1, z, 3 + noise(i, 4) * 5, height, 3.8, color, false);
    if (i % 5 === 0) {
      box(x, height, z, 1.4, 2, 1.2, color, false);
      box(x, height + 1.3, z, 0.16, 0.4, 0.16, 0xff7e75, false, true);
    }
  }

  for (const { x, z, w, d, h, zone, base = 0, hidden, parkour } of layout.platforms) {
    if (hidden) continue;
    const color = WALL_COLORS[zone] ?? WALL_COLORS[0],
      trim = TRIMS[zone] ?? TRIMS[0];
    const height = h - base;
    box(x, base + (height - 0.13) / 2, z, w, height - 0.13, d, color);
    box(x, h - 0.065, z, w + 0.14, 0.13, d + 0.14, trim);
    if (!base && w >= 8 && d >= 7 && Math.hypot(x, z) > 50) {
      // Sidewalks give the new blocks a readable footprint without affecting traversal.
      box(x, 0.008, z, w + 2.4, 0.018, d + 2.4, 0x485255, false);
      for (const edge of [-1, 1]) {
        box(x, 0.02, z + edge * (d / 2 + 1.15), w + 2.4, 0.024, 0.12, 0x67716d, false);
        box(x + edge * (w / 2 + 1.15), 0.02, z, 0.12, 0.024, d + 2.4, 0x67716d, false);
      }
    }
    if (parkour && art) {
      const accent = art.landmark.accent;
      for (const sign of [-1, 1]) {
        const edge = z + sign * (d / 2 - 0.31);
        box(x, h + 0.029, edge, w * 0.86, 0.015, 0.16, 0x2d2835, false);
        for (let j = 0; j < 3; j++) {
          const px = x + w * (j - 1) * 0.28;
          box(px, h + 0.041, edge, w * 0.19, 0.008, 0.105, accent, false, true);
        }
        if (zone === 5 && d > 16) {
          // Tall, highlighted faces identify the runnable corridor from below.
          for (let offset = -d / 2 + 2; offset < d / 2; offset += 3.8) {
            box(
              x + sign * (w / 2 + 0.045),
              height * 0.28,
              z + offset,
              0.055,
              1.95,
              0.22,
              accent,
              false,
              true,
            );
          }
        }
      }
    }
    if (base > 0) {
      // Painted panels and markings lie flush with the walkable deck.
      box(x, h + 0.003, z, w - 0.16, 0.009, d - 0.16, color, true);
      for (let offset = -d / 2 + 0.65; offset < d / 2 - 0.45; offset += 1.35) {
        box(x, h + 0.013, z + offset, w - 0.36, 0.006, 0.035, 0x2c3e46, false);
        for (const direction of [-1, 1]) {
          box(
            x + direction * (w / 2 - 0.28),
            h + 0.013,
            z + offset + 0.22,
            0.11,
            0.006,
            0.36,
            0xc59c61,
            false,
          );
        }
      }
    }
    if (height < 2.5) {
      for (let i = -w / 2 + 0.3; i < w / 2; i += 0.48)
        box(x + i, h - 0.25, z + d / 2 + 0.02, 0.16, 0.31, 0.03, 0xe3ad55, false, false, -0.5);
      continue;
    }
    for (const sign of [-1, 1]) {
      box(x + sign * (w / 2 - 0.36), height / 2, z + d / 2 + 0.1, 0.46, height, 0.24, 0x344650);
      box(x + sign * (w / 2 - 0.36), height / 2, z - d / 2 - 0.1, 0.46, height, 0.24, 0x344650);
    }
    for (let row = 2.1; row < h - 0.9; row += 2.35) {
      box(x, row - 0.39, z + d / 2 + 0.1, w, 0.13, 0.24, trim, false);
      for (let dx = -w / 2 + 1.08; dx <= w / 2 - 0.8; dx += 1.43) {
        const lit = noise(x * 11 + dx, row + z) > 0.68;
        box(x + dx, row, z + d / 2 + 0.02, 0.91, 0.62, 0.035, 0x24343c, false);
        box(x + dx, row + 0.04, z + d / 2 + 0.05, 0.61, 0.32, 0.035, lit ? 0xf0ad53 : 0x4c696e, false, lit);
        box(x + dx, row, z - d / 2 - 0.02, 0.84, 0.53, 0.035, 0x293d47, false);
      }
    }
    for (const sign of [-1, 1]) {
      const edge = x + sign * (w / 2 + 0.045);
      for (let t = -d / 2 + 1.7; t < d / 2 - 0.8; t += 2.65) {
        box(edge, h * 0.51, z + t, 0.12, h * 0.88, 0.16, 0x384d57, false);
        if (h < 6 || (zone === 1 && Math.abs(x) > 23)) continue;
        const lit = noise(t + x, z + sign) > 0.61;
        box(edge, h - 1.44, z + t + 0.82, 0.09, 1.04, 1.23, 0x2a3943, false);
        box(
          edge + sign * 0.05,
          h - 1.37,
          z + t + 0.82,
          0.035,
          0.62,
          0.93,
          lit ? 0xd19b60 : 0x678f97,
          false,
          lit,
        );
        box(edge + sign * 0.08, h - 1.46, z + t + 0.82, 0.035, 0.04, 1.05, 0x293e4c, false);
      }
      box(edge, h - 0.64, z, 0.13, 0.12, d, trim, false);
    }
    for (const dx of [-w / 2 + 0.7, w / 2 - 0.7])
      box(x + dx, h + 0.24, z - d / 4, 0.9, 0.48, 1.1, color, true);
  }

  if (art || layout.platforms.some((p) => p.base)) {
    for (let z = -42; z <= 31; z += 3.25) {
      for (const x of [-1.75, 1.75]) box(x, 0.014, z, 0.09, 0.025, 1.58, 0xc7a56e, false);
    }
    for (const z of [-21.5, -4.6, 16.2, 30.7]) {
      for (let i = -7; i <= 7; i++) box(i * 0.69, 0.015, z, 0.44, 0.027, 0.34, 0xaaa88c, false);
    }
    for (const [x, z] of [
      [-11, 24],
      [11, 24],
      [-9, -6],
      [9, -6],
      [-10, -25],
      [10, -25],
      [-9, -37],
      [9, -37],
    ]) {
      box(x, 2.1, z, 0.2, 4.2, 0.2, 0x233742);
      box(x, 4.16, z, 0.95, 0.19, 0.38, 0x233742);
      box(x, 4.04, z, 0.65, 0.08, 0.29, 0xffd598, false, true);
      box(x, 0.24, z, 0.54, 0.48, 0.54, 0x626c72);
    }
    for (const tx of !art || art.landmark.kind === 'crane'
      ? [-3.2, 3.2]
      : art.landmark.kind === 'turbine'
        ? [-5.3, 5.3]
        : []) {
      for (const dx of [-0.8, 0.8]) box(tx + dx, 9, -44, 0.15, 18, 0.15, 0x8a644d, false);
      for (let y = 8; y < 18; y += 1.3) {
        box(tx, y, -44, 1.8, 0.13, 0.21, 0x89644d, false);
        box(tx, y + 0.54, -44, 0.14, 1.92, 0.13, 0x89644d, false, false, y % 2 > 1 ? 0.73 : -0.73);
      }
      box(tx, 18.1, -44, 0.28, 0.35, 0.28, 0xff725d, false, true);
    }
    const signs: [number, number, number, number, string, string, string][] = art?.sign ?? [
      [-9, 5, 28, 5.9, 'FUNDIÇÃO', 'ACESSO 01  /  DISTRITO DO SINAL', '#76ccba'],
      [8, 3.3, 7.12, 6.6, 'PASSARELA', 'NÍVEL 02  /  CORREDOR DE SERVIÇO', '#77cebd'],
      [-11.6, 4.1, -4.38, 5.6, 'EXPEDIÇÃO', 'PÁTIO 03  /  ACESSO SUL', '#e8b370'],
      [0, 5.25, -42.42, 8, 'RÁDIO VIVO', 'TRANSMISSÃO INTERROMPIDA', '#ffae7a'],
    ];
    for (const [x, y, z, width, title, sub, accent] of signs) {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(width, width / 4),
        new THREE.MeshBasicMaterial({ map: label(title, sub, accent), side: THREE.DoubleSide }),
      );
      sign.position.set(x, y, z);
      scene.add(sign);
    }
    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 2.5),
      new THREE.MeshBasicMaterial({ map: graffiti(), transparent: true, depthWrite: false }),
    );
    tag.position.set(art ? -9.95 : -9.96, 2.6, art ? 27 : 22.6);
    tag.rotation.y = Math.PI / 2;
    scene.add(tag);
  }

  const materials = new Map<string, THREE.MeshStandardMaterial>();
  for (const batch of groups.values()) {
    const key = `${batch.color}/${batch.emissive}`;
    let material = materials.get(key);
    if (!material) {
      material = new THREE.MeshStandardMaterial({
        color: batch.color,
        roughness: 0.83,
        emissive: batch.emissive ? batch.color : 0,
        emissiveIntensity: batch.emissive ? 0.52 : 0,
      });
      materials.set(key, material);
    }
    const mesh = new THREE.InstancedMesh(unit, material, batch.matrices.length);
    batch.matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.castShadow = batch.shadow;
    mesh.receiveShadow = batch.shadow;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }

  for (const ramp of layout.ramps ?? []) {
    const { x, z, w, d, low, high, axis, reverse } = ramp;
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    const vertices = corners
      .flatMap(([a, b]) => [x + (a * w) / 2, low - 0.38, z + (b * d) / 2])
      .concat(
        corners.flatMap(([a, b]) => [
          x + (a * w) / 2,
          (axis === 'z' ? b : a) * (reverse ? -1 : 1) < 0 ? high : low,
          z + (b * d) / 2,
        ]),
      );
    const meshGeo = new THREE.BufferGeometry();
    meshGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    meshGeo.setIndex([
      4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4,
    ]);
    meshGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(
      meshGeo,
      new THREE.MeshStandardMaterial({ color: 0x648589, roughness: 0.94, side: THREE.DoubleSide }),
    );
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
    for (let n = 0; n <= 6; n++) {
      const level = n / 6,
        y = low + (high - low) * level + 0.015;
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'z' ? w * 0.9 : 0.06, 0.039, axis === 'z' ? 0.06 : d * 0.9),
        new THREE.MeshStandardMaterial({ color: n % 3 === 0 ? 0xe2bb73 : 0x385359, roughness: 0.85 }),
      );
      const f = (level - 0.5) * (reverse ? 1 : -1);
      bar.position.set(x + (axis === 'x' ? f * w : 0), y, z + (axis === 'z' ? f * d : 0));
      scene.add(bar);
    }
  }
  for (const rail of layout.rails ?? []) {
    const a = new THREE.Vector3(...rail.start),
      b = new THREE.Vector3(...rail.end);
    const line = new THREE.LineCurve3(a, b);
    const metal = new THREE.MeshStandardMaterial({ color: 0x98e4ce, emissive: 0x25464e, roughness: 0.8 });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(line, 12, 0.061, 6, false), metal));
    for (let u = 0; u <= 1; u += 0.25) {
      const top = line.getPoint(u),
        lower = Math.max(0.22, top.y - 0.66);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, top.y - lower, 0.11), metal);
      pillar.position.set(top.x, (top.y + lower) * 0.5, top.z);
      scene.add(pillar);
    }
  }
  if (art) {
    addStreetProps(scene, art.props);
    addParkourLandmark(scene, art.landmark);
  }

  const padBase = new THREE.CylinderGeometry(JUMP_PAD_RADIUS, JUMP_PAD_RADIUS, 0.12, 12);
  const padTop = new THREE.RingGeometry(0.74, 1.08, 12);
  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x173c43, roughness: 0.68 });
  const glowMaterial = new THREE.MeshBasicMaterial({ color: 0x8dffdd });
  for (const pad of layout.jumpPads) {
    const base = new THREE.Mesh(padBase, baseMaterial);
    base.position.set(pad.x, 0.06, pad.z);
    const ring = new THREE.Mesh(padTop, glowMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.065;
    const arrow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 3), glowMaterial);
    arrow.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    arrow.position.y = 0.067;
    base.add(ring, arrow);
    scene.add(base);
  }

  function followLight(position: THREE.Vector3) {
    sun.target.position.set(Math.round(position.x / 3) * 3, 0, Math.round(position.z / 3) * 3);
    sun.position.set(sun.target.position.x - 19, 35, sun.target.position.z - 13);
  }

  return { scene, followLight, sun };
}
