import { DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, Vector3 } from 'three';

export const areaPatterns = new Set(['fissure', 'cross', 'meteor', 'carousel']);

export function createBossHazards(scene) {
  const disc = new RingGeometry(0.84, 1, 48).rotateX(-Math.PI / 2);
  const ground = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pool = [];
  let owner = null;
  const heading = new Vector3();
  function create(geometry, color) {
    const mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  }
  for (let i = 0; i < 4; i++)
    pool.push({
      marker: create(disc, 0xffaa69),
      trace: create(ground, 0xff956d),
      id: i,
      x: 0,
      z: 0,
      y: 0,
      angle: 0,
      rx: 0,
      rz: 0,
      onset: 0,
      shape: 'disc',
      enabled: false,
    });
  function clear() {
    owner = null;
    for (const item of pool) item.enabled = item.marker.visible = item.trace.visible = false;
  }
  function specify(index, shape, x, y, z, rx, rz, angle = 0, onset = 0) {
    const item = pool[index];
    Object.assign(item, { shape, x, y, z, rx, rz, angle, onset, enabled: true });
  }
  function prepare(enemy, player) {
    clear();
    owner = enemy;
    const y = Math.min(enemy.pos.y, player.pos.y);
    const dx = player.pos.x - enemy.pos.x,
      dz = player.pos.z - enemy.pos.z;
    const angle = Math.atan2(dx, dz);
    heading.set(Math.sin(angle), 0, Math.cos(angle));
    const side = new Vector3(heading.z, 0, -heading.x);
    if (enemy.pattern === 'fissure') {
      const width = enemy.phase > 1 ? 1.4 : 1.08;
      const center = enemy.pos.clone().addScaledVector(heading, 6.2);
      specify(0, 'line', center.x, y, center.z, width, 8, angle);
      if (enemy.phase > 1) {
        specify(1, 'line', center.x + side.x * 3.4, y, center.z + side.z * 3.4, 0.83, 7, angle, 0.26);
        specify(2, 'line', center.x - side.x * 3.4, y, center.z - side.z * 3.4, 0.83, 7, angle, 0.26);
      }
    } else if (enemy.pattern === 'cross') {
      const center = player.pos;
      specify(0, 'line', center.x, y, center.z, 1.3, 8, angle);
      specify(
        1,
        'line',
        center.x,
        y,
        center.z,
        1.18,
        7.4,
        angle + Math.PI / 2,
        enemy.phase === 3 ? 0.12 : 0.22,
      );
    } else {
      const velocity = player.vel;
      const x = player.pos.x + velocity.x * 0.13,
        z = player.pos.z + velocity.z * 0.13;
      const layered = enemy.pattern === 'carousel';
      specify(0, 'disc', x, y, z, layered ? 2.55 : 2.85, 0, 0, 0.03);
      specify(
        1,
        'disc',
        x + side.x * 3.55 + heading.x,
        y,
        z + side.z * 3.55 + heading.z,
        2.15,
        0,
        0,
        layered ? 0.22 : 0.12,
      );
      specify(
        2,
        'disc',
        x - side.x * 3.55 - heading.x,
        y,
        z - side.z * 3.55 - heading.z,
        2.15,
        0,
        0,
        layered ? 0.41 : 0.12,
      );
      if (layered) specify(3, 'disc', x + heading.x * 3.4, y, z + heading.z * 3.4, 2.4, 0, 0, 0.6);
    }
  }
  function hit(enemy, player, time) {
    if (owner !== enemy) return false;
    for (const item of pool) {
      const delta = time - item.onset;
      if (!item.enabled || delta < 0 || delta > 0.2 || Math.abs(player.pos.y - item.y) > 0.85) continue;
      const x = player.pos.x - item.x,
        z = player.pos.z - item.z;
      if (item.shape === 'disc') {
        if (x * x + z * z < item.rx * item.rx) return true;
      } else {
        const sin = Math.sin(item.angle),
          cos = Math.cos(item.angle);
        const breadth = x * cos - z * sin,
          length = x * sin + z * cos;
        if (Math.abs(breadth) < item.rx && Math.abs(length) < item.rz) return true;
      }
    }
    return false;
  }
  function draw() {
    if (!owner || owner.hp <= 0 || !areaPatterns.has(owner.pattern)) {
      if (owner) clear();
      return;
    }
    const time = owner.t - owner.wind;
    for (const item of pool) {
      const progress = time - item.onset;
      const on = item.enabled && progress < 0.37;
      const marker = item.shape === 'disc' ? item.marker : item.trace;
      item.marker.visible = on && item.shape === 'disc';
      item.trace.visible = on && item.shape === 'line';
      if (!on) continue;
      marker.position.set(item.x, item.y + 0.045, item.z);
      marker.rotation.y = item.angle;
      marker.scale.set(
        item.rx * (item.shape === 'line' ? 2 : 1),
        1,
        item.shape === 'line' ? item.rz * 2 : item.rx,
      );
      marker.material.opacity =
        progress < 0
          ? 0.26 + 0.39 * Math.max(0, 1 + progress / (owner.wind + item.onset))
          : 0.87 * Math.max(0, 1 - progress / 0.37);
      marker.material.color.setHex(progress >= 0 ? 0xffe4ae : owner.spec.color);
    }
  }
  return { prepare, hit, draw, clear };
}
