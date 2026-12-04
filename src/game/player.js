import { Vector3 as V3 } from 'three';
import { approach, clamp, smoothstep as es, lerpAngle as aLerp } from '../engine/math';
import {
  groundAttacks as GA,
  airAttacks as AA,
  launchAttack as LA,
  slamAttack as SL,
  rushAttack,
  breakerAttack,
  finisherAttack,
  chargedAttack,
  railAttack,
} from './attacks';
import { animRig } from './rig';
import { movement as move } from './movement';
import { advanceDash, canDash, createDash, restoreDash, spendDash } from './dash';
import {
  advanceOffense, beginAttack, canAttack, createOffense, finishAttack, offenseTiming, openCounterWindow,
} from './offense';

export function createPlayer(spawn, rig) {
  return {
    pos: new V3(...spawn),
    previous: new V3(...spawn),
    vel: new V3(),
    r: 0.45,
    yaw: Math.PI,
    grounded: true,
    jumps: 1,
    dash: createDash(),
    offense: createOffense(),
    attackContact: false,
    st: 'free',
    t: 0,
    hp: 100,
    mhp: 100,
    step: 0,
    atk: null,
    list: '',
    hit: new Set(),
    inv: 0,
    coy: 0,
    jbuf: 0,
    dbuf: 0,
    ebuf: 0,
    slideBuffer: 0,
    rollBuffer: 0,
    jumpHeld: false,
    parkourTime: 0,
    boostTime: 0,
    pbuf: 0,
    heavyHeld: false,
    heavyTime: 0,
    queuedAttack: null,
    rail: null,
    brake: 0,
    takeoff: 0,
    gesture: null,
    landing: 0,
    speed: 8,
    rn: 0,
    cur: 8,
    tier: 8,
    combo: 0,
    comboT: 0,
    lock: null,
    dd: new V3(),
    dur: 0.17,
    homing: false,
    dair: false,
    fxDone: 0,
    slamGo: 0,
    lgo: 0,
    mom: 0,
    counter: 0,
    wcool: 0,
    m0: null,
    m1: null,
    mn: null,
    mh: 0,
    score: 0,
    m: rig,
    wn: null,
    wk: null,
    wb: null,
  };
}

