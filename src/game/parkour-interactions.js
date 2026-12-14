import * as THREE from 'three';
import { parkourItems } from './parkour-items';
import { restoreDash } from './dash';

const EGG_KEY = 'chico.easter.v1';

export function createParkourInteractions({ chapter, scene, player, launch, controls, hud, style, audio }) {
  let found = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(EGG_KEY) ?? '[]');
    if (Array.isArray(saved)) found = new Set(saved.filter((entry) => typeof entry === 'string'));
  } catch {}

  const glass = new THREE.OctahedronGeometry(0.33);
  const platform = new THREE.CylinderGeometry(0.87, 0.99, 0.22, 8);
  const rim = new THREE.RingGeometry(0.59, 0.75, 8).rotateX(-Math.PI / 2);
  const arrow = new THREE.BufferGeometry();
  arrow.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0.018, 0.59, -0.35, 0.018, -0.22, 0.35, 0.018, -0.22], 3),
  );
  const base = new THREE.MeshStandardMaterial({ color: 0x1b2937, roughness: 0.86 });
  const boostColor = new THREE.MeshBasicMaterial({ color: 0x62e1ff, side: THREE.DoubleSide });
  const dashColor = new THREE.MeshBasicMaterial({ color: 0x89ffd1 });
  const eggColor = new THREE.MeshBasicMaterial({ color: 0xf2b856 });

  const city = chapter.layout.cityPlan;
  const items = (city?.parkourItems ?? parkourItems[chapter.id] ?? []).map((item, index) => {
    const group = new THREE.Group();
    group.position.fromArray(item.at);
    let display;
    if (item.kind === 'boost') {
      const pad = new THREE.Mesh(platform, base);
      pad.position.y = 0.1;
      const ring = new THREE.Mesh(rim, boostColor);
      ring.position.y = 0.23;
      display = new THREE.Mesh(arrow, boostColor);
      display.position.y = 0.235;
      group.rotation.y = Math.atan2(item.launch[0], item.launch[2]);
      group.add(pad, ring, display);
    } else {
      display = new THREE.Mesh(glass, item.kind === 'dash' ? dashColor : eggColor);
      display.position.y = 0.75;
      if (item.kind === 'egg') display.scale.set(0.75, 0.65, 0.75);
      group.add(display);
    }
    scene.add(group);
    return { ...item, key: (city ? 'itabuna' : chapter.id) + '/' + item.kind + '/' + index, group, display, recharge: 0 };
  });

  function reachable(item) {
    if (item.recharge > 0 || found.has(item.key)) return false;
    const { x, y, z } = item.group.position;
    return Math.hypot(x - player.pos.x, z - player.pos.z) < 1.65 && Math.abs(y - player.pos.y) < 1.15;
  }

  return {
    step(dt) {
      for (const item of items) item.recharge = Math.max(0, item.recharge - dt);
    },
    draw(now, playing) {
      for (const item of items) {
        item.group.visible = !found.has(item.key) && (item.kind === 'boost' || item.recharge <= 0);
        if (item.kind === 'boost') item.display.scale.setScalar(item.recharge > 0 ? 0.55 : 1);
        else {
          item.display.rotation.y = now * 0.0018;
          item.display.position.y = 0.75 + Math.sin(now * 0.004) * 0.1;
        }
      }
      if (!playing) return;
      const item = items.find(reachable);
      if (item)
        hud.interact(item.title, controls.code('interact'), item.kind === 'boost' ? 'Ativar' : 'Pegar');
    },
    interact() {
      const item = items.find(reachable);
      if (!item) return false;
      if (item.kind === 'boost') {
        if (!launch(item.launch)) return true;
        item.recharge = 2;
        hud.message(item.title.toUpperCase());
      } else if (item.kind === 'dash') {
        if (player.dash.available >= player.dash.capacity) {
          hud.message('CARGAS CHEIAS');
          return true;
        }
        restoreDash(player.dash);
        item.recharge = 23;
        audio.play('checkpoint');
        hud.message('UMA CARGA RECUPERADA');
      } else {
        found.add(item.key);
        try {
          localStorage.setItem(EGG_KEY, JSON.stringify([...found]));
        } catch {}
        style.award('easter-' + item.key, 95);
        audio.cue('secret');
        hud.dialog([{ speaker: item.title, role: 'Achado do bairro', text: item.text }]);
      }
      return true;
    },
  };
}
