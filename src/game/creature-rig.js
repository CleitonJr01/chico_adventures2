import * as THREE from 'three';

export function createCreatureRig(kind, scene) {
  const g = new THREE.Group();
  g.name = kind;
  const body = new THREE.Group();
  g.add(body);
  const mats = [];
  const material = (color, luminous = false) => {
    const mat = luminous
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true });
    if (!luminous) mats.push(mat);
    return mat;
  };
  const ellipsoid = new THREE.IcosahedronGeometry(1, 1);
  const horn = new THREE.ConeGeometry(1, 1, 5);
  const diamond = new THREE.OctahedronGeometry(1);
  const piece = (parent, geo, mat, [x, y, z], [w, h, d]) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const legs = [];
  const tail = new THREE.Group();
  body.add(tail);
  let jaw;
  if (kind === 'wisp') {
    const cloth = material(0x452369),
      fringe = material(0x8c4bbc),
      eyes = material(0xffc3f5, true);
    piece(body, ellipsoid, cloth, [0, 1.29, 0], [0.55, 0.62, 0.42]);
    piece(body, diamond, fringe, [0, 1.85, 0], [0.2, 0.43, 0.22]).rotation.z = 0.28;
    for (const side of [-1, 1]) {
      piece(body, diamond, fringe, [side * 0.36, 0.88, 0.02], [0.37, 0.48, 0.28]).rotation.z = side * 0.42;
      piece(body, diamond, eyes, [side * 0.155, 1.45, 0.37], [0.1, 0.108, 0.055]);
    }
    for (let i = 0; i < 3; i++) {
      piece(
        tail,
        diamond,
        i === 1 ? fringe : cloth,
        [(i - 1) * 0.25, 0.62, -0.18],
        [0.25, 0.5, 0.23],
      ).rotation.x = -0.36;
    }
  } else {
    const beetle = kind === 'beetle';
    const shell = material(beetle ? 0xba5738 : 0x538d52);
    const inner = material(beetle ? 0x4c263d : 0x254b42);
    const stripe = material(beetle ? 0xf0994f : 0xb9b851);
    const eye = material(beetle ? 0xffef88 : 0xffcc54, true);
    piece(body, ellipsoid, inner, [0, 0.55, -0.08], [beetle ? 0.68 : 0.41, 0.42, 0.86]);
    for (const side of [-1, 1]) {
      piece(
        body,
        ellipsoid,
        shell,
        [side * 0.22, 0.76, -0.27],
        [beetle ? 0.46 : 0.3, 0.34, 0.78],
      ).rotation.z = -side * 0.2;
      for (let i = 0; i < (beetle ? 3 : 2); i++) {
        const leg = new THREE.Group();
        leg.position.set(side * (beetle ? 0.45 : 0.32), 0.39, 0.55 - i * 0.52);
        body.add(leg);
        legs.push({ leg, side, phase: i * Math.PI });
        piece(leg, ellipsoid, shell, [side * 0.22, 0.01, -0.02], [0.34, 0.1, 0.15]).rotation.y = side * 0.21;
        piece(leg, horn, inner, [side * 0.46, -0.13, 0.02], [0.14, 0.58, 0.13]).rotation.z = side * 2.7;
      }
      piece(body, diamond, eye, [side * 0.25, 0.69, 0.73], [0.098, 0.113, 0.115]);
    }
    jaw = new THREE.Group();
    jaw.position.set(0, 0.48, 0.66);
    body.add(jaw);
    piece(jaw, ellipsoid, inner, [0, 0, 0.14], [0.27, 0.105, 0.35]);
    piece(body, ellipsoid, stripe, [0, 0.65, 0.68], [0.33, 0.235, 0.43]);
    if (beetle) {
      for (const side of [-1, 1])
        piece(body, horn, stripe, [side * 0.3, 0.54, 1.01], [0.12, 0.56, 0.14]).rotation.x = Math.PI * 0.49;
      piece(body, horn, stripe, [0, 0.98, 0.69], [0.12, 0.55, 0.16]).rotation.x = 0.66;
    } else {
      tail.position.set(0, 0.65, -0.65);
      for (let i = 0; i < 4; i++) {
        piece(
          tail,
          ellipsoid,
          i % 2 ? stripe : shell,
          [0, 0.03 + i * 0.04, -0.25 - i * 0.27],
          [0.26 - i * 0.046, 0.16 - i * 0.024, 0.32 - i * 0.039],
        );
      }
      for (let i = 0; i < 3; i++) piece(body, horn, stripe, [0, 1.03, 0.27 - i * 0.38], [0.13, 0.33, 0.18]);
    }
  }
  scene.add(g);
  let clock = 0;
  return {
    g,
    mats,
    sq: 1,
    perform(enemy, dt) {
      clock += dt;
      const speed = Math.hypot(enemy.vel.x, enemy.vel.z);
      const wind = enemy.pattern && enemy.t < enemy.wind ? enemy.t / enemy.wind : 0;
      body.position.y =
        kind === 'wisp' ? 0.11 * Math.sin(clock * 3.8) : speed > 2 ? 0.06 * Math.sin(clock * 18) : 0;
      body.rotation.x = wind * (kind === 'gecko' ? -0.24 : -0.15);
      body.rotation.z = enemy.hp <= 0 ? Math.min(1.4, 4 * (3.2 - enemy.dead)) : 0.05 * Math.sin(clock * 8);
      tail.rotation.y = 0.25 * Math.sin(clock * (speed > 2 ? 9 : 3));
      if (jaw) jaw.rotation.x = wind ? wind * 0.68 : 0.12;
      for (const { leg, side, phase } of legs)
        leg.rotation.y = Math.min(0.4, speed * 0.06) * Math.sin(phase + clock * 16) * side;
      if(kind==='gecko' && enemy.hp>0) {
        const bite=enemy.pattern==='bite';
        const elapsed=enemy.t-enemy.wind;
        const snap=(bite || enemy.pattern==='pounce') && elapsed>=0
          ? Math.sin(Math.PI*Math.min(1,elapsed/.21)) : 0;
        const flight=enemy.grounded?0:Math.max(-1,Math.min(1,enemy.vel.y/9));
        body.position.y+=.14*snap-.21*wind;
        body.rotation.x+=.28*snap-.4*flight;
        tail.rotation.x=.46*wind-.55*snap+.3*flight;
        if(jaw) jaw.rotation.x=.11+.68*wind-.1*snap;
        for(const {leg,side} of legs) leg.rotation.z=side*(.4*wind-.51*Math.abs(flight));
      }
      body.scale.setScalar(enemy.flash > 0.07 ? 1.05 : 1);
    },
  };
}
