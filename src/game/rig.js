import {ridePose} from './ride-performance';
import { defaults, caneGeometry, rifleGeometry, sheetGeometry, sheetMaterial, villains } from './sheet-models';
import { enemyPose } from './enemy-performance';
import { finishCharacter } from './model-finish';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import castUrl from '../assets/elenco.glb?url';
import civiliansUrl from '../assets/civis.glb?url';
import heroUrl from '../assets/chiconerd-ficha.glb?url';
import leviUrl from '../assets/levi-feras-low-poly.glb?url';
import { clamp, lerpAngle, smoothstep as es } from '../engine/math';
import { enrichHeroPose } from './character-performance';
import { bindLevi } from './levi-rig';
import { createUniformSource, uniformKinds } from './hooded-rig';
const V3 = THREE.Vector3;

const V0 = new V3();
const batonHeading=new THREE.Quaternion();
const eb = (x) => {
  x = clamp(x, 0, 1);
  return 1 + 2.5 * Math.pow(x - 1, 3) + 1.5 * Math.pow(x - 1, 2);
};
const AT = [
    { tw: [1.1, -1.2], sx: [0.8, -1.7], sz: [-1.4, -0.2], hx: [0.1, 0.55], y: [0.58, 0.62], ll: [-0.9, 0.5] },
    { tw: [-1.1, 1.2], sx: [0.6, -1.6], sz: [-0.1, -1.5], hx: [0.1, 0.55], y: [0.58, 0.62], ll: [0.6, -0.8] },
    { tw: [0.5, -0.4], sx: [1.3, -3.1], sz: [-0.6, -0.3], hx: [0.5, -0.15], y: [0.5, 0.7], ll: [-0.4, 0.4] },
    { tw: [1.3, -1.4], sx: [-3, -1.1], sz: [-0.3, -0.2], hx: [-0.2, 1], y: [0.46, 0.6], ll: [-0.5, 0.6] },
  ],
  ATL = {
    tw: [0.4, -0.3],
    sx: [1.8, -3.2],
    sz: [-0.4, -0.2],
    hx: [0.5, -0.3],
    y: [0.42, 0.75],
    ll: [-0.5, 0.2],
  };
