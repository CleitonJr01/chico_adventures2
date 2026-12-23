import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { portraitCutout } from '../ui/portrait-cutout';
import namiImage from '../assets/prologo/nami.png';
import leviPortrait from '../assets/levi-feras-low-poly-preview.png';

export { namiImage, leviPortrait };
export const house = new THREE.Vector3(-35.5, 0, 48);
export const duelStart = [house.x, house.y, house.z + 2.1];
export const leviStart = { kind: 'levi', x: house.x, y: house.y, z: house.z - 1.2 };

export function createPrologueSet(scene, physics) {
  const set = new THREE.Group();
  set.name = 'Casa do Chico';
  set.position.copy(house);
  set.visible = false;
  scene.add(set);
  const room = new THREE.Group();
  room.name = 'Estrutura da casa';
  set.add(room);
  const unit = new RoundedBoxGeometry(1,1,1,1,.038);
  const palette = new Map();
  const colliders = [];
  function box(color, w, h, d, x, y, z, solid = false, parent = room) {
    if (!palette.has(color)) palette.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.84 }));
    const prop = new THREE.Mesh(unit, palette.get(color));
    prop.position.set(x, y, z);
    prop.scale.set(w, h, d);
    prop.castShadow = prop.receiveShadow = true;
    parent.add(prop);
    if (solid) colliders.push([physics.solidBox([w, h, d]), new THREE.Vector3(x, y - h / 2, z).add(house)]);
    return prop;
  }

  box(0xfcbb7c, 11.6, .08, 9.1, 0, .032, 0);
  for (let i = 0; i < 12; i++) box(i % 3 ? 0xd58d61 : 0xeea56f, 11.45, .012, .028, 0, .075, -4.1 + i * .75);
  box(0x9a5199, 11.6, .014, 8.96, 0, .069, 0);
  box(0xffcf89, 7.1, 3.12, .26, -2.2, 1.55, -4.49, true);
  box(0xffae74, 2.4, 3.12, .26, 4.61, 1.55, -4.49, true);
  box(0xe6925d, 2.1, .54, .27, 2.38, 2.87, -4.49, true);
  box(0xffcb85, 11.6, 3.12, .26, 0, 1.55, 4.49, true);
  box(0xeba565, .26, 3.1, 9, -5.65, 1.55, 0, true);
  box(0xf8a76c, .28, 3.1, 4.4, 5.66, 1.55, -2.34, true);
  box(0xf8a76c, .28, .72, 4.4, 5.66, .36, 1.98, true);
  box(0xe6925d, .29, .44, 4.4, 5.66, 2.88, 1.98, true);
  for (const z of [0, 4]) box(0x86c9db, .12, 1.95, .14, 5.51, 1.71, z);
  box(0x69abc7, .075, .12, 4.3, 5.51, .72, 1.96);
  box(0x59aabe, .028, 1.95, .1, 5.51, 1.72, 1.96);
  box(0xf6e2bc, 11.65, .20, 9.20, 0, 3.25, 0, true);
  const gable = new THREE.Shape();
  gable.moveTo(-6.02, 3.26);
  gable.lineTo(0, 4.57);
  gable.lineTo(6.02, 3.26);
  gable.closePath();
  const attic = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 9.65, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: 0xf6b36a, roughness: .9 }));
  attic.name = 'Telhado da casa';
  attic.position.z = -4.82;
  attic.castShadow = true;
  room.add(attic);
  for (const side of [-1, 1]) {
    box(0xa13e47, 6.24, .18, 9.76, side * 3.05, 3.96, 0).rotation.z = -side * .214;
    for (let i = 0; i < 16; i++) box(i % 2 ? 0xdc7453 : 0xc95a4e, 6.25, .084, .096,
      side * 3.05, 4.07, -4.67 + i * .62).rotation.z = -side * .214;
  }
  box(0x783644, .24, .16, 9.74, 0, 4.68, 0);
  for (const x of [-5.6, 5.6]) {
    box(0xd56959, .15, 3.13, .14, x, 1.55, 4.64);
    box(0xa55447, .19, .23, 9.39, x, .115, 0);
  }
  box(0xa55447, 11.67, .23, .16, 0, .115, 4.66);
  box(0x665071, .17, 2.02, 1.24, 2.7, 1.01, 4.47).rotation.y = Math.PI / 2;
  box(0x906a7a, 2.08, .23, .61, 2.7, .115, 4.86);
  const door = new THREE.Group();
  door.position.set(2.38, 1.18, -4.45);
  room.add(door);
  box(0x357886, 2.0, 2.38, .18, 0, 0, 0, false, door);
  box(0xffcb66, .1, .1, .18, .74, -.08, .12, false, door);

  box(0x443650, 2.8, .36, 2.8, -3.37, .23, -2.48, true);
  box(0x444c7c, 2.77, 1.18, .15, -3.37, .61, -3.87);
  box(0xffeed2, 2.77, .19, 2.70, -3.37, .51, -2.48);
  box(0x63bacf, 2.79, .15, 1.63, -3.37, .63, -1.98);
  for (const x of [-3.98, -2.78]) box(0xfff6da, 1.0, .18, .51, x, .67, -3.53);
  box(0xe05d7f, 2.9, .024, 1.45, -.81, .085, 2.69);
  box(0xffe388, 2.57, .029, .13, -.81, .088, 3.19);
  box(0x84569c, 1.21, .79, .72, -4.78, .42, 2.75, true);
  box(0x333558, .58, .49, .14, -4.79, 1.1, 2.7);
  box(0x58baf3, .48, .33, .02, -4.79, 1.1, 2.78);
  for (let i = 0; i < 5; i++) box(i % 2 ? 0x7d5cbd : 0xe97a72, .21, .45, .27, -4.4 + i * .27, 2.08, -4.29);
  box(0x5a4d70, 1.68, .09, .37, -3.85, 1.78, -4.26);
  // Brass bedside lamp with a tapered, lit shade.
  const shade=new THREE.Mesh(new THREE.CylinderGeometry(.15,.248,.29,16,1,true),
    new THREE.MeshStandardMaterial({color:0xffbc58,emissive:0xff8c24,emissiveIntensity:.72,side:THREE.DoubleSide}));
  shade.position.set(-5.21,1.26,-2.94);
  room.add(shade);
  box(0xa77641,.046,.43,.046,-5.21,1,-2.94);
  box(0x704339,.29,.05,.29,-5.21,.804,-2.94);
  for(let row=0;row<2;row++)for(let i=0;i<6;i++){
    box(0x56588b,.43,.345,.065,-4.48+i*.443,.62+row*.36,-3.78);
  }
  for(let j=0;j<3;j++)box(0xa6ebed,2.77,.012,.028,-3.37,.708,-1.36-j*.073);
  box(0x614965, .68, .68, .71, -5.2, .36, -2.93, true);

  const nami = new THREE.Group();
  nami.name = 'Nami em 2D';
  const frame = new THREE.PlaneGeometry(1.51, 1.94).translate(0, .97, 0);
  const paper = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: .3, side: THREE.DoubleSide, depthWrite: true });
  const sprite = new THREE.Mesh(frame, paper);
  sprite.visible = false;
  nami.add(sprite);
  set.add(nami);
  portraitCutout('Nami', 'neutro', namiImage, true).then((canvas) => {
    if (!set.parent) return;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    paper.map = map;
    paper.needsUpdate = true;
    sprite.visible = true;
  }).catch(() => {});

  const light = new THREE.PointLight(0xffcb83, 17, 11, 2);
  light.position.set(-3.1, 2.9, -.6);
  room.add(light);
  const heat = new THREE.PointLight(0xff762d, 0, 18, 2);
  heat.position.set(.8, 2.2, .4);
  set.add(heat);
  const chunks = new THREE.Group();
  set.add(chunks);
  for (let i = 0; i < 24; i++) box(i < 11 ? 0x4d91a0 : 0xda9160, .13 + (i % 5) * .075, .17 + i % 4 * .15,
    .12 + i % 3 * .10, 0, 1, 0, false, chunks);
  const smoke = new THREE.Group();
  const plume = new THREE.IcosahedronGeometry(1, 0);
  set.add(smoke);
  for (let i = 0; i < 19; i++) {
    const material = new THREE.MeshBasicMaterial({ color: i < 10 ? (i % 2 ? 0xffb747 : 0xf87536) : 0x546074,
      transparent: true, opacity: .88, depthWrite: false });
    smoke.add(new THREE.Mesh(plume, material));
  }

  function fragments(time, explosion) {
    chunks.visible = time >= 0;
    if (time < 0) return;
    chunks.children.forEach((part, i) => {
      if (!explosion && i >= 11) { part.visible = false; return; }
      part.visible = true;
      const angle = i * 2.39996;
      const spread = 2.2 + i % 7;
      part.position.set((explosion ? 0 : 2.4) + Math.sin(angle) * time * spread,
        Math.max(.13, 1.25 + time * (3.7 + i % 5) - time * time * 7),
        (explosion ? 0 : -4.35) + (explosion ? Math.cos(angle) : Math.abs(Math.cos(angle))) * time * spread);
      part.rotation.set(i + time * 5.7, time * (i % 4 + 3), time * 5);
    });
  }

  return {
    nami,
    restoreNami() {
      set.add(nami);
      nami.scale.setScalar(1);
    },
    activate(active) {
      set.visible = active;
      room.visible = true;
      door.visible = active;
      heat.intensity = 0;
      chunks.visible = false;
      smoke.visible = false;
      for (const [hitbox, position] of colliders) hitbox.set(position, 0, active);
    },
    door(time) {
      door.visible = time < 0;
      fragments(time, false);
    },
    poseCompanion(x, y, z, yaw, time, stride = 0, tilt = 0) {
      nami.position.set(x, y + Math.abs(Math.sin(time * 11)) * stride * .105, z);
      nami.rotation.set(tilt, yaw, Math.sin(time * 8) * stride * .10);
    },
    fire(intensity, time) {
      heat.intensity = intensity * (18 + 10 * Math.sin(time * 19));
    },
    explode(time) {
      if (time > .12) room.visible = false;
      nami.visible = true;
      heat.intensity = 95 * Math.exp(-2.9 * time);
      fragments(time, true);
      smoke.visible = true;
      smoke.children.forEach((cloud, i) => {
        const soot = i >= 10;
        const age = Math.max(0, time - (soot ? .17 : 0) - i % 4 * .025);
        cloud.visible = age > 0;
        const radius = Math.min(age * (soot ? 4.5 : 11), 5.2) * (.57 + i % 5 * .1);
        cloud.position.set(Math.sin(i * 2.4) * radius, 1.08 + age * (soot ? 4.6 : 2.9) + i % 3 * .33,
          Math.cos(i * 2.4) * radius * .72);
        cloud.scale.setScalar(.12 + age * (soot ? 2.15 : 3.1));
        cloud.material.opacity = soot ? .58 * Math.max(0,1.2-age*.72) : .88 * Math.max(0,1-age*1.9);
      });
      for (const [hitbox, position] of colliders) hitbox.set(position, 0, false);
    },
  };
}
