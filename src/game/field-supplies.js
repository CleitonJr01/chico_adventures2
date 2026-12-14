import {
  BoxGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, RingGeometry,
  TorusGeometry, Vector3,
} from 'three';
import { createFieldDropClock, fieldDropTiming } from './field-drop-clock';
import { fieldSupplyInfo, fieldSupplyPlacements } from './field-supply-layout';

export { fieldSupplyInfo, fieldSupplyLocations, fieldSupplyPlacements } from './field-supply-layout';

const pickupRadius = 1.65;

function createDisplay(kind, light, casing) {
  const display = new Group();
  const part = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    display.add(mesh);
    return mesh;
  };
  const box = (w, h, d, material, x, y, z) => part(new BoxGeometry(w, h, d), material, x, y, z);
  const ring = (radius, thickness, material, y) => {
    const mesh = part(new TorusGeometry(radius, thickness, 5, 10), material, 0, y);
    mesh.rotation.x = Math.PI / 2;
  };
  if (kind === 'kit') {
    box(0.7, 0.53, 0.34, casing);
    box(0.6, 0.055, 0.36, light, 0, 0.23, 0);
    for (const side of [-1, 1]) {
      box(0.12, 0.34, 0.045, light, 0, 0, 0.185 * side);
      box(0.34, 0.12, 0.045, light, 0, 0, 0.185 * side);
    }
  } else if (kind === 'pulse') {
    part(new CylinderGeometry(0.12, 0.12, 0.61, 6), light);
    part(new CylinderGeometry(0.25, 0.25, 0.1, 6), casing, 0, 0.29);
    part(new CylinderGeometry(0.25, 0.25, 0.1, 6), casing, 0, -0.29);
    for (const y of [-0.18, 0, 0.18]) ring(0.16, 0.028, light, y);
  } else if (kind === 'spring') {
    part(new CylinderGeometry(0.29, 0.29, 0.08, 8), casing, 0, -0.28);
    part(new CylinderGeometry(0.27, 0.27, 0.1, 8), light, 0, 0.25);
    for (const y of [-0.19, -0.065, 0.06, 0.18]) ring(0.205 - 0.25 * Math.abs(y), 0.025, light, y);
  } else if (kind === 'boost') {
    const engine = part(new CylinderGeometry(0.18, 0.26, 0.61, 6), casing);
    engine.rotation.z = -0.36;
    part(new CylinderGeometry(0.145, 0.015, 0.24, 6), light, -0.15, -0.36);
    for (const side of [-1, 1]) box(0.12, 0.34, 0.16, light, side * 0.22, -0.04, 0).rotation.z = -0.36;
  } else {
    const plate = part(new CylinderGeometry(0.34, 0.34, 0.13, 6), light);
    plate.rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      const inset = part(new CylinderGeometry(0.25, 0.25, 0.025, 6), casing, 0, 0, side * 0.076);
      inset.rotation.x = Math.PI / 2;
      box(0.13, 0.22, 0.028, light, 0, 0.02, side * 0.096);
    }
  }
  return display;
}