function mkTrail(scene) {
  const N = 22,
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  const ix = [];
  for (let i = 0; i < N - 1; i++) {
    const a = i * 2;
    ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  g.setIndex(ix);
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
function trailStep(m, on, col) {
  const N = 22,
    H = m.hist;
  if (on) {
    m.g.updateMatrixWorld(true);
    H.push([m.sw.localToWorld(new V3(0, -0.045, 0.016)), m.sw.localToWorld(new V3(0, -0.055, 0.084))]);
  } else if (H.length) H.shift();
  while (H.length > N) H.shift();
  const g = m.tr.geometry,
    p = g.attributes.position.array,
    c = g.attributes.color.array;
  for (let i = 0; i < N; i++) {
    const h = H[Math.max(0, i - (N - H.length))],
      v = H.length ? Math.pow(i / (N - 1), 1.6) * Math.min(1, H.length / 8) * 0.9 : 0,
      a = h ? h[0] : V0,
      b = h ? h[1] : V0;
    p.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    c.set([col[0] * v, col[1] * v, col[2] * v, col[0] * v, col[1] * v, col[2] * v], i * 6);
  }
  g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
}
export function animRig(m, s, rdt) {
  // The ledge solver rotates all three axes. Restore the blended FK pose
  // before sampling the next frame so wrist corrections never accumulate.
  if (m.savedArms) {
    m.savedArms.forEach(([joint,rotation])=>joint.quaternion.copy(rotation));
    m.savedArms=null;
  }
  const md = s.mode,
    atk = md === 'atk' && s.at,
    quickPose = md === 'dash' || md === 'roll' || md === 'dodge' || (md === 'free' && s.trick),
    k = 1 - Math.exp(-(atk ? 56 : quickPose ? 40 : 24) * rdt),
    run = Math.min(1, s.spd / 7),
    spr = Math.min(1, s.spd / 18),
    tt = m.clock + rdt;
  m.clock = tt;
  m.ph += rdt * (m.hero ? 3.5 + s.spd * 1.25 : 5 + s.spd * 0.8);
  const w = Math.sin(m.ph),
    w2 = Math.sin(m.ph * 2);
  const T = {
    y: 0.64 + Math.sin(tt * 2.2) * 0.012 * (1 - run) - Math.abs(w) * 0.06 * run,
    hx: 0.12 + 0.38 * run + 0.25 * spr,
    hz: 0,
    ty: w * 0.35 * run,
    rt: 0,
    hd: -0.1 * run + w2 * 0.03 * run,
    lsx: w * 1.0 * run,
    lsz: 0.1,
    lex: -0.3 - 0.9 * run,
    rsx: -w * 1.0 * run,
    rsz: -0.1,
    rex: -0.3 - 0.9 * run,
    llx: -w * 1.1 * run,
    lkx: Math.max(0, w) * 1.3 * run + 0.08,
    rlx: w * 1.1 * run,
    rkx: Math.max(0, -w) * 1.3 * run + 0.08,
  };
  if (s.air && md === 'free') {
    const fall = es((6 - s.vy) / 17);
    T.llx = -.94 + .64 * fall;
    T.lkx = 1.24 - .82 * fall;
    T.rlx = .36 - .46 * fall;
    T.rkx = 1.05 - .9 * fall;
    T.lsz = .35 + .42 * fall;
    T.rsz = -.38 - .39 * fall;
    T.lsx = .7 - 1.18 * fall;
    T.rsx = -1.52 + 1.26 * fall;
    T.hx = .05 + .22 * fall;
    T.hd = -.14 + .28 * fall;
    T.ty = 0;
  }
  if (md === 'dash') {
    T.hx = 1.05;
    T.lsx = T.rsx = 1.5;
    T.lex = T.rex = -0.1;
    T.llx = 0.8;
    T.rlx = 0.5;
    T.lkx = 1;
    T.rkx = 0.3;
    T.hd = -0.5;
    T.ty = 0;
  } else if (!m.hero && (md === 'slide' || md === 'roll')) {
    const rolling = md === 'roll';
    Object.assign(T, {
      y: rolling ? 0.39 : 0.35,
      hx: rolling ? 1.22 : 0.78,
      hd: -0.24,
      lsx: -0.4,
      rsx: 0.45,
      llx: -1.4,
      lkx: 0.3,
      rlx: -0.58,
      rkx: 1.2,
    });
  } else if (md === 'grind') {
    Object.assign(T, {
      y: 0.54,
      hx: 0.27,
      hz: 0.17 + Math.sin(tt * 13) * 0.038,
      ty: -0.5,
      llx: -0.58,
      lkx: 0.7,
      rlx: 0.35,
      rkx: 0.64,
      lsz: 0.91,
      rsz: -1.05,
      lex: -0.32,
      rex: -0.37,
    });
    if (s.cable) {
      Object.assign(T, {
        y: 0.47,
        hx: 0.06,
        hz: 0.09 + Math.sin(tt * 8) * 0.055,
        ty: -0.96,
        llx: -0.65,
        lkx: 0.78,
        rlx: -0.34,
        rkx: 0.81,
        lsz: 1.24,
        rsz: -1.34,
      });
    }
  } else if (md === 'parry') {
    Object.assign(T, {
      y: 0.58,
      hx: 0.2,
      ty: 0.38,
      lsx: -1.31,
      lex: -1.32,
      lsz: 0.43,
      rsx: -0.74,
      rex: -1.29,
      rsz: -0.28,
      llx: -0.43,
      rlx: 0.27,
      lkx: 0.45,
      rkx: 0.43,
    });
  } else if (md === 'charge') {
    Object.assign(T, {
      y: 0.59,
      hx: 0.23,
      ty: -0.55,
      rt: 0.23,
      lsx: -0.38,
      lex: -0.88,
      rsx: 0.93,
      rex: -1.4,
      rsz: -0.49,
      llx: -0.5,
      rlx: 0.24,
      lkx: 0.62,
      rkx: 0.39,
    });
  } else if (!m.hero && md === 'dodge') {
    T.hx = 0.95;
    T.y = 0.45;
    T.llx = T.rlx = -0.9;
    T.lkx = T.rkx = 1.5;
    T.lsx = T.rsx = -0.8;
    T.lex = T.rex = -1.2;
    T.hd = 0.3;
    T.ty = 0;
  } else if (md === 'hurt') {
    T.hx = -0.6;
    T.lsz = 1.2;
    T.rsz = -1.2;
    T.lsx = T.rsx = 0.4;
    T.hd = 0.4;
    T.llx = 0.3;
    T.rlx = -0.2;
    T.ty = 0;
  } else if (md === 'wall') {
    T.hz = m.side * 0.85;
    T.lsz = m.side > 0 ? 1.4 : 0.2;
    T.rsz = m.side > 0 ? -0.2 : -1.4;
    T.llx = -w * 1.1;
    T.rlx = w * 1.1;
    T.lkx = Math.max(0, w) * 1.2 + 0.3;
    T.rkx = Math.max(0, -w) * 1.2 + 0.3;
    T.hx = 0.2;
    T.ty = 0;
  } else if (md === 'mantle') {
    const u = s.u || 0;
    T.hx = 0.3 + 0.5 * u;
    T.y = 0.64 - 0.1 * u;
    T.lsx = T.rsx = -2.7 + 2.2 * u;
    T.lsz = 0.3;
    T.rsz = -0.3;
    T.lex = T.rex = -0.3 - 1.2 * u;
    T.llx = -0.4 - .8*es((u-.32)/.35);
    T.rlx = 0.5;
    T.lkx = 1.1;
    T.rkx = 1.3;
    T.ty = 0;
  } else if (md === 'dead') {
    T.hx = -1.45;
    T.y = 0.35;
    T.lsz = 1;
    T.rsz = -1;
    T.llx = T.rlx = 0.2;
    T.ty = 0;
  } else if (atk && m.hero) {
  } else if (atk) {
    const a = s.at,
      h = a.hs,
      e = a.he,
      t = s.t,
      A = a.launch ? ATL : AT[Math.min(s.step || 0, 3)],
      e0 = es(t / h),
      e1 = eb((t - h) / Math.max(0.001, e - h)),
      e2 = es((t - e) / Math.max(0.001, a.dur - e)),
      v = (p, n) =>
        t < h ? n + (p[0] - n) * e0 : t < e ? p[0] + (p[1] - p[0]) * e1 : p[1] + (n - p[1]) * e2;
    T.ty = v(A.tw, 0);
    T.rsx = v(A.sx, 0);
    T.rsz = v(A.sz, -0.1);
    T.hx = v(A.hx, 0.3);
    T.y = v(A.y, 0.64);
    T.llx = v(A.ll, 0);
    T.rlx = -T.llx * 0.8;
    T.lkx = 0.55;
    T.rkx = 0.5;
    T.rex = -0.5;
    T.lsx = -T.rsx * 0.3;
    T.lsz = 0.6;
    T.lex = -0.8;
    T.rt = -T.ty * 0.3;
    if (a.slam) {
      T.hx = 1.5;
      T.rsx = T.lsx = -2.8;
      T.llx = T.rlx = 0.8;
      T.y = 0.55;
      T.ty = 0;
      T.rt = 0;
    }
    if (s.air && !a.slam) {
      T.llx = -0.6;
      T.lkx = 1;
      T.rlx = 0.3;
      T.rkx = 0.8;
    }
  }
  if (m.cast) heroAdapt(m, T, s);
  if (m.hero) {
    if (md === 'free' && !s.air) heroLoco(m, T, s, tt);
    else if (atk) heroAtk(m, T, s);
    enrichHeroPose(T, s, tt, m);
    if (md === 'free' && !s.air) {
      const incline = clamp(s.groundForward ?? 0, -.5, .5);
      const cross = clamp(s.groundAcross ?? 0, -.45, .45);
      T.llx -= incline * .35;
      T.rlx -= incline * .35;
      T.lkx += Math.max(0, cross) * .44;
      T.rkx += Math.max(0, -cross) * .44;
      T.hz += cross * .12;
    }
    if(md==='swing'){
      const pump=Math.sin(m.g.rotation.x)*Math.cos(m.g.rotation.y);
      Object.assign(T,{y:.36,hx:-.08,hd:-.18,hz:0,ty:.08*pump,rt:0,
        lsx:-3.02,rsx:-3.02,lsz:-.27,rsz:.27,lex:-.12,rex:-.12,
        llx:-.36-.47*pump,rlx:-.19-.44*pump,lkx:.76-.28*pump,rkx:.51-.21*pump});
    }
    if(md==='mantle'){
      const pull=Math.sin(Math.PI*s.u),knee=es((s.u-.17)/.32)*(1-es((s.u-.64)/.36));
      T.ty=(s.vault?.74:.35)*pull;T.hz=(s.vault?-.56:-.16)*pull;
      T.hx=.21+.72*pull;T.hd=-.39*pull;
      T.llx=-.31-1.33*knee;T.lkx=.32+1.2*knee;
      T.rlx=.53-1.27*es((s.u-.46)/.49);T.rkx=.36+.83*pull;
      T.lsz+=s.vault?.89*pull:.21*pull;
    }
    if(md==='wall'&&s.verticalWall){
      const stride=Math.sin(s.t*17);
      Object.assign(T,{hx:.3,hd:-.48,hz:0,ty:stride*.24,lsx:-1.75+stride,rsx:-1.75-stride,
        llx:-.81-stride*.78,rlx:-.81+stride*.78,lkx:1.15+stride*.41,rkx:1.15-stride*.41});
    }
    if (md === 'hang' || md === 'climb') {
      const rung = md === 'climb' && Math.abs(s.climbRate ?? 0) > .1 ? Math.sin(tt * 11) : 0;
      Object.assign(T, { y: .35, hx: -.04, hd: -.17, hz: rung * .05, ty: -rung * .12,
        lsx: -2.84 + rung * .29, lex: -.28, lsz: .18, rsx: -2.84 - rung * .29, rex: -.28, rsz: -.18,
        llx: -.23 + rung * .21, rlx: -.23 - rung * .21, lkx: .48, rkx: .48 });
    }
    if(md==='hang'&&s.shimmy){
      const cycle=Math.sin(s.gripTravel*10);
      T.hz=s.shimmy*.13;T.ty=.18*cycle;T.hd=-.26;T.headYaw=s.shimmy*.54;
      T.llz=.15+.19*cycle;T.rlz=-.15+.19*cycle;
      T.lkx+=.36*(1+cycle);T.rkx+=.36*(1-cycle);
    }
    if (m.throwPose && md === 'free' && !s.phone) {
      const {time,pizza} = m.throwPose;
      const snap = es((time-.06)/.14);
      const amount = es(time/.07)*(1-es((time-.21)/.22));
      T.ty += (snap-.5)*1.35*amount;
      T.rsx += (.8-snap*(pizza?2.15:2.75)-T.rsx)*amount;
      T.rsz -= (pizza?1.22:.52)*(1-snap)*amount;
      T.rex -= (1-snap)*amount;
    }
    m.phone.visible = Boolean(s.phone);
    if (s.phone) {
      Object.assign(T, { y: 0.36, hx: 0.04, hd: 0.37, headYaw: -0.16, hz: 0,
        rsx: -0.66, rsz: 0.24, rex: -1.18, lsx: -0.07, lsz: 0.13, lex: -0.14,
        llx: 0, rlx: 0, lkx: 0.06, rkx: 0.09, ty: -0.17, rt: 0, rollPitch: 0 });
    }
    // Relax the arms of the new mesh's A-pose while leaving wide parkour poses intact.
    if (md === 'free' && !s.air && !s.phone) {
      T.lsz -= .31;
      T.rsz += .31;
    }
  }
  if(md==='free' && !s.air){
    if(m.kind==='guard'){
      T.lsz=.055; T.rsz=-.055;
      T.lex-=.39; T.rex-=.39;
      T.hx+=.07;
      T.ty*=.65;
    }else if(m.kind==='pursuer'){
      T.hx+=.03+.1*run; T.hd-=.04;
      T.lex-=.12+.37*run; T.rex-=.12+.37*run;
      T.ty+=.23*(1-run);
      T.rsx-=.12*(1-run);
      T.lsx+=.09*(1-run);
    }else if(m.kind==='gunner'){
      T.rsx=-.48+w*.19*run;
      T.rex=-1.33;
      T.rsz=-.32;
      T.ty-=.15*(1-run);
    }
  }
  if(md==='free' && !s.air && (m.style || villains.includes(m.kind))){
    if(m.kind!=='gunner'){
      const stance=m.kind==='guard'?.03:m.kind==='levi'?.04:m.kind==='pursuer'?.013:.066;
      T.lsz=stance; T.rsz=-stance;
    }
    const breath=Math.sin(tt*2.6+m.side)*.024*(1-run);
    T.hx+=breath;
    T.hd-=breath*.7;
    T.rsx+=breath;
    T.lsx-=breath;
    if(m.style && m.style!=='elder')T.hx-=.12*run;
  }
  if(m.style==='elder' && md==='free'){
    T.hx+=.12;
    T.rsz=0; T.rsx=-.12+.22*w*run;
    T.rex=-.45+.15*w*run;
  }
  if((m.kind==='matos'||m.date) && s.greeting){
    T.lsz=1.56+Math.sin(tt*9)*.17;
    T.lex=-.55;
    T.headRoll=.1;
  }
  if(m.kind==='besouro' && md==='free'){
    T.hx*=.45;
    T.rsx=-.15-w*.32*run;
    T.rex=-.39-.23*run;
    T.rsz=-.13;
    T.lsz=.23;
    T.lex=-.56;
    T.headRoll=-.07;
  }
  if(s.combat) enemyPose(T,s.combat);
  if(s.swimming){
    const stroke=Math.sin(tt*5.4), pull=Math.cos(tt*5.4);
    Object.assign(T,{hx:.65,hd:-.57,ty:stroke*.18,rt:0,hz:stroke*.12,
      lsx:-1.27-stroke,rsx:-1.27+stroke,lsz:.55+.37*pull,rsz:-.55+.37*pull,
      lex:-.68+.45*pull,rex:-.68-.45*pull,llx:.36*stroke,rlx:-.36*stroke});
  }
  if (m.riding || s.carried) {
    // The saddle and the rescuer support the hips even while moving.
    const bike = m.riding;
    Object.assign(T, {
      y: bike ? .53 : .36, hx: bike ? .29 : .18, hd: bike ? -.2 : .26,
      hz: 0, ty: 0, rt: 0, llx: -1.28, rlx: -1.28, lkx: 1.34, rkx: 1.34,
      llz: .25, rlz: -.25, lsx: -1.15, rsx: -1.15, lex: -.42, rex: -.42,
      lsz: bike ? -.23 : .14, rsz: bike ? .23 : -.14,
    });
  }
  if(m.rideMotion&&!s.phone)ridePose(T,m.rideMotion);
  const ap = (o, p, v) => {
    o.rotation[p] += (v - o.rotation[p]) * k;
  };
  m.hips.position.y += (T.y + m.hipOffset - m.hips.position.y) * k;
  ap(m.hips, 'z', T.hz);
  ap(m.hips, 'y', T.rt);
  ap(m.torso, 'x', T.hx);
  ap(m.torso, 'y', T.ty);
  ap(m.head, 'x', T.hd);
  ap(m.head, 'z', T.headRoll ?? 0);
  ap(m.sL, 'x', T.lsx);
  ap(m.sL, 'z', T.lsz);
  ap(m.eL, 'x', T.lex);
  if(m.kind==='matos'||m.date)ap(m.eL,'z',s.greeting?1.01+.26*Math.sin(tt*9):0);
  ap(m.sR, 'x', T.rsx);
  ap(m.sR, 'z', T.rsz);
  ap(m.eR, 'x', T.rex);
  ap(m.hpL, 'x', T.llx);
  ap(m.knL, 'x', T.lkx);
  ap(m.hpR, 'x', T.rlx);
  ap(m.knR, 'x', T.rkx);
  if (m.hero) {
    m.hips.rotation.x = T.rollPitch ?? lerpAngle(m.hips.rotation.x, 0, k);
    ap(m.head, 'y', T.headYaw ?? 0);
    ap(m.hpL, 'z', T.llz ?? 0);
    ap(m.hpR, 'z', T.rlz ?? 0);
    heroStretch(m, T, k);
  }
  m.root.rotation.y = s.spin || 0;
  m.root.rotation.z += ((s.lean || 0) - m.root.rotation.z) * (1 - Math.exp(-12 * rdt));
  if (s.air) {
    m.lvy = s.vy;
    m.wa = 1;
  } else {
    if (m.wa && m.lvy < -8) m.sq = 1 - clamp((-m.lvy - 8) * .012, 0, .14);
    m.wa = 0;
  }
  m.sq += ((s.air ? 1 + clamp(s.vy * 0.008, -0.1, 0.16) : 1) - m.sq) * (1 - Math.exp(-13 * rdt));
  m.root.scale.set(1 / Math.sqrt(m.sq), m.sq, 1 / Math.sqrt(m.sq));
  if (m.hero) {
    const grip = s.gripEdge && (md === 'hang' ? 1 : 1 - es((s.u - .14) / .29));
    m.root.position.z += ((grip ? .072 * grip : 0) - m.root.position.z) * k;
    if (grip > .01) {
      m.savedArms=[m.sL,m.sR,m.eL,m.eR].map(joint=>[joint,joint.quaternion.clone()]);
      const step=md==='hang'&&s.shimmy?Math.sin(s.gripTravel*10)*.09:0;
      alignGrip(m,s.gripEdge,grip,false,null,0,step);
    }
  }
  if((m.style || villains.includes(m.kind)) && !s.air && !s.carried && (md==='free'||md==='dash')){
    // Align the lower sole to the ground after blending, including crouched attacks.
    const foot=Math.min(soleHeight(m.hpL,m.knL),soleHeight(m.hpR,m.knR));
    m.hips.position.y=-foot;
    if(m.cane){
      const tip=m.cane;
      tip.rotation.x=-(m.torso.rotation.x+m.sR.rotation.x+m.eR.rotation.x);
      m.g.worldToLocal(tip.getWorldPosition(wristTarget));
      tip.scale.y=Math.max(.1,wristTarget.y/.34);
    }
  }
  if(m.baton){
    const stick=m.baton;
    // Counter the wrist in actor space, then sweep through the actual hit window.
    m.g.worldToLocal(stick.getWorldPosition(wristTarget));
    m.hdR.getWorldQuaternion(stick.quaternion).invert().multiply(m.g.getWorldQuaternion(batonHeading));
    const attack=s.combat;
    let swing=0;
    if(attack?.pattern){
      const time=attack.t-attack.wind;
      const up=es(attack.t/attack.wind);
      const down=1-es((time-.04)/.42);
      swing=up*down*(attack.pattern==='hook'?1.62:1.17);
    }
    stick.rotateX(-swing-run*.5);
    stick.rotateZ(-.08-swing*.18);
    stick.scale.y=clamp(wristTarget.y/(.369*Math.max(.1,Math.cos(swing+run*.5))),.1,1.08);
    stick.visible=md!=='dead';
  }
  if(m.rifle)aimRifle(m,s.combat,k);
  if (m.sw) trailStep(m, !!s.trail && s.at?.id !== 'slide-kick', s.col || [0.3, 0.75, 1]);
}

function soleHeight(hip,knee){
  const a=hip.rotation.x,b=a+knee.rotation.x;
  const end=b>0?.147:-.075;
  return hip.position.y+knee.position.y*Math.cos(a)-knee.position.z*Math.sin(a)
    -(hip.position.y+knee.position.y+.36)*Math.cos(b)-(end-.012)*Math.sin(b);
}

const shoulderPoint = new V3(), elbowPoint = new V3(), wristPoint = new V3(), wristTarget = new V3();
const alongGrip = new V3(), facingGrip = new V3(), reach = new V3(), pole = new V3(), bendPoint = new V3();
const currentDirection = new V3(), wantedDirection = new V3();
const basis = new THREE.Quaternion(), change = new THREE.Quaternion(), armRest = new THREE.Quaternion();

function aimJoint(joint, child, target, amount) {
  joint.getWorldPosition(currentDirection);
  wantedDirection.subVectors(target, currentDirection).normalize();
  child.getWorldPosition(wristPoint);
  currentDirection.subVectors(wristPoint, currentDirection).normalize();
  joint.parent.getWorldQuaternion(basis).invert();
  change.setFromUnitVectors(currentDirection.applyQuaternion(basis), wantedDirection.applyQuaternion(basis));
  armRest.copy(joint.quaternion);
  joint.quaternion.premultiply(change).slerp(armRest, 1 - amount);
}

export function reachForDriver(rig,point,amount){
  rig.savedArms=[rig.sL,rig.sR,rig.eL,rig.eR].map(joint=>[joint,joint.quaternion.clone()]);
  alignGrip(rig,point,amount,true);
}

function aimRifle(m,combat,k){
  const gun=m.rifle;
  const aiming=combat && ['burst','bolt','volley'].includes(combat.pattern);
  const t=aiming?combat.t-combat.wind:0;
  const aim=aiming?es(combat.t/combat.wind)*(1-es((t-.4)/.31)):0;
  const recoil=aiming && t>0?Math.sin(Math.PI*es((t% .18)/.18))*aim:0;
  gun.position.lerp(wristTarget.set(-.075+.027*aim,.058+.072*aim,.19-.053*aim-.027*recoil),k);
  gun.rotation.y+=(1.61*(1-aim)-m.torso.rotation.y*aim-gun.rotation.y)*k;
  gun.rotation.x+=(.54*(1-aim)-(m.torso.rotation.x+Math.asin(combat?.direction?.y??0))*aim-.18*recoil-gun.rotation.x)*k;
  m.savedArms=[m.sL,m.sR,m.eL,m.eR].map(joint=>[joint,joint.quaternion.clone()]);
  alignGrip(m,null,1,false,gun);
}

export function holdMeal(rig,point,amount,width){
  rig.savedArms=[rig.sL,rig.sR,rig.eL,rig.eR].map(joint=>[joint,joint.quaternion.clone()]);
  alignGrip(rig,point,amount,true,null,width);
}

function alignGrip(rig, edge, amount, pulling=false, gun=null,mealWidth=0,step=0) {
  const yaw = rig.g.rotation.y;
  alongGrip.set(Math.cos(yaw), 0, -Math.sin(yaw));
  facingGrip.set(Math.sin(yaw), 0, Math.cos(yaw));
  for (const [shoulder, elbow, wrist, sign] of rig.gripArms) {
    if(gun)gun.localToWorld(wristTarget.set(0,sign>0?.017:0,sign>0?.127:0));
    else if(mealWidth)wristTarget.copy(edge).addScaledVector(alongGrip,sign*mealWidth).addScaledVector(facingGrip,-.068);
    else wristTarget.copy(edge).addScaledVector(alongGrip, sign * (.22+step)).addScaledVector(facingGrip, -.097);
    if(!gun && !mealWidth)wristTarget.y -= .09;
    shoulder.getWorldPosition(shoulderPoint);
    elbow.getWorldPosition(elbowPoint);
    wrist.getWorldPosition(wristPoint);
    const a = shoulderPoint.distanceTo(elbowPoint), b = elbowPoint.distanceTo(wristPoint);
    reach.subVectors(wristTarget, shoulderPoint);
    const length = clamp(reach.length(), Math.abs(a - b) + .001, a + b - .001);
    reach.normalize();
    pole.copy(alongGrip).multiplyScalar(sign).addScaledVector(facingGrip, -.45);
    if(pulling || gun)pole.y=-1.2;
    pole.addScaledVector(reach, -pole.dot(reach)).normalize();
    const along = (a*a + length*length - b*b) / (2*length);
    bendPoint.copy(shoulderPoint).addScaledVector(reach, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a*a - along*along)));
    wristTarget.copy(shoulderPoint).addScaledVector(reach, length);
    aimJoint(shoulder, elbow, bendPoint, amount);
    aimJoint(elbow, wrist, wristTarget, amount);
  }
}

