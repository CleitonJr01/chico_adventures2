import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { smoothstep as es } from '../engine/math';
const V3 = THREE.Vector3;

export function createEffects(S, C, rig) {
  const echoes = [];
  let elapsed = 0.2,
    slot = 0;
  if (rig) {
    const source = [];
    rig.g.traverse((node) => source.push(node));
    for (let i = 0; i < 3; i++) {
      const copy = clone(rig.g),
        dest = [],
        materials = [];
      copy.traverse((node) => {
        dest.push(node);
        if (node.isMesh) {
          node.material = new THREE.MeshBasicMaterial({
            color: 0x79e4e3,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          node.frustumCulled = false;
          materials.push(node.material);
        }
      });
      copy.visible = false;
      S.add(copy);
      echoes.push({ copy, source, dest, materials, life: 0 });
    }
  }

  function dashEcho(dt, active) {
    elapsed += dt;
    if (echoes.length && active && elapsed >= 0.038) {
      elapsed = 0;
      const echo = echoes[slot++ % echoes.length];
      echo.life = 0.18;
      for (let i = 0; i < echo.source.length; i++) {
        const from = echo.source[i],
          to = echo.dest[i];
        to.position.copy(from.position);
        to.quaternion.copy(from.quaternion);
        to.scale.copy(from.scale);
      }
      echo.copy.visible = true;
    }
    for (const echo of echoes) {
      if (echo.life <= 0) continue;
      echo.life -= dt;
      echo.copy.visible = echo.life > 0;
      for (const material of echo.materials) material.opacity = Math.max(0, echo.life) * 1.42;
    }
  }
  const SM = new THREE.MeshBasicMaterial({ color: 0xffe08a }),
    SM2 = new THREE.MeshBasicMaterial({ color: 0x6fdcff }),
    SG = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  const SMW = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const streakGeometry = new THREE.PlaneGeometry(0.9, 4);
  function streak(P) {
    const g = new THREE.Group(),
      m = new THREE.Mesh(
        streakGeometry,
        new THREE.MeshBasicMaterial({
          color: 0x6fdcff,
          transparent: true,
          opacity: 0.7,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
    m.rotation.x = Math.PI / 2;
    m.position.z = -2;
    g.add(m);
    g.position.set(P.pos.x, P.pos.y + 1, P.pos.z);
    g.rotation.y = Math.atan2(P.dd.x, P.dd.z);
    S.add(g);
    FX.push({ g, m, l: 0.2, t: 0 });
  }
  const stT = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#ffe44d';
    x.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 22 : 62,
        a = (i / 16) * Math.PI * 2;
      x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
    x.fill();
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(64, 64, 16, 0, 7);
    x.fill();
    return new THREE.CanvasTexture(c);
  })();
  function dnum(e, a, big) {
    const p = new V3(e.pos.x, e.pos.y + 2, e.pos.z).project(C);
    if (p.z > 1) return;
    const d = document.createElement('div');
    d.className = 'dn';
    d.textContent = Math.round(a.dmg) + (big ? '!' : '');
    d.style.left = (p.x * 0.5 + 0.5) * innerWidth + 'px';
    d.style.top = (-p.y * 0.5 + 0.5) * innerHeight + 'px';
    d.style.fontSize = big ? '20px' : '14px';
    d.style.color = big ? '#ffd24d' : '#fff';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 700);
  }
  function impact(e, a, big) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: stT, depthTest: false, transparent: true }));
    s.position.set(e.pos.x, e.pos.y + 1.1, e.pos.z);
    s.scale.setScalar(0.5);
    S.add(s);
    ST.push({ s, t: 0, big });
    burst(e.pos.x, e.pos.y + 1, e.pos.z, big ? 12 : 6, SMW);
    dnum(e, a, big);
  }
  const FX = [],
    SP = [],
    ST = [],
    DM = new THREE.MeshBasicMaterial({ color: 0xc9a8b4, transparent: true, opacity: 0.75 });
  function dust(x, y, z, n, sp, sz) {
    for (let i = 0; i < n; i++) {
      const m = particle(DM);
      m.position.set(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3);
      S.add(m);
      const a = Math.random() * 6.283;
      SP.push({
        m,
        v: new V3(Math.cos(a), 0.15 + Math.random() * 0.5, Math.sin(a)).multiplyScalar(
          (sp || 2) * (0.5 + Math.random()),
        ),
        l: 0.4,
        g: -2,
        s: sz || 1.4,
      });
    }
  }
  const spareParticles = [];
  function particle(material) {
    const mesh = spareParticles.pop() ?? new THREE.Mesh(SG);
    mesh.material = material;
    mesh.scale.setScalar(1);
    return mesh;
  }
  const CRG = {};
  function crescent(dir) {
    if (CRG[dir]) return CRG[dir];
    const n = 20,
      len = 2.5,
      r = 1.75,
      w = 0.75,
      pos = [],
      col = [],
      ix = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        an = Math.PI / 2 - len / 2 + len * u,
        ww = w * Math.pow(Math.sin(Math.PI * u), 0.8),
        ri = r - ww * 0.25,
        ro = r + ww * 0.75,
        lead = dir > 0 ? u : 1 - u,
        br = Math.pow(lead, 1.4);
      pos.push(Math.cos(an) * ri, Math.sin(an) * ri, 0, Math.cos(an) * ro, Math.sin(an) * ro, 0);
      col.push(br * 0.7, br * 0.7, br * 0.7, br, br, br);
    }
    for (let i = 0; i < n; i++) {
      const k = i * 2;
      ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(ix);
    return (CRG[dir] = g);
  }
  function slashFx(P, a) {
    const g = new THREE.Group(),
      tg = new THREE.Group(),
      dir = a.tilt < 0 || P.step % 2 ? -1 : 1,
      big = a.slam ? 1.5 : a.spin ? 1.25 : 1,
      c = a.slam ? 0xffd24d : a.spin ? 0xff9a4d : P.step % 2 ? 0xb06bff : 0x4db8ff,
      m = new THREE.Mesh(
        crescent(dir),
        new THREE.MeshBasicMaterial({
          color: c,
          vertexColors: true,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
    m.rotation.x = Math.PI / 2;
    m.rotation.z = -dir * 0.9;
    tg.rotation.z = a.tilt;
    tg.add(m);
    g.add(tg);
    g.position.set(P.pos.x, P.pos.y + 1.05, P.pos.z);
    g.rotation.y = P.yaw;
    g.scale.setScalar(big);
    S.add(g);
    FX.push({ g, m, l: 0.2, t: 0, dir, big });
  }
  function burst(x, y, z, n, mat) {
    for (let i = 0; i < n; i++) {
      const m = particle(mat);
      m.position.set(x, y, z);
      S.add(m);
      SP.push({
        m,
        v: new V3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5)
          .normalize()
          .multiplyScalar(4 + Math.random() * 7),
        l: 0.35,
      });
    }
  }
  function update(rdt) {
    for (let i = FX.length - 1; i >= 0; i--) {
      const f = FX[i];
      f.t += rdt;
      const p = f.t / f.l;
      f.m.material.opacity = 0.9 * (1 - p * p);
      if (f.dir !== undefined) {
        f.m.rotation.z = f.dir * (-0.9 + 1.8 * es(Math.min(1, p * 1.6)));
        f.g.scale.setScalar(f.big * (1 + p * 0.12));
      } else f.g.scale.setScalar(1 + p * 0.4);
      if (p >= 1) {
        S.remove(f.g);
        f.m.material.dispose();
        FX.splice(i, 1);
      }
    }
    for (let i = ST.length - 1; i >= 0; i--) {
      const q = ST[i];
      q.t += rdt;
      const p = q.t / 0.2;
      q.s.scale.setScalar((q.big ? 4 : 2.6) * Math.min(1, p * 3));
      q.s.material.opacity = 1 - p;
      q.s.material.rotation = q.t * 3;
      if (p >= 1) {
        S.remove(q.s);
        q.s.material.dispose();
        ST.splice(i, 1);
      }
    }
    for (let i = SP.length - 1; i >= 0; i--) {
      const s = SP[i];
      s.l -= rdt;
      s.m.position.addScaledVector(s.v, rdt);
      s.v.y -= (s.g === undefined ? 18 : s.g) * rdt;
      s.m.scale.setScalar(Math.max(s.l / 0.35, 0.01) * (s.s || 1));
      if (s.l <= 0) {
        S.remove(s.m);
        spareParticles.push(s.m);
        SP.splice(i, 1);
      }
    }
  }
  return { streak, slashFx, impact, burst, dust, update, dashEcho, SM, SM2 };
}