export function createFieldSupplies({ chapter, scene, camera, player, controls, hud, audio, physics, collect }) {
  const pedestal = new CylinderGeometry(0.46, 0.57, 0.18, 8);
  const bevel = new CylinderGeometry(0.32, 0.41, 0.13, 8);
  const floorRing = new RingGeometry(0.61, 0.76, 8).rotateX(-Math.PI / 2);
  const metal = new MeshStandardMaterial({ color: 0x182733, roughness: 0.8 });
  const templates = new Map();
  const caches = [];
  const marker = new Vector3();
  const bearing = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
  let active = false;
  let dropDue = createFieldDropClock();
  let notice = 0;

  function template(kind) {
    if (!templates.has(kind)) {
      const color = fieldSupplyInfo[kind].color;
      const light = new MeshBasicMaterial({ color, side: DoubleSide });
      const casing = new MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.35, emissive: color, emissiveIntensity: 0.18 });
      templates.set(kind, { display: createDisplay(kind, light, casing), light });
    }
    return templates.get(kind);
  }

  function cache(index, at) {
    if (caches[index]) return caches[index];
    const group = new Group();
    group.name = 'field-supply';
    group.visible = false;
    group.position.fromArray(at);
    const base = new Mesh(pedestal, metal);
    base.position.y = 0.09;
    const trim = new Mesh(bevel, metal);
    trim.position.y = 0.195;
    const ring = new Mesh(floorRing, metal);
    ring.position.y = 0.035;
    group.add(base, trim, ring);
    scene.add(group);
    const entry = { group, trim, ring, display: null, state: 'waiting', ttl: 0 };
    caches[index] = entry;
    return entry;
  }

  function closest() {
    if (!active) return null;
    let result = null;
    let range = pickupRadius;
    for (const entry of caches) {
      const { group } = entry;
      const { x, y, z } = group.position;
      if (entry.state !== 'live' || Math.abs(y - player.pos.y) > 1.05) continue;
      const gap = Math.hypot(x - player.pos.x, z - player.pos.z);
      if (gap >= range || (physics && !physics.unobstructed(player.pos, group.position, 0.75))) continue;
      range = gap;
      result = entry;
    }
    return result;
  }

  function showMarker() {
    let target = null;
    let nearby = Infinity;
    for (const entry of caches) {
      if (entry.state !== 'live') continue;
      const distance = entry.group.position.distanceToSquared(player.pos);
      if (distance < nearby) {
        nearby = distance;
        target = entry;
      }
    }
    if (!target || !camera || nearby < 2.6) {
      hud.supplyMarker(null);
      return;
    }
    const point = target.group.position;
    camera.updateMatrixWorld();
    marker.copy(point).y += 1.3;
    marker.applyMatrix4(camera.matrixWorldInverse);
    const behind = marker.z >= -0.1;
    if (behind) marker.z = -Math.max(0.1, Math.abs(marker.z));
    marker.applyMatrix4(camera.projectionMatrix);
    if (behind && Math.abs(marker.x) < 0.9) marker.x = Math.sign(marker.x || 1) * 0.9;
    const edge = Math.max(1, Math.abs(marker.x) / 0.80, Math.abs(marker.y) / 0.64);
    const name = fieldSupplyInfo[target.group.userData.kind].name;
    hud.supplyMarker(marker.x / edge, marker.y / edge, name, Math.hypot(point.x - player.pos.x, point.z - player.pos.z),
      point.y - player.pos.y, behind || edge > 1 ? Math.atan2(-marker.y, marker.x) : null);
  }

  function drop(at) {
    const gap = ({ group: { position: p } }) => (p.x - at[0]) ** 2 + (p.y - at[1]) ** 2 + (p.z - at[2]) ** 2;
    const waiting = caches.filter((entry) => entry.state === 'waiting').sort((a, b) => gap(a) - gap(b));
    const batch = waiting.slice(0, fieldDropTiming.batch);
    if (!batch.length) return;
    if (batch.length === 2 && batch[0].group.userData.kind === batch[1].group.userData.kind) {
      batch[1] = waiting.slice(2, 6).find((entry) => entry.group.userData.kind !== batch[0].group.userData.kind) ?? batch[1];
    }
    const names = batch.map((entry) => {
      const { group } = entry;
      entry.state = 'live';
      entry.ttl = fieldDropTiming.lifetime;
      group.visible = true;
      const dx = group.position.x - player.pos.x;
      const dz = group.position.z - player.pos.z;
      const side = bearing[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8];
      const level = group.position.y > 1.5 ? 'telhado' : 'rua';
      return `${fieldSupplyInfo[group.userData.kind].name} · ${level} · ${Math.ceil(Math.hypot(dx, dz))} m ${side}`;
    });
    notice = fieldDropTiming.notice;
    hud.supplyNotice(names);
    audio.play('checkpoint');
  }

  return {
    reset(seed) {
      active = seed != null;
      dropDue = createFieldDropClock();
      notice = 0;
      hud.supplyNotice([]);
      hud.supplyMarker(null);
      for (const entry of caches) {
        entry.state = 'spent';
        entry.group.visible = false;
      }
      if (!active) return;
      fieldSupplyPlacements(chapter, seed).forEach(({ at, kind }, index) => {
        const entry = cache(index, at);
        const { group } = entry;
        if (group.userData.kind !== kind) {
          if (entry.display) group.remove(entry.display);
          const { display, light } = template(kind);
          entry.display = display.clone(true);
          entry.trim.material = entry.ring.material = light;
          group.add(entry.display);
        }
        group.userData.kind = kind;
        entry.state = 'waiting';
        group.position.fromArray(at);
        entry.display.position.y = 0.84;
      });
    },
    step(dt, at) {
      if (!active) return;
      for (const entry of caches) {
        if (entry.state !== 'live' || (entry.ttl -= dt) > 1e-6) continue;
        entry.state = 'spent';
        entry.group.visible = false;
      }
      if (notice > 0 && (notice -= dt) <= 0) hud.supplyNotice([]);
      if (dropDue(dt)) drop(at);
    },
    draw(now, playing) {
      if (!active) return;
      for (const [index, { group, display }] of caches.entries()) {
        if (!group.visible) continue;
        const phase = now * 0.002 + index * 1.3;
        display.position.y = 0.84 + Math.sin(phase) * 0.085;
        display.rotation.y = phase * 0.53;
      }
      if (!playing) return;
      showMarker();
      const entry = closest();
      if (entry) {
        const { name, detail } = fieldSupplyInfo[entry.group.userData.kind];
        hud.interact(name, controls.code('interact'), 'Guardar', detail);
      }
    },
    interact() {
      const entry = closest();
      if (!entry) return false;
      const { group } = entry;
      if (collect(group.userData.kind)) {
        entry.state = 'spent';
        group.visible = false;
        audio.play('ready');
      }
      return true;
    },
  };
}