const HERO_SC = 1.7;
const HY = 0.36;
const HLEG = 0.28;
const HYS = 0.7 / HERO_SC;
let cast;

export function prepareCast() {
  if (cast) return cast;
  const loader = new GLTFLoader();
  cast = Promise.all([loader.loadAsync(castUrl), loader.loadAsync(heroUrl), loader.loadAsync(civiliansUrl), loader.loadAsync(leviUrl)])
    .then(([ensemble, model, civilians, levi]) => {
      const actors = new Map([...ensemble.scene.children, ...civilians.scene.children].map((actor) => [actor.name, actor]));
      const hero=model.scene.getObjectByName('chico');
      if(!hero?.getObjectByProperty('isSkinnedMesh',true)) throw new Error('Modelo articulado do Chico ausente');
      actors.delete('lia');
      actors.set('chico',hero);
      actors.set('levi', bindLevi(levi.scene.getObjectByProperty('isMesh', true)));
      for (const kind of uniformKinds) actors.set(kind, createUniformSource(actors,kind));
      for (const [kind,root] of actors) {
        root.traverse((object) => {
          if (!object.isMesh) return;
          if(defaults[kind] && object.isSkinnedMesh){
            object.geometry=sheetGeometry(defaults[kind]);
            object.material=sheetMaterial();
          }else if(object.isSkinnedMesh && kind!=='chico')finishCharacter(object,kind);
          object.geometry.userData.cast = true;
        });
      }
      return actors;
    })
    .catch((error) => {
      cast = undefined;
      throw error;
    });
  return cast;
}