export function createPlayerController({
  player: P,
  enemies: E,
  controls,
  physics,
  view,
  fx,
  audio,
  hud,
  feedback,
  spawn,
  style,
  onDefeat,
  onEnemyDown,
  rails = [],
}) {
  const tracks = rails.map(({ start, end }) => {
    const a = new V3(...start),
      vector = new V3(...end).sub(a);
    return { a, vector, length: vector.length(), flat: new V3(vector.x, 0, vector.z).normalize() };
  });
  const railPoint = new V3();
  const railNext = new V3();
  function tryGrind(direction) {
    if (P.slideBuffer <= 0 || !direction || tracks.length === 0) return false;
    let track,
      progress = 0,
      distance = 0.98 * 0.98;
    for (const candidate of tracks) {
      const t = clamp(
        railPoint.copy(P.pos).sub(candidate.a).dot(candidate.vector) / candidate.vector.lengthSq(),
        0,
        1,
      );
      railPoint.copy(candidate.a).addScaledVector(candidate.vector, t);
      const gap = railPoint.distanceToSquared(P.pos);
      if (gap >= distance || Math.abs(direction.dot(candidate.flat)) < 0.38) continue;
      track = candidate;
      progress = t;
      distance = gap;
    }
    if (!track) return false;
    const sign = Math.sign(direction.dot(track.flat));
    P.rail = { track, progress, sign, speed: Math.max(13, Math.min(23, Math.hypot(P.vel.x, P.vel.z) + 4)) };
    P.st = 'grind';
    P.slideBuffer = 0;
    P.t = 0;
    P.grounded = false;
    P.coy = 0;
    P.parkourTime = 1.6;
    P.pos.copy(track.a).addScaledVector(track.vector, progress);
    hud.message('GRIND');
    audio.play('rail');
    style?.award('grind', 16);
    return true;
  }
  function finishGrind(hop = false, heading = null) {
    const rail = P.rail;
    P.vel.copy(rail.track.flat).multiplyScalar(rail.sign * rail.speed);
    P.vel.y = hop ? move.jump.first * 0.84 : 0;
    if (hop) {
      // Preserve the rail's speed and let the player steer toward a neighboring roof or rail.
      if (heading) {
        P.vel.x += heading.x * 5.8;
        P.vel.z += heading.z * 5.8;
      }
      P.takeoff = 0.24;
      P.gesture = 'jump';
      P.boostTime = 0.19;
    }
    P.rail = null;
    P.st = 'free';
    P.jbuf = 0;
    P.grounded = false;
    P.parkourTime = 1.35;
  }
  function restoreAirDash() {
    if (!P.grounded && P.perks?.aerialRecovery) restoreDash(P.dash);
  }
  function engageParry() {
    if (P.pbuf <= 0) return false;
    P.pbuf = 0;
    P.st = 'parry';
    P.t = 0;
    P.vel.x *= 0.38;
    P.vel.z *= 0.38;
    audio.play('lock');
    return true;
  }
  function fwd() {
    return new V3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
  }
  function inputDir(preserveMagnitude = false) {
    const [ix, iz] = controls.movement?.() ?? [
      Number(controls.held('right')) - Number(controls.held('left')),
      Number(controls.held('fwd')) - Number(controls.held('back')),
    ];
    const length = Math.hypot(ix, iz);
    if (!length) return null;
    const scale = preserveMagnitude ? Math.max(1, length) : length;
    const sin = Math.sin(view.yaw),
      cos = Math.cos(view.yaw);
    return new V3((cos * ix - sin * iz) / scale, 0, (-sin * ix - cos * iz) / scale);
  }
  function pickTarget(id) {
    if (P.lock && P.lock.hp > 0 && hasLineTo(P.lock)) return P.lock;
    const ref = id || fwd();
    let best = null,
      bs = 1e9;
    for (const e of E) {
      if (e.hp <= 0) continue;
      const dx = e.pos.x - P.pos.x,
        dz = e.pos.z - P.pos.z,
        d = Math.hypot(dx, dz);
      if (d > 10 || Math.abs(e.pos.y - P.pos.y) > 8) continue;
      const dot = (dx * ref.x + dz * ref.z) / (d || 1);
      if (dot < 0.2 || !hasLineTo(e)) continue;
      const s = d * (2 - dot);
      if (s < bs) {
        bs = s;
        best = e;
      }
    }
    return best;
  }
  function tryAttack(opening) {
    const input = P.queuedAttack;
    if (!input || !beginAttack(P.offense, !P.grounded)) return false;
    const air = !P.grounded,
      id = inputDir();
    const target = pickTarget(id);
    let a;
    if (input.kind === 'H') {
      const finish =
        !air &&
        !target?.boss &&
        target?.vulnerable > 0 &&
        target.hp <= 34 &&
        P.pos.distanceTo(target.pos) < 3;
      const branch = !air && P.st === 'atk' && P.list === 'G' && P.step >= 1;
      a = air ? SL : input.charged ? chargedAttack : finish ? finisherAttack : branch ? breakerAttack : LA;
      P.step = 0;
      P.list = air ? 'S' : 'U';
    } else if (opening === 'parkour') {
      a = railAttack;
      P.step = 2;
      P.list = 'A';
    } else if (opening === 'rush' && !air) {
      a = rushAttack;
      P.step = 2;
      P.list = 'G';
    } else {
      const list = air ? AA : GA,
        key = air ? 'A' : 'G';
      P.step = P.st === 'atk' && P.list === key ? Math.min(P.step + 1, list.length - 1) : 0;
      P.list = key;
      a = list[P.step];
    }
    P.st = 'atk';
    P.t = 0;
    P.atk = a;
    P.attackContact = false;
    P.hit.clear();
    P.fxDone = 0;
    P.slamGo = 0;
    P.lgo = 0;
    P.queuedAttack = null;
    const T = a.slam ? null : target;
    let dir = id || fwd(),
      sp = a.lunge * 0.5;
    if (T) {
      const dx = T.pos.x - P.pos.x,
        dz = T.pos.z - P.pos.z,
        d = Math.hypot(dx, dz) || 1;
      dir = new V3(dx / d, 0, dz / d);
      sp = d > 1.5 ? Math.min((d - 1.3) * 11, a.lunge * 3.2) : a.lunge * 0.2;
      if (air && a.air) P.vel.y = clamp((T.pos.y - P.pos.y) * 7, -4, 10);
    }
    P.yaw = Math.atan2(dir.x, dir.z);
    if (!a.slam) ((P.vel.x = dir.x * sp), (P.vel.z = dir.z * sp));
    else P.vel.x = P.vel.z = 0;
    if (air && a.air && !T) P.vel.y = Math.max(P.vel.y * 0.2, 2);
    return true;
  }
  function queueAttack(kind, charged = false) {
    const { offense, atk } = P;
    if (P.st === 'charge' && kind !== 'H') return;
    if (P.queuedAttack || offense.recovery > offenseTiming.buffer) return;
    if (!P.grounded && offense.airStrikes >= offenseTiming.airLimit) return;
    let time = offenseTiming.buffer;
    if (P.st === 'atk') {
      if (atk.slam) return;
      const canLink = !atk.endsChain && canAttack(offense, !P.grounded);
      if (canLink) time = Math.max(time, atk.ch - P.t + 0.10);
      else {
        const animationLeft = atk.dur - P.t;
        if (animationLeft > 0.14) return;
        time += Math.max(0, animationLeft);
      }
    }
    P.queuedAttack = { kind, charged, time };
  }
  function finishStrike(attack, time) {
    const animationLeft = attack.slam ? 0 : Math.max(0, attack.dur - time);
    const afterImpact = attack.slam ? 0 : time - attack.he;
    finishAttack(P.offense, P.attackContact, !!attack.endsChain, animationLeft, afterImpact);
  }
  function startDash() {
    if (!spendDash(P.dash)) return false;
    const air = !P.grounded;
    const id = inputDir(),
      T = pickTarget(id);
    let dir = id || fwd();
    P.homing = false;
    if (T) {
      const dx = T.pos.x - P.pos.x,
        dz = T.pos.z - P.pos.z,
        d = Math.hypot(dx, dz) || 1,
        td = new V3(dx / d, 0, dz / d);
      if (!id || td.dot(id) > 0.5) {
        dir = td;
        P.homing = true;
        P.tgt = T;
      }
    }
    P.st = 'dash';
    P.dbuf = 0;
    P.parkourTime = 1.25;
    P.t = 0;
    P.dd.copy(dir);
    P.dair = air;
    P.dur = P.homing ? move.dash.homingDuration : move.dash.duration;
    P.yaw = Math.atan2(dir.x, dir.z);
    if (air && !P.homing) P.vel.y = 0;
    view.fovKick = Math.max(view.fovKick, 12);
    P.inv = Math.max(P.inv, 0.14);
    if (!air) fx.dust(P.pos.x, P.pos.y + 0.1, P.pos.z, 6, 3.5);
    audio.play('dash', P.homing);
    return true;
  }
  function startDodge() {
    const id = inputDir(),
      dir = id || fwd().negate();
    P.st = 'dodge';
    P.t = 0;
    P.dd.copy(dir);
    P.inv = 0.3;
    P.ebuf = 0;
    P.vel.y *= 0.3;
    P.yaw = id ? Math.atan2(dir.x, dir.z) : Math.atan2(-dir.x, -dir.z);
    audio.play('dodge');
  }
  function tryEvasion() {
    if (P.ebuf <= 0) return P.dbuf > 0 && startDash();
    startDodge();
    return true;
  }
  function tryJump() {
    if (P.jbuf <= 0) return false;
    if (P.coy > 0) {
      P.vel.y = move.jump.first;
      P.coy = 0;
      P.gesture = 'jump';
      audio.play('jump');
      fx.dust(P.pos.x, P.pos.y + 0.1, P.pos.z, 5, 2.6);
    } else if (P.jumps > 0) {
      P.jumps--;
      P.vel.y = move.jump.second;
      P.gesture = 'double';
      audio.play('djump');
      fx.burst(P.pos.x, P.pos.y + 0.2, P.pos.z, 5, fx.SM2);
    } else return false;
    P.takeoff = 0.28;
    if (!P.jumpHeld) P.vel.y *= 0.65;
    P.jbuf = 0;
    P.grounded = false;
    return true;
  }

  function startMantle(o, n, vault = false) {
    P.st = vault ? 'vault' : 'mantle';
    P.parkourTime = 1.5;
    P.boostTime = 0;
    P.traverseSpeed = Math.hypot(P.vel.x, P.vel.z);
    P.t = 0;
    P.mn = n.clone();
    P.m0 = P.pos.clone();
    P.m1 = new V3(P.pos.x - n.x * (P.r + 0.5), o.h, P.pos.z - n.z * (P.r + 0.5));
    P.mh = o.h;
    P.jbuf = 0;
    P.vel.set(0, 0, 0);
    P.jumps = 1;
    P.queuedAttack = null;
    P.dbuf = 0;
    audio.play('mantle');
    fx.dust(P.pos.x, P.pos.y + 1, P.pos.z, 4, 1.5);
  }
  function startSlide(direction) {
    P.st = 'slide';
    P.t = 0;
    P.slideBuffer = 0;
    P.dd.copy(direction || fwd());
    P.slideSpeed = Math.max(Math.hypot(P.vel.x, P.vel.z), move.slide.entrySpeed);
    P.parkourTime = 1.25;
    audio.play('slide');
  }

  function hasLineTo(enemy) {
    return physics.unobstructed?.(P.pos, enemy.pos, 1.0) ?? true;
  }

  function hurt(e, attack, dir) {
    const counter = P.counter > 0;
    const guard = e.guard && e.vulnerable <= 0 && !e.pattern;
    const shielded = e.boss && e.vulnerable <= 0;
    let damage = attack.dmg * (counter ? 1.8 : 1);
    if (guard) {
      e.posture -= (attack.posture ?? 10) * (counter ? 1.6 : 1);
      if (e.posture > 0) {
        audio.play('block');
        e.flash = 0.08;
        feedback.freeze = Math.max(feedback.freeze, 0.035);
        fx.burst(e.pos.x, e.pos.y + 1, e.pos.z, 5, fx.SM2);
        if (!attack.guardBreak) return true;
        damage *= 0.6;
      } else {
        e.vulnerable = 3.6;
        style?.award('posture', 63);
        audio.play('breakGuard');
        hud.message('POSTURA QUEBRADA');
      }
    }
    if (shielded) damage *= attack.guardBreak ? 0.6 : 0.33;
    else if (e.boss) damage *= 1.23;
    if (counter) {
      P.counter = 0;
      hud.message('CONTRA-ATAQUE!');
      audio.play('counter');
    }

    e.jg = e.grounded ? 0 : (e.jg || 0) + 1;
    const scale = e.jg > 6 ? 0.35 : 1;
    if (counter) e.pressure = e.poise = 0;
    const armored = e.boss || e.poise > 0 || (e.pattern && e.guard && e.vulnerable <= 0);
    e.m.sq = armored ? 0.9 : 0.73;
    e.hp -= damage;
    e.firstHit ??= 0;
    e.flash = 0.13;
    if (!armored) {
      e.pressure++;
      e.pressureWindow = 1.05;
      const recovering = e.pressure >= offenseTiming.sequenceLimit;
      if (recovering) {
        e.poise = 0.87;
        e.pressure = 0;
      }
      e.stun = recovering ? Math.min(0.18, attack.stun) : attack.stun;
      e.pattern = null;
      e.ast = 0;
      const force = attack.kb * (attack.reaction === 'crush' ? 1.12 : 1) * (recovering ? 0.4 : 1);
      e.vel.x = dir.x * force;
      e.vel.z = dir.z * force;
      if (attack.lift) e.vel.y = attack.lift * scale * (recovering ? 0.48 : 1);
      else if (!e.grounded) e.vel.y = Math.max(e.vel.y, 2.5);
      e.yaw = Math.atan2(-dir.x, -dir.z);
    }

    const big = damage >= 14 || attack.finish;
    const stop = attack.hitstop ?? (big ? 0.08 : 0.045);
    feedback.freeze = Math.max(feedback.freeze, shielded ? Math.min(0.025, stop) : stop);
    view.shake = Math.max(view.shake, big ? 0.35 : 0.15);
    if (big) feedback.glitch = Math.max(feedback.glitch, 0.18);
    P.combo++;
    P.comboT = 2.2;
    if (style) {
      const air = !P.grounded && !e.grounded;
      style.award(counter ? 'counter-hit' : (attack.id ?? 'shock'), 12 + damage + (air ? 14 : 0));
      if (P.parkourTime > 0) {
        style.award('parkour-hit', 20);
        P.parkourTime = 0;
      }
      P.score = style.score;
    } else P.score += damage * P.combo;
    fx.burst(e.pos.x, e.pos.y + 1, e.pos.z, big ? 10 : 5, fx.SM);
    fx.impact(e, { dmg: damage }, big);
    audio.play('hit', { big, combo: P.combo });
    if (e.hp <= 0) {
      style?.award(
        attack.finish ? 'finisher' : e.firstHit < 3 ? 'quick-kill' : 'kill',
        attack.finish ? 78 : 42,
      );
      audio.play(attack.finish ? 'finish' : 'kill');
      e.hp = 0;
      e.dead = 2.4;
      e.pattern = null;
      e.vel.y = Math.max(e.vel.y, 4);
      if (P.lock === e) P.lock = null;
      onEnemyDown?.(e);
    }
    return true;
  }
  function hitCheck(a) {
    const fx = Math.sin(P.yaw),
      fz = Math.cos(P.yaw);
    for (const e of E) {
      if (e.hp <= 0 || P.hit.has(e) || !hasLineTo(e)) continue;
      const dx = e.pos.x - P.pos.x,
        dz = e.pos.z - P.pos.z,
        d = Math.hypot(dx, dz),
        dy = e.pos.y - P.pos.y;
      if (d > a.range + e.r || dy < -1.8 || dy > 2.6) continue;
      if (d > 0.01 && (dx * fx + dz * fz) / d < -0.15) continue;
      P.hit.add(e);
      P.attackContact = hurt(e, a, d > 0.01 ? new V3(dx / d, 0, dz / d) : new V3(fx, 0, fz)) || P.attackContact;
    }
  }
  function shock() {
    audio.play('shock');
    fx.burst(P.pos.x, P.pos.y + 0.2, P.pos.z, 16, fx.SM);
    view.shake = 0.7;
    feedback.freeze = 0.08;
    for (const e of E) {
      if (e.hp <= 0 || P.hit.has(e) || !hasLineTo(e)) continue;
      const dx = e.pos.x - P.pos.x,
        dz = e.pos.z - P.pos.z,
        d = Math.hypot(dx, dz);
      if (d < 3.8 && Math.abs(e.pos.y - P.pos.y) < 2) {
        P.hit.add(e);
        P.attackContact = hurt(
          e,
          { id: 'shock', dmg: 11, posture: 24, hitstop: 0.06, guardBreak: true, kb: 9, lift: 6, stun: 0.7 },
          new V3(dx / (d || 1), 0, dz / (d || 1)),
        ) || P.attackContact;
      }
    }
  }

  /* ---------- efeitos ---------- */
  function playerStep(dt) {
    const activeStrike = P.st === 'atk' ? P.atk : null;
    advanceOffense(P.offense, dt, !!activeStrike, P.grounded);
    P.jbuf -= dt;
    P.dbuf -= dt;
    P.ebuf -= dt;
    P.slideBuffer -= dt;
    P.rollBuffer -= dt;
    P.pbuf -= dt;
    P.brake *= Math.exp(-8 * dt);
    P.takeoff = Math.max(0, P.takeoff - dt);
    P.landing = Math.max(0, P.landing - dt);
    if (P.heavyHeld) {
      P.heavyTime += dt;
      if (P.heavyTime >= 0.3 && P.grounded && P.st === 'free' && !P.queuedAttack && canAttack(P.offense, false)) {
        P.st = 'charge';
        P.t = 0;
        audio.play('charge');
      }
    }
    P.parkourTime -= dt;
    P.boostTime = Math.max(0, P.boostTime - dt);
    if (P.queuedAttack && (P.queuedAttack.time -= dt) <= 0) P.queuedAttack = null;
    P.inv -= dt;
    P.t += dt;
    const strikeTime = P.t;
    P.comboT -= dt;
    P.counter -= dt;
    P.wcool -= dt;
    advanceDash(P.dash, dt, P.grounded && !['dash', 'vault', 'mantle'].includes(P.st));
    if (P.comboT <= 0) P.combo = 0;
    if (P.grounded) {
      P.coy = move.jump.coyote;
      P.jumps = 1;
    } else P.coy -= dt;
    const movementInput = inputDir(true);
    const id = movementInput?.clone().normalize();
    const has = !!id;
    let gs = 1;
    const a = P.atk;
    const act = () => {
      if (engageParry() || tryGrind(id)) return true;
      if (P.slideBuffer > 0 && P.grounded && (id || Math.hypot(P.vel.x, P.vel.z) > move.slide.minimumSpeed)) {
        startSlide(id);
        return true;
      }
      if (tryEvasion()) return true;
      if (tryAttack()) return true;
      if (tryJump()) return true;
      return false;
    };
    if (P.st === 'free') {
      if (P.grounded && has) P.rn += dt;
      else if (P.grounded) P.rn = Math.max(0, P.rn - dt * 4);
      const { speeds, thresholds } = move.run;
      const tier = P.rn >= thresholds[1] ? speeds[2] : P.rn >= thresholds[0] ? speeds[1] : speeds[0];
      if (tier > P.tier) {
        view.fovKick = Math.max(view.fovKick, 9);
        fx.dust(P.pos.x, P.pos.y + 0.1, P.pos.z, 6, 3);
      }
      P.tier = tier;
      P.cur += clamp((has ? tier : move.run.speeds[0]) - P.cur, -40 * dt, 7 * dt);
      P.speed = P.cur;
      const top = P.cur;
      if (has) {
        let ac = P.grounded ? move.run.acceleration : move.run.air;
        if (P.boostTime > 0) ac *= 0.30;
        if (P.vel.x * id.x + P.vel.z * id.z < 0) {
          P.brake = Math.max(P.brake, Math.hypot(P.vel.x, P.vel.z));
          ac *= 2.2;
          if (P.grounded) P.rn = 0;
        }
        approach(P.vel, movementInput.x * top, movementInput.z * top, ac * dt);
      } else approach(P.vel, 0, 0, (P.grounded ? move.run.braking : move.run.airBraking) * dt);
      const T = P.lock && P.lock.dead <= 0 ? P.lock : null;
      if (T) P.yaw = aLerp(P.yaw, Math.atan2(T.pos.x - P.pos.x, T.pos.z - P.pos.z), 1 - Math.exp(-18 * dt));
      else if (has) P.yaw = aLerp(P.yaw, Math.atan2(id.x, id.z), 1 - Math.exp(-20 * dt));
      gs = P.vel.y < 0 ? move.jump.fallGravity : 1;
      const wb = P.wb,
        wk = P.wk;
      if (
        P.grounded &&
        P.jbuf > 0 &&
        wb &&
        wk &&
        has &&
        id.dot(wk) < -0.55 &&
        wb.h - P.pos.y <= move.vault.maxHeight
      )
        startMantle(wb, wk, true);
      else if (!P.grounded && wb && wk && has && id.dot(wk) < -0.3 && P.pos.y >= wb.h - 2.05)
        startMantle(wb, wk);
      else if (!P.grounded && P.wn && P.wcool <= 0 && has && id.dot(P.wn) < -0.35) {
        P.st = 'wall';
        P.parkourTime = 1.5;
        P.t = 0;
        P.wnn = P.wn.clone();
        P.wd = 0;
        fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, 6, fx.SM2);
      } else act();
    } else if (P.st === 'grind') {
      const { track, progress, sign, speed } = P.rail;
      const next = progress + (sign * speed * dt) / track.length;
      railNext.copy(track.a).addScaledVector(track.vector, clamp(next, 0, 1));
      const clear = physics.unobstructed?.(P.pos, railNext, 0.75) ?? true;
      if (clear) {
        P.pos.copy(railNext);
        P.rail.progress = next;
        P.vel.copy(track.flat).multiplyScalar(speed * sign);
        P.yaw = Math.atan2(P.vel.x, P.vel.z);
        P.parkourTime = 1.3;
        if (Math.floor(P.t * 27) !== Math.floor((P.t - dt) * 27))
          fx.burst(P.pos.x, P.pos.y + 0.05, P.pos.z, 2, fx.SM);
        if (Math.floor(P.t * 10) !== Math.floor((P.t - dt) * 10)) audio.play('rail');
      }
      if (P.queuedAttack && canAttack(P.offense, true)) {
        finishGrind(true);
        tryAttack('parkour');
      } else if (P.dbuf > 0 && canDash(P.dash)) {
        finishGrind();
        startDash();
      } else if (P.jbuf > 0) finishGrind(true, id);
      else if (!clear || next < 0 || next > 1) finishGrind();
    } else if (P.st === 'parry') {
      approach(P.vel, 0, 0, 32 * dt);
      if (P.t >= 0.29) {
        P.st = 'free';
        act();
      }
    } else if (P.st === 'charge') {
      approach(P.vel, id ? id.x * 2.7 : 0, id ? id.z * 2.7 : 0, 32 * dt);
      if (P.queuedAttack?.kind === 'H' && tryAttack()) {
        /* O golpe assume o estado. */
      }
      else if (P.ebuf > 0) {
        P.heavyHeld = false;
        startDodge();
      } else if (P.dbuf > 0 && startDash()) {
        P.heavyHeld = false;
      } else if (engageParry()) P.heavyHeld = false;
      else if (!P.heavyHeld && !P.queuedAttack) P.st = 'free';
    } else if (P.st === 'atk') {
      const k = Math.exp(-9 * dt);
      P.vel.x *= k;
      P.vel.z *= k;
      gs = a.slam ? 0 : P.grounded ? 1 : 0.22;
      if (a.slam) {
        if (!P.slamGo) {
          P.vel.y = 1.5;
          if (P.t >= a.hs) {
            P.vel.y = -30;
            P.slamGo = 1;
          }
        }
      }
      if (a.launch && !P.lgo && P.t >= a.hs) {
        P.vel.y = 15.5;
        P.lgo = 1;
        P.grounded = false;
      }
      if (!P.fxDone && P.t >= a.hs) {
        fx.slashFx(P, a);
        audio.play('swing', { attack: a, step: P.step });
        P.fxDone = 1;
      }
      if (P.t >= a.hs && P.t <= a.he) hitCheck(a);
      const exitAt = P.attackContact && !a.endsChain ? Math.max(a.he, a.cancel - 0.065) : a.cancel;
      if (movementInput && P.grounded && P.t >= exitAt) {
        approach(P.vel, movementInput.x * 5, movementInput.z * 5, 42 * dt);
      }
      if (a.slam && P.slamGo && P.grounded) {
        shock();
        P.st = 'free';
      } else if (P.t >= exitAt && (engageParry() || tryEvasion() || tryJump())) {
        if (P.st === 'atk') P.st = 'free'; // Saída pelo salto.
      } else if (P.attackContact && !a.endsChain && P.t >= a.ch && tryAttack()) {
        /* O próximo golpe começa após o contato. */
      } else if (P.t >= a.dur) P.st = 'free';
    } else if (P.st === 'dash') {
      const T = P.homing && P.tgt && P.tgt.dead <= 0 ? P.tgt : null;
      let arrive = false;
      if (T) {
        const dx = T.pos.x - P.pos.x,
          dz = T.pos.z - P.pos.z,
          d = Math.hypot(dx, dz) || 1;
        P.dd.set(dx / d, 0, dz / d);
        P.yaw = Math.atan2(dx, dz);
        P.vel.y = clamp((T.pos.y - P.pos.y) * 10, -16, 16);
        arrive = d < 1.7 && Math.abs(T.pos.y - P.pos.y) < 2;
      } else if (P.dair) P.vel.y = 0;
      const sp = move.dash.speed * Math.max(0.55, 1 - 0.45 * (P.t / P.dur));
      P.vel.x = P.dd.x * sp;
      P.vel.z = P.dd.z * sp;
      gs = P.dair || T ? 0 : 1;
      if (((P.t * 60) | 0) % 3 === 0) fx.streak(P);
      if (P.t > 0.06 && tryAttack('rush')) {
        /* O golpe assume o estado. */
      }
      else if (P.t > 0.04 && tryJump()) {
        const sp = move.dash.jumpSpeed;
        P.vel.x = P.dd.x * sp;
        P.vel.z = P.dd.z * sp;
        P.st = 'free';
        view.fovKick = 18;
        fx.dust(P.pos.x, P.pos.y + 0.2, P.pos.z, 5, 3);
      } else if (P.t >= P.dur || arrive) {
        P.vel.x = P.dd.x * (arrive ? 4 : 14);
        P.vel.z = P.dd.z * (arrive ? 4 : 14);
        if (arrive) P.vel.y = 0;
        P.st = 'free';
      }
    } else if (P.st === 'slide' || P.st === 'roll') {
      const rolling = P.st === 'roll';
      const duration = rolling ? move.roll.duration : move.slide.duration;
      if (id) P.dd.lerp(id, 1 - Math.exp(-move.slide.steer * dt)).normalize();
      P.slideSpeed = Math.max(0, P.slideSpeed - move.slide.braking * dt);
      P.vel.x = P.dd.x * P.slideSpeed;
      P.vel.z = P.dd.z * P.slideSpeed;
      P.yaw = Math.atan2(P.dd.x, P.dd.z);
      if (P.t > 0.14 && tryAttack('rush')) {
        /* O golpe assume o estado. */
      }
      else if (P.dbuf > 0 && P.t > 0.11 && startDash()) {
        /* O dash assume o movimento. */
      } else if (tryJump() || P.t >= duration || !P.grounded) P.st = 'free';
    } else if (P.st === 'dodge') {
      const f = 1 - P.t / 0.28;
      P.vel.x = P.dd.x * 24 * Math.max(f, 0);
      P.vel.z = P.dd.z * 24 * Math.max(f, 0);
      gs = P.grounded ? 1 : 0.4;
      if (P.t > 0.1 && tryJump()) P.st = 'free';
      else if (P.t > 0.14 && tryAttack()) {
        /* O golpe assume o estado. */
      }
      else if (P.t > 0.14 && P.dbuf > 0 && startDash());
      if (P.st === 'dodge' && P.t >= 0.28) P.st = 'free';
    } else if (P.st === 'wall' && tryAttack('parkour')) {
      /* O golpe assume o estado. */
    } else if (P.st === 'wall') {
      const n = P.wnn,
        tg = new V3(-n.z, 0, n.x);
      if (id && Math.abs(id.dot(tg)) > 0.2) P.wd = Math.sign(id.dot(tg));
      if (!P.wd) P.wd = 1;
      P.vel.set(
        tg.x * P.wd * P.speed * 1.1 - n.x * 4,
        P.t < 0.55 ? 7 : P.t < 0.9 ? 1 : -3,
        tg.z * P.wd * P.speed * 1.1 - n.z * 4,
      );
      gs = 0;
      P.wsp = (P.wsp || 0) - dt;
      if (P.wsp <= 0) {
        P.wsp = 0.06;
        fx.dust(P.pos.x - n.x * 0.45, P.pos.y + 0.4, P.pos.z - n.z * 0.45, 2, 1.4, 1.1);
      }
      P.yaw = Math.atan2(tg.x * P.wd, tg.z * P.wd);
      P.wsd = Math.sign(-(n.x * Math.cos(P.yaw) - n.z * Math.sin(P.yaw))) || 1;
      if (P.wn) P.wnn = P.wn.clone();
      if (P.jbuf > 0) {
        P.vel.set(
          P.wnn.x * move.wall.jumpAway + tg.x * P.wd * move.wall.jumpForward,
          move.wall.jumpUp,
          P.wnn.z * move.wall.jumpAway + tg.z * P.wd * move.wall.jumpForward,
        );
        P.jumps = 1;
        P.jbuf = 0;
        P.wcool = move.wall.cooldown;
        P.takeoff = 0.28;
        P.gesture = 'wall-jump';
        P.parkourTime = 1.5;
        P.rn += 0.8;
        P.st = 'free';
        P.yaw = Math.atan2(P.wnn.x, P.wnn.z);
        fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, 8, fx.SM2);
        view.fovKick = 10;
      } else if (P.dbuf > 0 && startDash()) {
        /* O dash assume o estado do jogador. */
      } else if (P.wb && P.wk && !P.wn && P.t > 0.08 && P.pos.y >= P.wb.h - 2.1) startMantle(P.wb, P.wk);
      else if (!P.wn && P.t > 0.08) {
        P.st = 'free';
        if (P.vel.y > 0) P.vel.y = 7;
      } else if (P.t > move.wall.duration || !id || P.grounded) P.st = 'free';
    } else if (P.st === 'mantle' || P.st === 'vault') {
      const traverse = P.st === 'vault' ? move.vault : move.mantle;
      const u = clamp(P.t / traverse.duration, 0, 1),
        up = es(clamp(u / 0.6, 0, 1)),
        fw = es(clamp((u - 0.45) / 0.55, 0, 1));
      P.pos.set(
        P.m0.x + (P.m1.x - P.m0.x) * fw,
        P.m0.y + (P.mh - P.m0.y) * up,
        P.m0.z + (P.m1.z - P.m0.z) * fw,
      );
      P.vel.set(0, 0, 0);
      gs = 0;
      P.yaw = Math.atan2(-P.mn.x, -P.mn.z);
      if (u >= 1) {
        P.st = 'free';
        P.pos.y = P.mh;
        const exitSpeed = Math.max(traverse.exitSpeed, Math.min(14, P.traverseSpeed));
        P.vel.set(-P.mn.x * exitSpeed, 0, -P.mn.z * exitSpeed);
        P.rn = Math.max(P.rn, move.run.thresholds[0]);
        fx.dust(P.pos.x, P.pos.y + 0.1, P.pos.z, 6, 2.5);
      }
    } else if (P.st === 'hurt') {
      approach(P.vel, 0, 0, 20 * dt);
      if (P.t > 0.3) P.st = 'free';
    }
    const was = P.grounded,
      vy = P.vel.y;
    if (P.st !== 'mantle' && P.st !== 'vault' && P.st !== 'grind') physics.move(P, dt, gs);
    if (P.grounded) {
      const pad = physics.jumpPadAt(P.pos);
      if (pad) {
        P.vel.y = pad.power;
        P.grounded = false;
        P.st = 'free';
        P.coy = 0;
        P.jumps = 1;
        P.parkourTime = 1.5;
        view.fovKick = 14;
        fx.burst(P.pos.x, P.pos.y + 0.2, P.pos.z, 12, fx.SM2);
        hud.message('IMPULSO!');
        audio.play('djump');
      }
    }
    if (
      P.grounded &&
      !was &&
      (P.st === 'free' || P.st === 'dodge' || (P.st === 'atk' && a?.slam)) &&
      vy < -move.roll.minimumFall &&
      P.rollBuffer > 0
    ) {
      if (P.st === 'atk') shock();
      startSlide(id || fwd());
      P.st = 'roll';
      P.slideSpeed = Math.max(P.slideSpeed, move.roll.speed);
      P.rollBuffer = P.ebuf = 0;
      P.inv = Math.max(P.inv, 0.2);
      hud.message('ROLAMENTO!');
    }
    if (P.grounded && !was && vy < -5) P.landing = 0.19;
    if (P.grounded && !was && vy < -9) {
      fx.dust(P.pos.x, P.pos.y + 0.1, P.pos.z, 9, clamp(-vy * 0.25, 2, 6), 1.5);
      view.dip = Math.min(0.55, -vy * 0.022);
      if (P.st === 'roll') view.dip *= 0.4;
      else if (P.st === 'free' && vy < -22) {
        P.vel.x *= 0.5;
        P.vel.z *= 0.5;
      }
    }
    if (activeStrike && P.st !== 'atk') finishStrike(activeStrike, strikeTime);
    // empurra jogador para fora dos inimigos
    for (const e of E) {
      if (e.dead > 0 || Math.abs(e.pos.y - P.pos.y) > 1.5) continue;
      const dx = P.pos.x - e.pos.x,
        dz = P.pos.z - e.pos.z,
        d = Math.hypot(dx, dz),
        m = P.r + e.r;
      if (d < m && d > 0.001) {
        P.pos.x += (dx / d) * (m - d);
        P.pos.z += (dz / d) * (m - d);
      }
    }
  }
  function animPlayer(rdt, alpha) {
    const m = P.m,
      at = P.st === 'atk' ? P.atk : null,
      spd = Math.hypot(P.vel.x, P.vel.z);
    m.g.position.lerpVectors(P.previous, P.pos, alpha);
    m.g.rotation.y = P.yaw;
    m.side = P.wsd || 1;
    const py = m.py === undefined ? P.yaw : m.py,
      dy = ((((P.yaw - py + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    m.py = P.yaw;
    const turn = dy / Math.max(rdt, 0.001);
    const ln = P.st === 'free' && P.grounded ? clamp(-turn * 0.05, -0.4, 0.4) * Math.min(1, spd / 7) : 0;
    m.ln = (m.ln || 0) + (ln - (m.ln || 0)) * Math.min(1, 10 * rdt);
    if (P.grounded && P.st === 'free' && spd > 9) {
      m.dt = (m.dt || 0) - rdt;
      if (m.dt <= 0) {
        m.dt = 0.1;
        const f = fwd();
        fx.dust(P.pos.x - f.x * 0.3, P.pos.y + 0.08, P.pos.z - f.z * 0.3, 1, 1.2, 1);
      }
    }
    animRig(
      m,
      {
        spd,
        air: !P.grounded,
        vy: P.vel.y,
        mode: P.st === 'vault' ? 'mantle' : P.st,
        t: P.t,
        u: clamp(P.t / (P.st === 'vault' ? move.vault.duration : move.mantle.duration), 0, 1),
        lean: m.ln,
        brake: P.brake,
        takeoff: P.takeoff,
        gesture: P.gesture,
        landing: P.landing,
        at,
        step: P.step,
        col: P.step % 2 ? [0.7, 0.4, 1] : [0.3, 0.75, 1],
        trail: at
          ? P.t >= at.hs - 0.04 && P.t <= at.he + 0.16
          : P.st === 'dash' || (P.st === 'free' && spd > 22),
        tw: 1,
        spin: at && at.spin ? clamp((P.t - at.hs) / 0.3, 0, 1) * Math.PI * 2 : 0,
      },
      rdt,
    );
    m.mats.forEach((x) =>
      x.emissive.setHex(P.counter > 0 && P.st === 'free' ? 0x5a4a10 : P.inv > 0 ? 0x1a5a66 : 0),
    );
  }

  let _pg = true,
    _pvy = 0,
    _pst = 'free',
    _stepT = 0,
    _wallT = 0,
    _plock = null;
  function playMovementSounds(rdt) {
    const spd = Math.hypot(P.vel.x, P.vel.z),
      slamEnd = _pst === 'atk' && P.atk && P.atk.slam;
    if (P.grounded && !_pg && _pvy < -5 && !slamEnd) audio.play('land', clamp((-_pvy - 5) / 22, 0, 1));
    if (P.grounded && P.st === 'free' && spd > 2) {
      _stepT -= rdt;
      if (_stepT <= 0) {
        _stepT = clamp(0.46 - spd * 0.0155, 0.2, 0.4);
        audio.play('step', {
          intensity: clamp(spd / 14, 0.3, 1),
          surface: physics.groundSurface?.(P.pos) ?? 'concreto',
        });
      }
    } else _stepT = Math.min(_stepT, 0.06);
    if (P.st === 'wall') {
      if (_pst !== 'wall') {
        audio.play('wallGrab');
        _wallT = 0.09;
      }
      _wallT -= rdt;
      if (_wallT <= 0) {
        _wallT = 0.09;
        audio.play('wallRun');
      }
    }
    if (_pst === 'wall' && P.st === 'free' && P.vel.y > 12) audio.play('wallJump');
    if (P.lock !== _plock) {
      if (P.lock) audio.play('lock');
      else if (_plock && _plock.dead <= 0) audio.play('unlock');
      _plock = P.lock;
    }
    _pg = P.grounded;
    _pvy = P.vel.y;
    _pst = P.st;
  }

  function press(action) {
    switch (action) {
      case 'jump':
        P.jbuf = move.jump.buffer;
        P.jumpHeld = true;
        break;
      case 'dash':
        P.dbuf = move.dash.buffer;
        break;
      case 'dodge':
        P.ebuf = 0.14;
        P.rollBuffer = move.roll.buffer;
        break;
      case 'slide':
        P.slideBuffer = 0.24;
        P.rollBuffer = move.roll.buffer;
        break;
      case 'atk':
        queueAttack('L');
        break;
      case 'heavy':
        if (!P.heavyHeld) {
          P.heavyHeld = true;
          P.heavyTime = 0;
        }
        break;
      case 'parry':
        P.pbuf = 0.15;
        break;
      case 'lock': {
        if (P.lock) {
          P.lock = null;
          break;
        }
        let nearest = 26;
        for (const enemy of E) {
          if (enemy.hp <= 0) continue;
          const distance = Math.hypot(enemy.pos.x - P.pos.x, enemy.pos.z - P.pos.z);
          if (distance < nearest) {
            nearest = distance;
            P.lock = enemy;
          }
        }
        break;
      }
      case 'swap': {
        const candidates = E.filter(
          (enemy) => enemy.hp > 0 && Math.hypot(enemy.pos.x - P.pos.x, enemy.pos.z - P.pos.z) < 26,
        );
        if (!candidates.length) break;
        const angle = (enemy) => Math.atan2(enemy.pos.x - P.pos.x, enemy.pos.z - P.pos.z);
        candidates.sort((a, b) => angle(a) - angle(b));
        P.lock = candidates[(candidates.indexOf(P.lock) + 1) % candidates.length];
      }
    }
  }

  function takeHit(enemy) {
    const armored = P.st === 'atk' && P.atk?.armor && P.t < P.atk.he;
    P.hp -= (enemy.damage ?? 9) * (armored ? 0.6 : 1);
    if (armored && P.hp > 0) {
      P.inv = Math.max(P.inv, 0.18);
      hud.flashDamage();
      return;
    }
    if (P.st === 'atk') finishStrike(P.atk, P.t);
    P.queuedAttack = null;
    P.heavyHeld = false;
    P.st = 'hurt';
    P.t = 0;
    const direction = new V3(P.pos.x - enemy.pos.x, 0, P.pos.z - enemy.pos.z).normalize();
    P.vel.set(direction.x * 9, 5, direction.z * 9);
    P.combo = P.rn = P.counter = 0;
    style?.damage();
    view.shake = 0.5;
    feedback.freeze = 0.07;
    P.inv = 0.5;
    feedback.glitch = 1;
    hud.flashDamage();
    audio.play('hurt');
    if (P.hp > 0) return;
    if (onDefeat?.()) return;
    P.hp = P.mhp;
    P.offense = createOffense();
    P.pos.fromArray(spawn);
    P.previous.copy(P.pos);
    P.vel.set(0, 0, 0);
    P.lock = null;
    P.grounded = true;
    view.focus.copy(P.pos).y += 1.2;
    hud.message('Reiniciado');
    audio.play('respawn');
  }

  return {
    step: playerStep,
    draw(dt, alpha, playing) {
      animPlayer(dt, alpha);
      if (playing) playMovementSounds(dt);
    },
    takeHit,
    launch(velocity) {
      if (!P.grounded || !['free', 'slide', 'roll'].includes(P.st)) return false;
      P.st = 'free';
      P.vel.fromArray(velocity);
      P.yaw = Math.atan2(P.vel.x, P.vel.z);
      P.grounded = false;
      P.coy = P.jbuf = 0;
      P.jumps = 1;
      P.boostTime = 0.58;
      P.parkourTime = 2.1;
      P.gesture = 'double';
      P.takeoff = .26;
      view.fovKick = Math.max(view.fovKick, 11);
      fx.burst(P.pos.x, P.pos.y + .25, P.pos.z, 12, fx.SM2);
      audio.play('djump');
      return true;
    },
    reflectHit(enemy, velocity) {
      const direction = new V3(velocity.x, 0, velocity.z).normalize();
      hurt(
        enemy,
        {
          id: 'reflexo',
          dmg: 17,
          posture: 29,
          reaction: 'normal',
          hitstop: 0.046,
          kb: 5,
          lift: 0,
          stun: 0.36,
          guardBreak: true,
        },
        direction,
      );
    },
    deflect(enemy) {
      if (P.st !== 'parry' || P.t > 0.147) return false;
      P.st = 'free';
      P.inv = 0.31;
      P.counter = 1.55;
      openCounterWindow(P.offense);
      if (enemy?.hp > 0) {
        enemy.vulnerable = Math.max(enemy.vulnerable, 0.86);
        if (!enemy.boss) {
          enemy.stun = 0.66;
          enemy.pattern = null;
          enemy.cooldown = 0.68;
        }
      }
      style?.award('parry', 67);
      restoreAirDash();
      feedback.freeze = Math.max(feedback.freeze, 0.075);
      feedback.glitch = Math.max(feedback.glitch, 0.19);
      audio.play('parry');
      hud.message('PARRY');
      fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, 12, fx.SM2);
      return true;
    },
    evade() {
      if (P.st !== 'dodge' || P.t > 0.18) return false;
      P.counter = 1.4;
      openCounterWindow(P.offense);
      style?.award('perfect-dodge', 55);
      restoreAirDash();
      feedback.slow = 0.32;
      feedback.glitch = Math.max(feedback.glitch, 0.1);
      hud.message('ESQUIVA PERFEITA');
      audio.play('pdodge');
      return true;
    },
    press,
    release(action) {
      if (action === 'heavy' && P.heavyHeld) {
        P.heavyHeld = false;
        queueAttack('H', P.heavyTime >= 0.3 && P.grounded);
        return;
      }
      if (action !== 'jump') return;
      P.jumpHeld = false;
      if (P.vel.y > 2 && P.st === 'free') P.vel.y *= move.jump.cut;
    },
    clear() {
      P.jbuf = P.dbuf = P.ebuf = P.rollBuffer = P.slideBuffer = 0;
      P.queuedAttack = null;
      P.jumpHeld = false;
      P.pbuf = P.heavyTime = 0;
      P.heavyHeld = false;
      if (P.st === 'charge') P.st = 'free';
    },
  };
}