export function createCastRig(assets, kind, scale = HERO_SC, scene = null, pedestrian = false) {
  const source = assets.get(kind);
  if (!source) throw new Error(`Personagem ausente do elenco: ${kind}`);
  const root = clone(source);
  const mesh = root.getObjectByProperty('isSkinnedMesh', true);
  const bones = mesh?.skeleton.bones;
  if (bones?.length !== 13) throw new Error(`Esqueleto inválido: ${kind}`);
  const [hips, torso, head, sL, eL, sR, eR, hpL, knL, hpR, knR, hdL, hdR] = bones;

  const illustrated=pedestrian || defaults[kind] || villains.includes(kind);
  if(illustrated){
    const boss=kind==='levi',guard=kind==='guard',runner=kind==='pursuer';
    torso.position.y+=.054;
    head.position.y=boss?.245:.22;
    for(const [shoulder,elbow,hand,hip,knee,sign] of [[sL,eL,hdL,hpL,knL,1],[sR,eR,hdR,hpR,knR,-1]]){
      const arm=guard?.207:boss?.158:runner?.119:.13;
      const hinge=guard?.232:boss?.185:runner?.143:.156;
      const fist=guard?.27:boss?.214:runner?.171:.196;
      shoulder.position.set(arm*sign,.65-torso.position.y-.36,0);
      elbow.position.set((hinge-arm)*sign,-.1,0);
      hand.position.set((fist-hinge)*sign,-.209,.012);
      hip.position.y=.024;
      knee.position.y=-.171;
      knee.position.x+=sign*(boss?.03:guard?.025:runner?.02:.011);
    }
    root.updateMatrixWorld(true);
    mesh.skeleton.boneInverses=[];
    mesh.skeleton.calculateInverses();
  }

  const multiMaterial = Array.isArray(mesh.material);
  const surfaces = multiMaterial ? mesh.material : [mesh.material];
  const mats = illustrated ? [sheetMaterial()] : surfaces.map((surface) => {
    const instance = surface.clone();
    if (instance.map) {
      instance.map = instance.map.clone();
      instance.map.magFilter = THREE.NearestFilter;
      instance.map.minFilter = THREE.NearestMipmapLinearFilter;
      instance.map.needsUpdate = true;
    }
    if (kind==='chico' && instance.isMeshStandardMaterial) {
      instance.color.multiplyScalar(1.32);
      instance.emissiveMap=instance.map;
      instance.emissive.setHex(0xffeddf);
      instance.emissiveIntensity=.27;
    }
    if (instance.isMeshStandardMaterial && !villains.includes(kind) && !defaults[kind]) {
      instance.roughness=kind==='levi'?.48:.65;
      instance.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
          float rim = pow(1.0-clamp(dot(normal, normalize(vViewPosition)),0.0,1.0),3.);
          vec3 weights=vec3(.299,.587,.114);
          float energy=dot(outgoingLight,weights)/max(.06,dot(diffuseColor.rgb,weights));
          float steps=floor(energy*4.+.5)*.25;
          outgoingLight*=mix(1.,steps/max(.12,energy),.47);
          outgoingLight += (diffuseColor.rgb+.09)*rim*vec3(.22,.27,.43);
          #include <opaque_fragment>`);
      };
    }
    return instance;
  });
  mesh.material = multiMaterial ? mats : mats[0];
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const g = new THREE.Group();
  g.add(root);
  g.scale.setScalar(scale);
  if (scene) scene.add(g);
  const hero = kind === 'chico';
  const style=pedestrian?null:defaults[kind];
  if(style)g.userData.solidPerson=true;
  let phone;
  if (hero) {
    if(!mesh.material.map)head.scale.setScalar(.91);
    phone = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.105, 0.021),
      new THREE.MeshStandardMaterial({ color: 0x252638, roughness: 0.88 }));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.053, 0.075),
      new THREE.MeshBasicMaterial({ color: 0xa2dfba }));
    screen.position.set(0, 0.008, 0.011);
    phone.add(screen);
    phone.position.set(-0.016, -0.037, 0.038);
    phone.rotation.x = 0.42;
    phone.visible = false;
    hdR.add(phone);
  }
  let rifle,baton;
  if(kind==='besouro'){
    baton=new THREE.Mesh(caneGeometry(),sheetMaterial());
    baton.position.set(.008,-.012,.01);
    hdR.add(baton);
  }
  if(kind==='gunner'){
    rifle=new THREE.Mesh(rifleGeometry(),sheetMaterial());
    rifle.rotation.order='YXZ';
    rifle.rotation.y=1.41;
    rifle.position.set(-.086,.055,.176);
    torso.add(rifle);
  }
  const tr = hero && scene ? mkTrail(scene) : null;
  return {
    g,
    root,
    hips,
    torso,
    head,
    sL,
    eL,
    sR,
    eR,
    hpL,
    knL,
    hpR,
    knR,
    hdL,
    hdR,
    rifle,baton,style,
    gripArms: hero || rifle ? [[sL, eL, hdL, 1], [sR, eR, hdR, -1]] : null,
    phone,
    kind,
    sw: tr ? hdR : null,
    tr,
    hist: [],
    mats: mats.filter((material) => material.emissive),
    ph: 0,
    clock: 0,
    hipOffset: hero ? hips.position.y - HY : 0,
    side: 1,
    sq: 1,
    lvy: 0,
    wa: 0,
    hero,
    cast: true,
  };
}

function heroLoco(m, T, s, tt) {
  const sp = s.spd,
    a = clamp(sp / 8, 0, 1),
    b = clamp((sp - 8) / 6, 0, 1),
    g = clamp(sp / 1.5, 0, 1),
    ph = m.ph,
    w = Math.sin(ph),
    c = Math.cos(ph),
    wa = Math.sin(ph - 0.35),
    br = Math.sin(tt * 1.7),
    AL = (0.3 + 0.52 * a + 0.28 * b) * g,
    AA = (0.35 + 0.5 * a + 0.4 * b) * g,
    KF = (0.35 + 0.5 * a + 0.5 * b) * g,
    EF = (0.3 + 0.45 * a + 0.5 * b) * g;
  T.llx = -w * AL;
  T.rlx = w * AL;
  T.lkx = 0.06 * g + KF * Math.pow(Math.max(0, c), 1.2) + 0.18 * g * Math.max(0, -c);
  T.rkx = 0.06 * g + KF * Math.pow(Math.max(0, -c), 1.2) + 0.18 * g * Math.max(0, c);
  T.y =
    HY -
    HLEG * (1 - Math.cos(AL * Math.abs(w))) * 0.9 +
    0.014 * g * (a + b) * Math.abs(c) +
    br * 0.004 * (1 - g);
  T.hx = (0.04 + 0.18 * a + 0.16 * b) * g + br * 0.022 * (1 - g);
  T.rt = -w * 0.13 * g * (a + 0.5 * b);
  T.ty = w * (0.1 + 0.2 * a + 0.1 * b) * g;
  T.hz = c * 0.05 * g * a;
  T.hd = -T.hx * 0.55 + Math.sin(ph * 2) * 0.02 * g + Math.sin(tt * 0.8) * 0.035 * (1 - g);
  T.lsx = AA * wa;
  T.rsx = -AA * wa;
  T.lex = -(EF + 0.5 * g * Math.max(0, -wa));
  T.rex = -(EF + 0.5 * g * Math.max(0, wa));
  T.lsz = 0.03 * g + Math.sin(tt * 1.3) * 0.025 * (1 - g);
  T.rsz = -0.03 * g - Math.sin(tt * 1.1) * 0.025 * (1 - g);
}
/* Converte a pose base para as proporções do esqueleto do elenco. */
function heroAdapt(m, T, s) {
  T.y = HY + (T.y - 0.64) * HYS;
  if (s.mode === 'free' && !s.air) T.y -= HLEG * (1 - Math.cos(Math.max(Math.abs(T.llx), Math.abs(T.rlx))));
  T.hx -= 0.12;
  T.lsz -= 0.1;
  T.rsz += 0.1;
  T.lex = (T.lex + 0.3) * 0.6;
  T.rex = (T.rex + 0.3) * 0.6;
  T.lkx -= 0.08;
  T.rkx -= 0.08;
}
/* ataques do herói v2: antecipação > impacto > follow-through, partindo da pose atual (combos fluidos). O braço/perna estica no impacto. */
const HK = [
    'hx',
    'ty',
    'hz',
    'rt',
    'y',
    'hd',
    'lsx',
    'lsz',
    'lex',
    'rsx',
    'rsz',
    'rex',
    'llx',
    'llz',
    'lkx',
    'rlx',
    'rlz',
    'rkx',
    'lst',
    'rst',
    'lgs',
    'rgs',
  ],
  HLAG = {
    rt: 0,
    y: 0,
    llx: 0,
    rlx: 0,
    lkx: 0,
    rkx: 0,
    lgs: 0,
    rgs: 0,
    hx: 0.01,
    ty: 0.01,
    hz: 0.01,
    lsx: 0.012,
    rsx: 0.012,
    lsz: 0.012,
    rsz: 0.012,
    lex: 0.022,
    rex: 0.022,
    lst: 0.02,
    rst: 0.02,
    hd: 0.03,
  },
  HNEU = {
    hx: 0,
    ty: 0,
    hz: 0,
    rt: 0,
    y: 0,
    hd: 0,
    lsx: 0,
    lsz: 0,
    lex: 0,
    rsx: 0,
    rsz: 0,
    rex: 0,
    llx: 0,
    llz: 0,
    lkx: 0,
    rlx: 0,
    rlz: 0,
    rkx: 0,
    lst: 1,
    rst: 1,
    lgs: 1,
    rgs: 1,
  };
function hMir(A) {
  const o = {};
  for (const k in A) {
    let n = k,
      v = A[k];
    if (k[0] === 'l') n = 'r' + k.slice(1);
    else if (k[0] === 'r' && k !== 'rt') n = 'l' + k.slice(1);
    if (k === 'ty' || k === 'rt' || k === 'hz' || /^[lr]sz$/.test(k)) v = v.map((x) => -x);
    o[n] = v;
  }
  return o;
}
const HG0 = {
  hx: [-0.02, 0.34, 0.3],
  ty: [-0.59, 0.65, 0.43],
  rt: [-0.38, 0.43, 0.24],
  hz: [0.05, -0.04, -0.03],
  y: [-0.04, -0.05, -0.04],
  hd: [0, -0.12, -0.1],
  rsx: [0.59, -1.57, -1.36],
  rex: [-1.8, -0.05, -0.1],
  rsz: [-0.15, 0.12, 0.1],
  rst: [1, 1.82, 1.42],
  lsx: [-0.8, -0.75, -0.75],
  lex: [-1.5, -1.5, -1.5],
  lsz: [0.15, 0.2, 0.2],
  llx: [-0.35, -0.55, -0.5],
  lkx: [0.3, 0.5, 0.45],
  rlx: [0.3, 0.45, 0.4],
  rkx: [0.35, 0.85, 0.7],
};
const HG = [
    HG0,
    hMir(HG0),
    {
      hx: [-0.1, -0.3, -0.35],
      ty: [0.1, -0.2, -0.2],
      rt: [0, -0.1, -0.1],
      y: [-0.03, -0.02, -0.02],
      hd: [0.05, 0.1, 0.1],
      rlx: [-1, -1.5, -1.4],
      rkx: [1.9, 0.08, 0.2],
      rgs: [1, 1.55, 1.45],
      llx: [0.08, 0.12, 0.1],
      lkx: [0.25, 0.2, 0.2],
      lsx: [-0.3, 0.4, 0.4],
      lsz: [0.7, 0.9, 0.9],
      lex: [-0.6, -0.4, -0.4],
      rsx: [-0.5, 0.5, 0.5],
      rsz: [-0.7, -0.9, -0.9],
      rex: [-0.7, -0.4, -0.4],
    },
    {
      hx: [0.15, 0.05, 0.05],
      y: [-0.05, -0.03, -0.03],
      rsz: [-1.2, -1.4, -1.4],
      lsz: [1.2, 1.4, 1.4],
      rsx: [-0.2, -0.1, -0.1],
      lsx: [-0.2, -0.1, -0.1],
      rex: [-0.2, -0.05, -0.05],
      lex: [-0.2, -0.05, -0.05],
      lst: [1, 1.7, 1.6],
      rst: [1, 1.7, 1.6],
      rlx: [0.2, -1.1, -1],
      rkx: [1.2, 0.15, 0.2],
      rgs: [1, 1.4, 1.3],
      llx: [0, 0.1, 0.1],
      lkx: [0.3, 0.3, 0.3],
    },
  ],
  // Bring the rear fist across the chest, then let the hips lead the pivot.
  HCHARGE = {
    y: [-.066,-.025,-.04], hx: [.27,.08,.24], hz: [.09,-.15,-.08],
    ty: [-.78,.48,.72], rt: [-.34,.37,.43], hd: [-.15,.06,-.1],
    rsx: [.68,-1.53,-1.24], rsz: [-.46,-.51,-1.15], rex: [-1.24,-.14,-.23],
    lsx: [-1.03,-.4,.48], lsz: [.17,.35,.48], lex: [-.95,-1.18,-.72],
    llx: [-.67,-.23,-.36], lkx: [.74,.29,.52], llz: [.19,.08,.14],
    rlx: [.26,.19,-.46], rkx: [.56,.38,.69], rlz: [-.23,-.14,-.24],
  },
  HLN = {
    y: [-0.105, 0.03, 0.02],
    hz: [.13,-.12,-.06],
    hx: [0.35, -0.18, -0.15],
    ty: [-0.3, 0.55, 0.5],
    rt: [-0.2, 0.3, 0.25],
    hd: [0.1, 0.25, 0.2],
    rsx: [.61, -2.46, -2.87],
    rex: [-1.22, -.62, -.28],
    rsz: [-0.1, 0.1, 0.1],
    rst: [1, 2, 1.8],
    lsx: [-0.7, -0.5, -0.5],
    lex: [-1.4, -1.4, -1.4],
    lsz: [0.15, 0.2, 0.2],
    llx: [-0.4, 0.15, 0.1],
    lkx: [0.7, 0.1, 0.1],
    rlx: [0.3, 0.1, 0.1],
    rkx: [0.7, 0.1, 0.1],
  },
  HSL = {
    hx: [0.9, 1.4, 1.4],
    y: [-0.04, -0.05, -0.05],
    rsx: [-2.6, -2.9, -2.9],
    lsx: [-2.6, -2.9, -2.9],
    rsz: [-0.1, -0.1, -0.1],
    lsz: [0.1, 0.1, 0.1],
    rex: [-0.1, -0.05, -0.05],
    lex: [-0.1, -0.05, -0.05],
    rst: [1, 1.5, 1.5],
    lst: [1, 1.5, 1.5],
    llx: [0.5, 0.9, 0.9],
    rlx: [0.5, 0.9, 0.9],
    lkx: [0.5, 0.4, 0.4],
    rkx: [0.5, 0.4, 0.4],
  },
  HSWEEP = {
    y: [-0.085, -0.074, -0.055],
    hx: [0.12, -0.34, -0.19],
    hz: [-0.16, 0.22, 0.1],
    rt: [-0.42, 0.46, 0.3],
    ty: [0.4, -0.32, -0.1],
    hd: [-0.12, 0.11, 0.02],
    lsx: [-0.8, 0.45, 0],
    rsx: [0.16, -0.94, -0.62],
    lsz: [0.42, 0.87, 0.46],
    rsz: [-0.74, -0.3, -0.24],
    lex: [-1.21, -0.47, -0.65],
    rex: [-0.45, -1.07, -0.85],
    llx: [-0.83, -1.46, -0.8],
    llz: [0.29, 0.38, 0.13],
    lkx: [0.92, 0.08, 0.85],
    rlx: [-0.36, -0.29, -0.51],
    rlz: [-0.24, -0.21, -0.16],
    rkx: [1.53, 1.65, 1.12],
  };
function hFrom(m) {
  return {
    hx: m.torso.rotation.x,
    ty: m.torso.rotation.y,
    hz: m.hips.rotation.z,
    rt: m.hips.rotation.y,
    y: m.hips.position.y - HY - m.hipOffset,
    hd: m.head.rotation.x,
    lsx: m.sL.rotation.x,
    lsz: m.sL.rotation.z,
    lex: m.eL.rotation.x,
    rsx: m.sR.rotation.x,
    rsz: m.sR.rotation.z,
    rex: m.eR.rotation.x,
    llx: m.hpL.rotation.x,
    llz: m.hpL.rotation.z,
    lkx: m.knL.rotation.x,
    rlx: m.hpR.rotation.x,
    rlz: m.hpR.rotation.z,
    rkx: m.knR.rotation.x,
    lst: m.sL.scale.y,
    rst: m.sR.scale.y,
    lgs: m.hpL.scale.y,
    rgs: m.hpR.scale.y,
  };
}
function heroAtk(m, T, s) {
  const a = s.at,
    t = s.t;
  if (m.pt === undefined || t < m.pt - 0.0005 || m.pa !== a) m.from = hFrom(m);
  m.pt = t;
  m.pa = a;
  let A = a.id === 'carga' ? HCHARGE : a.launch ? HLN : a.slam ? HSL : a.id === 'slide-kick' ? HSWEEP : HG[Math.min(s.step || 0, 3)];
  if (s.air && !a.launch && !a.slam) {
    A = Object.assign({}, A, { y: [0, 0, 0] });
    if ((s.step || 0) !== 2)
      A = Object.assign(A, {
        llx: [-0.5, -0.5, -0.5],
        lkx: [0.9, 0.9, 0.9],
        rlx: [0.3, 0.3, 0.3],
        rkx: [0.7, 0.7, 0.7],
      });
  }
  const du = a.dur,
    tw = a.hs * 0.92,
    th = a.slam ? a.hs + 0.1 : a.id === 'carga' ? a.hs + .036 : (a.hs + a.he) / 2,
    to = Math.min(a.he + 0.03, du - 0.01),
    f = m.from;
  for (const k of HK) {
    const n = HNEU[k],
      p = A[k],
      v0 = f[k] !== undefined ? f[k] : n,
      V = p ? [v0, p[0], p[1], p[2], n] : [v0, n, n, n, n],
      tc = t - (HLAG[k] || 0);
    let r;
    if (tc < tw) r = V[0] + (V[1] - V[0]) * es(tc / tw);
    else if (tc < th) r = V[1] + (V[2] - V[1]) * eb((tc - tw) / (th - tw));
    else if (tc < to) r = V[2] + (V[3] - V[2]) * es((tc - th) / (to - th));
    else r = V[3] + (V[4] - V[3]) * es((tc - to) / Math.max(0.001, du - to));
    T[k] = r;
  }
  T.y += HY;
  T.rt = T.rt || 0;
}
function heroStretch(m, T, k) {
  const u = (o, v) => {
    o.scale.y += (v - o.scale.y) * k;
  };
  u(m.sL, clamp(T.lst || 1,.94,1.08));
  u(m.sR, clamp(T.rst || 1,.94,1.08));
  u(m.hpL, T.lgs || 1);
  u(m.hpR, T.rgs || 1);
  m.hdL.scale.y = 1 / m.sL.scale.y;
  m.hdR.scale.y = 1 / m.sR.scale.y;
  m.knL.scale.y = 1 / m.hpL.scale.y;
  m.knR.scale.y = 1 / m.hpR.scale.y;
}
