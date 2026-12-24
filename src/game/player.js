import { Vector3 as V3 } from 'three';
import { approach, clamp, smoothstep as es, lerpAngle as aLerp } from '../engine/math';
import {
  groundAttacks as GA,
  airAttacks as AA,
  launchAttack as LA,
  slamAttack as SL,
  rushAttack,
  slideKickAttack,
  breakerAttack,
  finisherAttack,
  chargedAttack,
  railAttack,
} from './attacks';
import { animRig } from './rig';
import { movement as move } from './movement';
import { movementState, steerMomentum } from './locomotion';
import { railPath } from './rail-path';
import { ledgePoints } from './ledge';
import { advanceDash, canDash, createDash, restoreDash, spendDash } from './dash';
import {
  advanceTrick, beginTrick, createTrickSequence, landTricks, linkTrick, maxTricks, trickFromInput, trickPoses,
} from './parkour-tricks';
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
    groundNormal: new V3(0, 1, 0),
    arenaMode: false,
    freestyle: false,
    motionState: 'Idle',
    grip: null,
    mantleEdge: null,
    wallContact: 0,
    fieldBoost: 0,
    fieldShield: 0,
    usedSpringInAir: false,
    tricks: createTrickSequence(),
    trickInput: null,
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
    dodgeCooldown: 0,
    airDodged: false,
    dodgePerfect: false,
    dodgeSpeed: 0,
    dodgeSide: 0,
    dodgeForward: 0,
    slideBuffer: 0,
    slideSpeed: 0,
    slideLean: 0,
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
  onContact,
  onCityStrike,
  rails = [],
  climbs = [],
}) {
  const parkourTricks = () => P.arenaMode || P.freestyle;
  const tracks = rails.map((rail) => {
    const path = railPath(rail);
    const { x, z } = path.chord;
    return { ...path, flat: new V3(x, 0, z).normalize(), horizontal: x * x + z * z };
  });
  const railPoint = new V3();
  const railNext = new V3();
  const railTangent = new V3();
  const glideHeading = new V3();
  function tryGrind(direction) {
    if ((P.slideBuffer <= 0 && P.st !== 'slide') || tracks.length === 0) return false;
    const drift = glideHeading.set(P.vel.x, 0, P.vel.z);
    const heading = direction ?? (drift.lengthSq() >= 4 ? drift.normalize() : null);
    if (!heading) return false;
    let track,
      progress = 0,
      distance = Infinity;
    for (const candidate of tracks) {
      if ((!candidate.cable && !direction) || Math.abs(heading.dot(candidate.flat)) < (candidate.cable ? 0.25 : 0.38)) continue;
      const offset = railPoint.copy(P.pos).sub(candidate.from);
      const t = clamp(candidate.cable
        ? (offset.x * candidate.chord.x + offset.z * candidate.chord.z) / candidate.horizontal
        : offset.dot(candidate.chord) / (candidate.length * candidate.length), 0, 1);
      candidate.curve.getPoint(t, railPoint);
      const gap = railPoint.distanceToSquared(P.pos);
      const reach = candidate.cable ? 1.45 : 0.98;
      if (gap >= Math.min(distance, reach * reach) ||
        (candidate.cable && gap > 0.0025 && !(physics.unobstructed?.(P.pos, railPoint, 0.75) ?? true))) continue;
      track = candidate;
      progress = candidate.progressAt(t);
      distance = gap;
    }
    if (!track) return false;
    const sign = Math.sign(heading.dot(track.flat));
    const speed = clamp(Math.hypot(P.vel.x, P.vel.z) + 4, track.cable ? 15 : 13, track.cable ? 26 : 23);
    P.rail = { track, progress, sign, speed, entry: P.pos.clone() };
    P.st = 'grind';
    P.slideBuffer = 0;
    P.t = 0;
    P.grounded = false;
    P.coy = 0;
    P.parkourTime = 1.6;
    hud.message(track.cable ? 'SURF NO CABO' : 'GRIND');
    audio.play('rail', { speed, cable: track.cable });
    style?.award(track.cable ? 'cable-surf' : 'grind', 16);
    return true;
  }
  function finishGrind(hop = false, heading = null) {
    const rail = P.rail;
    rail.track.curve.getTangentAt(clamp(rail.progress, 0, 1), railTangent);
    const exit = rail.track.cable ? railTangent.setY(0).normalize() : rail.track.flat;
    P.vel.copy(exit).multiplyScalar(rail.sign * rail.speed);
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
      if (parkourTricks()) linkTrick(P.tricks, 'rail');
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
  function movementAxes() {
    return controls.movement?.() ?? [
      Number(controls.held('right')) - Number(controls.held('left')),
      Number(controls.held('fwd')) - Number(controls.held('back')),
    ];
  }
  function inputDir(preserveMagnitude = false) {
    const [ix, iz] = movementAxes();
    const length = Math.hypot(ix, iz);
    if (!length) return null;
    const scale = preserveMagnitude ? Math.max(1, length) : length;
    const sin = Math.sin(view.yaw),
      cos = Math.cos(view.yaw);
    return new V3((cos * ix - sin * iz) / scale, 0, (-sin * ix - cos * iz) / scale);
  }
  function resetTricks() {
    P.tricks = createTrickSequence();
    P.trickInput = null;
  }
  function stepTricks(dt) {
    const ready = !P.grounded && P.st === 'free';
    advanceTrick(P.tricks, dt, ready);
    const input = P.trickInput;
    if (!input) return;
    if (ready && beginTrick(P.tricks, input.trick, P.pos.x, P.pos.z)) {
      P.trickInput = null;
      const {x,y,z}=P.pos;
      fx.pixel?.('star',x,y+1.22,z,5,3,P.vel);
      fx.pixel?.('lobster',x,y+.87,z,2,3.8,P.vel);
      fx.pixel?.('speed',x,y+.7,z,3,1,P.vel);
      const name = trickPoses[input.trick.kind].name.toUpperCase();
      hud.message(`${name} · ${P.tricks.started.length}/${maxTricks}`);
    } else if ((input.time -= dt) <= 0) P.trickInput = null;
  }
  function finishTricks(hardLanding) {
    const linkedPair = P.tricks.source && P.tricks.completed.length === maxTricks;
    const result = landTricks(P.tricks, P.pos.x, P.pos.z, hardLanding);
    resetTricks();
    if (!result) return;
    if (!result.points) {
      hud.message(result.message);
      return;
    }
    const points = Math.round(style?.award(result.family, result.points) ?? result.points);
    const refill = linkedPair && P.arenaUpgrades?.trickCharge && P.dash.available < P.dash.capacity;
    if (refill) restoreDash(P.dash);
    hud.message(`${result.message} · +${points} ESTILO${refill ? ' · +1 DASH' : ''}`);
    fx.burst(P.pos.x, P.pos.y + 0.16, P.pos.z, 7, fx.SM2);
    audio.play('ready');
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
      sweep = opening === 'slide' && input.kind === 'L' && !air,
      id = sweep ? P.dd : inputDir();
    const target = sweep ? null : pickTarget(id);
    let a;
    if (input.kind === 'H') {
      const finish =
        !air &&
        !target?.boss &&
        (target?.vulnerable > 0 || (target?.hp<=20&&!target.guard&&target.stun>0)) &&
        target.hp <= 34 &&
        P.pos.distanceTo(target.pos) < 3;
      const branch = !air && P.st === 'atk' && P.list === 'G' && P.step >= 1;
      a = air ? SL : input.charged ? chargedAttack : finish ? finisherAttack : branch ? breakerAttack : LA;
      P.step = 0;
      P.list = air ? 'S' : 'U';
      if(branch && P.techniques>=1 && !finish && !input.charged)
        a={...breakerAttack,id:'furacao',spin:true,dmg:27,kb:16,lift:7,range:3.3,endsChain:true};
    } else if (sweep) {
      a = slideKickAttack;
      P.step = 0;
      P.list = 'G';
    } else if (opening === 'parkour') {
      a = P.techniques>=2?{...railAttack,id:'cometa',range:3.7,lift:9,dmg:31,spin:true}:railAttack;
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
      sp = sweep ? clamp(P.slideSpeed * 0.86, 7, 16) : a.lunge * 0.5;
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
      T = P.fleeing ? null : pickTarget(id);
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
    if (P.dodgeCooldown > 0 || (!P.grounded && (P.airDodged || P.vel.y < -move.roll.minimumFall))) return false;
    const facing = fwd();
    if (P.lock?.hp > 0) {
      const dx = P.lock.pos.x - P.pos.x;
      const dz = P.lock.pos.z - P.pos.z;
      if (Math.hypot(dx, dz) > 0.1) facing.set(dx, 0, dz).normalize();
    }
    const dir = inputDir() || facing.clone().negate();
    P.st = 'dodge';
    P.evadeFrom??=new V3();
    P.evadeFrom.copy(P.pos).y+=.83;
    P.t = 0;
    P.dd.copy(dir);
    P.yaw = Math.atan2(facing.x, facing.z);
    P.dodgeSide = dir.x * facing.z - dir.z * facing.x;
    P.dodgeForward = dir.dot(facing);
    P.dodgeSpeed = P.grounded ? move.dodge.groundSpeed : move.dodge.airSpeed;
    P.dodgeCooldown = move.dodge.cooldown * (P.arenaUpgrades?.dodge ?? 1);
    P.airDodged = !P.grounded;
    P.dodgePerfect = false;
    P.ebuf = 0;
    P.vel.x = dir.x * P.dodgeSpeed;
    P.vel.z = dir.z * P.dodgeSpeed;
    if (P.grounded) fx.dust(P.pos.x, P.pos.y + 0.06, P.pos.z, 4, 1.75);
    audio.play('dodge');
    return true;
  }
  function tryEvasion() {
    if (P.ebuf > 0 && startDodge()) return true;
    return P.dbuf > 0 && startDash();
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

  const stance = new V3();
  const travelTarget = new V3();
  const contactDirection = new V3();
  const clearTraversal = (from, to) => physics.traversalClear?.(P, from, to) ?? true;
  function startMantle(destination, normal, vault = false, edge = null) {
    if (physics.freeToStand && !physics.freeToStand(destination)) return false;
    const raised = stance.copy(P.pos);
    raised.y = Math.max(P.pos.y, destination.y + .045);
    travelTarget.copy(destination).y = raised.y;
    if (!clearTraversal(P.pos, raised) || !clearTraversal(raised, travelTarget) ||
      !clearTraversal(travelTarget, destination)) return false;
    P.st = vault ? 'vault' : 'mantle';
    P.parkourTime = 1.5;
    P.boostTime = 0;
    P.traverseSpeed = Math.hypot(P.vel.x, P.vel.z);
    P.t = 0;
    P.mn = normal.clone();
    P.m0 = P.pos.clone();
    P.m1 = destination.clone();
    P.mh = raised.y;
    P.mantleEdge = edge;
    P.grip = null;
    P.grounded = false;
    P.coy = 0;
    P.jbuf = 0;
    P.vel.set(0, 0, 0);
    P.jumps = 1;
    P.queuedAttack = null;
    P.dbuf = 0;
    audio.play('mantle');
    fx.dust(P.pos.x, P.pos.y + 1, P.pos.z, 4, 1.5);
    return true;
  }
  function contactAhead(direction) {
    if (P.wb && P.wk && direction.dot(P.wk) < -.22) return { platform: P.wb, normal: P.wk };
    return physics.wallAt?.(P.pos, direction, P.r + .23, .49) ??
      (!P.grounded ? physics.wallAt?.(P.pos, direction, P.r + .23, .92) : null) ??
      // A thin balcony lip can pass between the waist and shoulder probes during a fall.
      (!P.grounded && P.vel.y<0 ? physics.wallAt?.(P.pos, direction, P.r + .23, 1.16) : null);
  }
  function mantleFromWall(platform, normal) {
    const ledge = ledgePoints(platform, normal, P.pos, P.r);
    if(!ledge)return false;
    if(controls.held('interact')&&grabLedge(ledge,platform,true))return true;
    return startMantle(ledge.top,ledge.outward,false,ledge.edge);
  }
  function grabLedge(points,platform,manual=false) {
    const { edge, outward, hang, top } = points;
    if (edge.y < 1.35 || Math.abs(hang.y - P.pos.y) > .23 || (!manual&&P.vel.y > -1) || P.vel.y < move.ledge.maxFall ||
      !clearTraversal(P.pos, hang)) return false;
    P.grip = { platform, edge, at: hang, normal: outward, top, speed: Math.hypot(P.vel.x, P.vel.z) };
    P.st = 'hang';
    P.t = P.coy = 0;
    P.vel.set(0, 0, 0);
    P.grounded = false;
    P.yaw = Math.atan2(-outward.x, -outward.z);
    hud.message('BORDA · PULE PARA SUBIR');
    audio.play('wallGrab');
    return true;
  }
  function nearbyClimb() {
    if (P.st !== 'free') return null;
    return climbs.find(({ foot, top }) => P.pos.y >= foot[1] - .4 && P.pos.y <= top[1] - .25 &&
      Math.hypot(P.pos.x - foot[0], P.pos.z - foot[2]) < move.climb.reach);
  }
  function interactClimb() {
    const point = nearbyClimb();
    if (!point) return false;
    const { foot, exit } = point;
    const outward = new V3(foot[0] - exit[0], 0, foot[2] - exit[2]).normalize();
    const track = new V3(...foot).addScaledVector(outward, .08);
    track.y = P.pos.y;
    if (!clearTraversal(P.pos, track)) return false;
    P.grip = { ...point, track, outward };
    P.st = 'climb';
    P.grounded = false;
    P.t = P.coy = 0;
    P.vel.set(0, 0, 0);
    P.yaw = Math.atan2(point.exit[0] - point.foot[0], point.exit[2] - point.foot[2]);
    audio.play('wallGrab');
    hud.message('ESCADA · FRENTE PARA SUBIR');
    return true;
  }
  function wallKick(normal, tangent, forward = 0) {
    const travel = Math.max(Math.abs(P.vel.dot(tangent)), Math.hypot(P.vel.x, P.vel.z) * .60);
    const sign = forward || Math.sign(P.vel.dot(tangent)) || 1;
    P.vel.copy(normal).multiplyScalar(move.wall.jumpAway)
      .addScaledVector(tangent, sign * Math.max(move.wall.jumpForward, travel * .9));
    P.vel.y = move.wall.jumpUp;
    P.jumps = 1;
    P.jbuf = 0;
    P.wcool = move.wall.cooldown;
    P.takeoff = .28;
    P.gesture = 'wall-jump';
    P.parkourTime = 1.5;
    P.boostTime = .24;
    if (parkourTricks()) linkTrick(P.tricks, 'wall');
    P.rn += .6;
    P.st = 'free';
    P.yaw = Math.atan2(P.vel.x, P.vel.z);
    fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, 7, fx.SM2);
    view.fovKick = 8;
    audio.haptic?.('wall');
  }
  function startSlide(direction, rolling = false) {
    const speed = Math.hypot(P.vel.x, P.vel.z);
    if (!rolling && speed < move.slide.minimumSpeed) return false;
    P.st = rolling ? 'roll' : 'slide';
    P.t = 0;
    P.slideBuffer = 0;
    if (speed >= 2) P.dd.set(P.vel.x / speed, 0, P.vel.z / speed);
    else P.dd.copy(direction || fwd());
    P.slideLean = 0;
    P.slideSpeed = Math.min(move.slide.maximumSpeed, rolling ? Math.max(speed, move.roll.speed) : speed);
    P.vel.x = P.dd.x * P.slideSpeed;
    P.vel.z = P.dd.z * P.slideSpeed;
    P.parkourTime = 1.45;
    view.fovKick = Math.max(view.fovKick, clamp((P.slideSpeed - 8) * 0.38, 0, 6));
    fx.dust(P.pos.x, P.pos.y + 0.06, P.pos.z, 5, 2.35);
    audio.play('slide', rolling);
    return true;
  }

  function hasLineTo(enemy) {
    return physics.unobstructed?.(P.pos, enemy.pos, 1.0) ?? true;
  }

  function hurt(e, attack, dir) {
    const counter = P.counter > 0;
    const guard = e.guard && e.vulnerable <= 0 && !e.pattern;
    const shielded = e.boss && e.vulnerable <= 0;
    const aerialBonus = attack.air || attack.slam ? (P.arenaUpgrades?.aerialDamage ?? 1) : 1;
    let damage = attack.dmg * (counter ? 1.8 : 1) * (P.arenaUpgrades?.damage ?? 1) * aerialBonus;
    if(P.club>0 && attack.id!=='dupla'){
      damage+=8;
      if(!--P.club)hud.message('A ripa quebrou');
    }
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
    if(e.hp>0&&attack.id!=="dupla")onContact?.(e);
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

    if(attack.finish && e.hp<=0){
      e.vel.y=13;e.vel.x=dir.x*16;e.vel.z=dir.z*16;
      fx.pixel?.('star',e.pos.x,e.pos.y+1.5,e.pos.z,14,6,e.vel);
      hud.message('K.O. • ATÉ A LUA!');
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
  // Keep the rotating hit arc in phase with the fist and its trail.
  function chargedSpin(t) {
    return es((t-chargedAttack.hs)/.26)*Math.PI*2;
  }
  function hitCheck(a) {
    const yaw = P.yaw + (a===chargedAttack ? chargedSpin(P.t) : 0);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const e of E) {
      if (e.hp <= 0 || P.hit.has(e) || !hasLineTo(e)) continue;
      const dx = e.pos.x - P.pos.x,
        dz = e.pos.z - P.pos.z,
        d = Math.hypot(dx, dz),
        dy = e.pos.y - P.pos.y;
      if (d > a.range + e.r || dy < -1.8 || dy > (a.high ?? 2.6)) continue;
      if (d > 0.01 && (dx * fx + dz * fz) / d < -0.15) continue;
      P.hit.add(e);
      P.attackContact = hurt(e, a, d > 0.01 ? new V3(dx / d, 0, dz / d) : new V3(fx, 0, fz)) || P.attackContact;
    }
    if(onCityStrike?.(P,a,yaw))P.attackContact=true;
  }
  function shock() {
    onCityStrike?.(P,{range:3.8,dmg:11,radial:true},P.yaw);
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
          { id: 'shock', slam: true, dmg: 11, posture: 24, hitstop: 0.06, guardBreak: true, kb: 9, lift: 6, stun: 0.7 },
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
    P.dodgeCooldown = Math.max(0, P.dodgeCooldown - dt);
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
    P.throwTime=Math.max(0,(P.throwTime||0)-dt);
    P.boostTime = Math.max(0, P.boostTime - dt);
    P.fieldBoost = Math.max(0, P.fieldBoost - dt);
    P.fieldShield = Math.max(0, P.fieldShield - dt);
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
      P.airDodged = false;
      P.usedSpringInAir = false;
    } else P.coy -= dt;
    const movementInput = inputDir(true);
    const id = movementInput?.clone().normalize();
    const has = !!id;
    let gs = 1;
    let traversed = false;
    const a = P.atk;
    const act = () => {
      if (engageParry() || tryGrind(id)) return true;
      if (tryEvasion()) return true;
      if (P.slideBuffer > 0 && P.grounded && startSlide(id)) return true;
      if (tryAttack()) return true;
      if (tryJump()) return true;
      return false;
    };
    if (P.st === 'free') {
      const walk = controls.held?.('walk') || Boolean(movementInput && movementInput.lengthSq() < .50 ** 2);
      if (P.grounded && has && !walk) P.rn += dt;
      else if (P.grounded) P.rn = Math.max(0, P.rn - dt * 4);
      const { speeds, thresholds } = move.run;
      const tier = walk ? move.run.walk : P.rn >= thresholds[1] ? speeds[2] : P.rn >= thresholds[0] ? speeds[1] : speeds[0];
      if (tier > P.tier) {
        view.fovKick = Math.max(view.fovKick, 9);
        fx.dust(P.pos.x, P.pos.y + 0.1, P.pos.z, 6, 3);
      }
      P.tier = tier;
      P.cur += clamp((has ? tier : move.run.speeds[0]) - P.cur, -22 * dt, 9 * dt);
      P.speed = P.cur;
      const top = P.fieldBoost > 0 ? Math.max(19, P.cur) : P.cur;
      if (steerMomentum(P.vel, movementInput, top, P.grounded, P.boostTime > 0, dt)) {
        P.brake = Math.max(P.brake, Math.hypot(P.vel.x, P.vel.z));
        P.rn = Math.min(P.rn, thresholds[0]);
      }
      const T = P.lock && P.lock.dead <= 0 ? P.lock : null;
      if (T) P.yaw = aLerp(P.yaw, Math.atan2(T.pos.x - P.pos.x, T.pos.z - P.pos.z), 1 - Math.exp(-18 * dt));
      else if (has) P.yaw = aLerp(P.yaw, Math.atan2(id.x, id.z), 1 - Math.exp(-20 * dt));
      gs = P.vel.y < 0 ? move.jump.fallGravity : 1;
      const edge = has && (P.jbuf > 0 || !P.grounded) ? contactAhead(id) : null;
      const wb = edge?.platform, wk = edge?.normal;
      const rise = wb ? wb.h - P.pos.y : 0;
      const ledge = wb && rise > .02 && rise <= move.mantle.maximumRise ? ledgePoints(wb, wk, P.pos, P.r) : null;
      if (
        P.grounded &&
        P.jbuf > 0 &&
        ledge &&
        has &&
        id.dot(wk) < -0.55 &&
        rise >= .24 && rise <= move.vault.maxHeight &&
        startMantle(ledge.top, ledge.outward, true, ledge.edge)
      ) {
        /* Keep the approach speed for the vault exit. */
      } else if (!P.grounded && ledge && has && id.dot(wk) < -0.28 && P.wcool <= 0 &&
        (controls.held('interact')&&grabLedge(ledge,wb,true) || (P.vel.y >= 0 || P.jbuf > 0
          ? startMantle(ledge.top, ledge.outward, false, ledge.edge)
          : grabLedge(ledge,wb)))) {
        /* The facing and trajectory choose a mantle or a ledge catch. */
      } else if (!P.grounded && wk && wb.h > P.pos.y + 1.3 && P.wcool <= 0 &&
        P.jbuf > 0 && (P.wk || id.dot(wk) < -.24)) {
        wallKick(wk, contactDirection.set(-wk.z, 0, wk.x));
        audio.play('wallJump');
      } else if (!P.grounded && wk && wb.h > P.pos.y + 1.4 && P.wcool <= 0 && has && id.dot(wk) < -0.22) {
        P.verticalWall=id.dot(wk)<-.91;
        P.st = 'wall';
        P.parkourTime = 1.5;
        P.t = 0;
        P.wnn = wk.clone();
        P.wallContact = move.wall.contactGrace;
        P.wallSpeed = Math.max(10.3, Math.hypot(P.vel.x, P.vel.z));
        P.wd = Math.sign(-wk.z * P.vel.x + wk.x * P.vel.z);
        fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, 6, fx.SM2);
      } else act();
    } else if (P.st === 'hang') {
      const { at, normal, top, speed, edge } = P.grip;
      const tangent=contactDirection.set(-normal.z,0,normal.x);
      const shimmy=id?id.dot(tangent):0;
      P.grip.shift=0;
      if(Math.abs(shimmy)>.35&&P.grip.platform){
        const next=ledgePoints(P.grip.platform,normal,stance.copy(at).addScaledVector(tangent,shimmy*dt*3),P.r);
        if(next&&clearTraversal(P.pos,next.hang)){
          P.grip.shift=shimmy;
          P.grip.travel=(P.grip.travel||0)+at.distanceTo(next.hang);
          at.copy(next.hang);edge.copy(next.edge);top.copy(next.top);
          P.t=Math.min(P.t,.8);
        }
      }
      travelTarget.copy(P.pos).lerp(at, 1 - Math.exp(-move.ledge.attachSpeed * dt));
      const attached = clearTraversal(P.pos, travelTarget);
      if (attached) P.pos.copy(travelTarget);
      const flow = P.freestyle && !controls.held('interact') && P.jumpHeld && id && id.dot(normal)<-.65 && P.t>.09;
      if (attached && (P.jbuf > 0 || flow) && startMantle(top, normal, false, edge)) {
        P.traverseSpeed = speed * .8;
      } else if (!attached || P.slideBuffer > 0 || P.t > move.ledge.duration || (id && id.dot(normal) > .65)) {
        P.st = 'free';
        P.grip = null;
        P.wcool = .33;
        P.slideBuffer = 0;
        P.vel.copy(normal).multiplyScalar(2.3);
      }
    } else if (P.st === 'climb') {
      const { foot, top, exit, track, outward } = P.grip;
      const blend = 1 - Math.exp(-move.climb.attachSpeed * dt);
      const [, vertical] = movementAxes();
      P.climbRate = vertical;
      travelTarget.copy(P.pos);
      travelTarget.x += (track.x - P.pos.x) * blend;
      travelTarget.z += (track.z - P.pos.z) * blend;
      travelTarget.y = clamp(P.pos.y + vertical * move.climb.speed * dt, Math.min(foot[1], P.pos.y), top[1]);
      if (clearTraversal(P.pos, travelTarget)) P.pos.copy(travelTarget);
      if (P.pos.y >= top[1] - .05 && vertical > 0) {
        const destination = new V3(...exit);
        startMantle(destination, outward);
      }
      if (P.st === 'climb' && (P.jbuf > 0 || P.slideBuffer > 0 || (vertical < 0 && P.pos.y <= foot[1] + .001))) {
        P.st = 'free';
        P.grip = null;
        P.wcool = .3;
        P.vel.set(foot[0] - exit[0], 0, foot[2] - exit[2]).setLength(4.3);
        P.vel.y = P.jbuf > 0 ? 7.5 : 0;
        P.jbuf = P.slideBuffer = 0;
      }
    } else if (P.st === 'grind') {
      const { track, progress, sign } = P.rail;
      track.curve.getTangentAt(clamp(progress, 0, 1), railTangent);
      if (track.cable) P.rail.speed = clamp(P.rail.speed - railTangent.y * sign * 24 * dt, 10, 27);
      const speed = P.rail.speed;
      const next = progress + (sign * speed * dt) / track.length;
      track.curve.getPointAt(clamp(next, 0, 1), railNext);
      if (P.t < .12) railNext.lerp(P.rail.entry, (1 - P.t / .12) ** 2);
      const clear = P.pos.distanceToSquared(railNext) < 0.000001 || (physics.unobstructed?.(P.pos, railNext, 0.75) ?? true);
      if (clear) {
        P.pos.copy(railNext);
        P.rail.progress = next;
        P.vel.copy(track.flat).multiplyScalar(speed * sign);
        P.yaw = Math.atan2(P.vel.x, P.vel.z);
        P.parkourTime = 1.3;
        if (Math.floor(P.t * 27) !== Math.floor((P.t - dt) * 27))
          fx.burst(P.pos.x, P.pos.y + 0.05, P.pos.z, 2, track.cable ? fx.SM2 : fx.SM);
        if (Math.floor(P.t * 10) !== Math.floor((P.t - dt) * 10)) audio.play('rail', { speed, cable: track.cable });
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
      if (tryEvasion() || engageParry()) {
        P.heavyHeld = false;
      } else if (P.queuedAttack?.kind !== 'H' || !tryAttack()) {
        if (!P.heavyHeld && !P.queuedAttack) P.st = 'free';
      }
    } else if (P.st === 'atk') {
      const k = Math.exp(-11 * dt);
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
      const exitAt = P.attackContact && !a.endsChain ? Math.max(a.he, a.cancel - 0.075) : a.cancel;
      if (movementInput && P.grounded && P.t >= exitAt) {
        approach(P.vel, movementInput.x * 7.1, movementInput.z * 7.1, 54 * dt);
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
      if (P.t >= move.slide.cancel && P.grounded && P.slideBuffer > 0 && startSlide(id)) {
        P.vel.y = 0;
        gs = 1;
      } else if (P.t > 0.06 && tryAttack('rush')) {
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
      const { duration, cancel } = rolling ? move.roll : move.slide;
      const steer = move.slide.steer * dt;
      let heading = Math.atan2(P.dd.x, P.dd.z);
      if (id && !rolling) {
        const turn = clamp(aLerp(heading, Math.atan2(id.x, id.z), 1) - heading, -steer, steer);
        heading += turn;
        P.dd.set(Math.sin(heading), 0, Math.cos(heading));
        P.slideLean = turn / steer;
      } else P.slideLean = 0;
      const intoWall = P.wk ? P.dd.dot(P.wk) : 0;
      if (intoWall < -0.1) {
        P.dd.addScaledVector(P.wk, -intoWall);
        P.slideSpeed *= P.dd.length();
        P.dd.normalize();
        if (P.slideSpeed >= move.slide.stopSpeed) heading = Math.atan2(P.dd.x, P.dd.z);
      }
      P.slideSpeed = Math.max(0, P.slideSpeed - move.slide.braking * dt);
      P.vel.x = P.dd.x * P.slideSpeed;
      P.vel.z = P.dd.z * P.slideSpeed;
      P.yaw = aLerp(P.yaw, heading, 1 - Math.exp(-26 * dt));
      const coasting = !rolling && P.grounded && P.slideSpeed >= move.slide.stopSpeed;
      if (P.t >= cancel && tryJump()) {
        P.st = 'free';
        P.boostTime = Math.max(P.boostTime, move.slide.jumpCarry);
        if (coasting && parkourTricks()) linkTrick(P.tricks, 'slide');
      } else if (P.t >= cancel && (tryEvasion() || (coasting && tryGrind(P.dd)) || tryAttack(coasting ? 'slide' : undefined))) {
        /* A próxima ação continua a partir do deslocamento. */
      } else if (P.t >= duration || !P.grounded || P.slideSpeed < move.slide.stopSpeed) {
        P.st = 'free';
        P.boostTime = Math.max(P.boostTime, 0.15);
      } else if (coasting && P.slideSpeed > 9 && Math.floor(P.t * 18) !== Math.floor((P.t - dt) * 18)) {
        if (fx.pixel) fx.pixel('smoke', P.pos.x - P.dd.x * .24, P.pos.y + .11, P.pos.z - P.dd.z * .24, 2, 1.14);
        else fx.dust(P.pos.x - P.dd.x * .25, P.pos.y + .04, P.pos.z - P.dd.z * .25, 2, 1.25);
      }
    } else if (P.st === 'dodge') {
      const { duration, exitSpeedRatio, cancel, counterCancel } = move.dodge;
      const speed = P.dodgeSpeed * (1 - (1 - exitSpeedRatio) * es(P.t / duration));
      P.vel.x = P.dd.x * speed;
      P.vel.z = P.dd.z * speed;
      const exitAt = P.dodgePerfect ? counterCancel : cancel;
      if (P.t >= exitAt && (engageParry() || tryAttack() || tryEvasion() || tryJump())) {
        if (P.st === 'dodge') P.st = 'free';
      } else if (P.t >= duration) P.st = 'free';
    } else if (P.st === 'wall' && tryAttack('parkour')) {
      /* O golpe assume o estado. */
    } else if (P.st === 'wall') {
      const n = P.wnn,
        tg = new V3(-n.z, 0, n.x);
      if (id && Math.abs(id.dot(tg)) > 0.2) P.wd = Math.sign(id.dot(tg));
      if (!P.wd) P.wd = 1;
      P.verticalWall=!!id&&id.dot(n)<-.91;
      const along=P.verticalWall?0:P.wd*P.wallSpeed;
      P.vel.set(
        tg.x * along - n.x * 3.3,
        P.verticalWall?Math.max(0,13-P.t*12):Math.max(-4.5,7.3-P.t*11.2),
        tg.z * along - n.z * 3.3,
      );
      gs = 0;
      P.wsp = (P.wsp || 0) - dt;
      if (P.wsp <= 0) {
        P.wsp = 0.06;
        fx.dust(P.pos.x - n.x * 0.45, P.pos.y + 0.4, P.pos.z - n.z * 0.45, 2, 1.4, 1.1);
      }
      P.yaw = P.verticalWall?Math.atan2(-n.x,-n.z):Math.atan2(tg.x * P.wd, tg.z * P.wd);
      P.wsd = Math.sign(-(n.x * Math.cos(P.yaw) - n.z * Math.sin(P.yaw))) || 1;
      const surface = P.wn ? { normal: P.wn } : physics.wallAt?.(P.pos, contactDirection.copy(n).negate(), P.r + .45);
      if (surface) {
        P.wnn.copy(surface.normal);
        P.wallContact = move.wall.contactGrace;
      } else P.wallContact -= dt;
      if (P.jbuf > 0) {
        wallKick(P.wnn, tg, P.wd);
      } else if (P.dbuf > 0 && startDash()) {
        /* O dash assume o estado do jogador. */
      } else if (P.wb && P.wk && !P.wn && P.t > .08 && Math.abs(P.wb.h - P.pos.y) <= move.mantle.maximumRise &&
        mantleFromWall(P.wb, P.wk)) {
        /* Carry into the top deck. */
      } else if (P.wallContact <= 0) {
        P.st = 'free';
        if (P.vel.y > 0) P.vel.y = 7;
      } else if (P.t > move.wall.duration || !id || P.grounded) {
        if(P.verticalWall&&P.t>move.wall.duration)P.wcool=.5;
        P.st='free';
      }
    } else if (P.st === 'mantle' || P.st === 'vault') {
      const vault = P.st === 'vault';
      const traverse = vault ? move.vault : move.mantle;
      const u = clamp(P.t / traverse.duration, 0, 1),
        lift = vault ? .36 : .46,
        up = es(clamp(u / lift, 0, 1)),
        fw = es(clamp((u - lift) / (.89 - lift), 0, 1)),
        settle = es(clamp((u - .89) / .11, 0, 1));
      travelTarget.set(
        P.m0.x + (P.m1.x - P.m0.x) * fw,
        P.m0.y + (P.mh - P.m0.y) * up + (P.m1.y - P.mh) * settle,
        P.m0.z + (P.m1.z - P.m0.z) * fw,
      );
      const clear = clearTraversal(P.pos, travelTarget);
      if (clear) P.pos.copy(travelTarget);
      traversed = true;
      P.vel.set(0, 0, 0);
      gs = 0;
      P.yaw = Math.atan2(-P.mn.x, -P.mn.z);
      if (!clear || u >= 1) {
        P.st = 'free';
        P.mantleEdge = null;
        P.wcool = .16;
        if (clear) {
          const exitSpeed = Math.max(traverse.exitSpeed, Math.min(20, P.traverseSpeed * .91));
          P.vel.set(-P.mn.x * exitSpeed, 0, -P.mn.z * exitSpeed);
          if (P.freestyle && id && id.dot(P.mn)<=0) {
            P.vel.lerp(id.clone().multiplyScalar(exitSpeed),.48).setLength(exitSpeed);
          }
          P.boostTime = .23;
          P.rn = Math.max(P.rn, move.run.thresholds[0]);
          fx.dust(P.pos.x, P.pos.y + 0.1, P.pos.z, 6, 2.5);
        }
      }
    } else if (P.st === 'hurt') {
      approach(P.vel, 0, 0, 20 * dt);
      if (P.t > 0.3) P.st = 'free';
    }
    if (parkourTricks()) stepTricks(dt);
    const was = P.grounded,
      vy = P.vel.y;
    if (!traversed && !['mantle', 'vault', 'grind', 'hang', 'climb'].includes(P.st)) physics.move(P, dt, gs);
    const landed = !was && P.grounded;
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
      startSlide(id, true);
      P.rollBuffer = P.ebuf = 0;
      hud.message('ROLAMENTO!');
    }
    if (parkourTricks() && landed) finishTricks(vy < -21.5 && P.st !== 'roll');
    if (P.grounded && !was && vy < -5) P.landing = 0.19;
    if (P.grounded && !was && vy < -9) {
      fx.dust(P.pos.x, P.pos.y + 0.1, P.pos.z, 9, clamp(-vy * 0.25, 2, 6), 1.5);
      fx.pixel?.('impact', P.pos.x, P.pos.y + .11, P.pos.z, 4, clamp(-vy / 9, .9, 2.7));
      view.dip = Math.min(0.55, -vy * 0.022);
      audio.haptic?.(P.st === 'roll' ? 'roll' : 'land');
      if (P.st === 'roll') view.dip *= 0.4;
      else if (P.st === 'free' && vy < -22) {
        P.vel.x *= 0.5;
        P.vel.z *= 0.5;
      }
    }
    if (activeStrike && P.st !== 'atk') finishStrike(activeStrike, strikeTime);
    P.motionState = movementState(P);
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
  function animPlayer(rdt, alpha, playing, phone) {
    const m = P.m,
      at = !phone && P.st === 'atk' ? P.atk : null,
      spd = phone || P.driving ? 0 : Math.hypot(P.vel.x, P.vel.z);
    m.g.position.lerpVectors(P.previous, P.pos, alpha);
    m.g.rotation.y = P.yaw;
    m.side = P.wsd || 1;
    const py = m.py === undefined ? P.yaw : m.py,
      dy = ((((P.yaw - py + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    m.py = P.yaw;
    const turn = dy / Math.max(rdt, 0.001);
    const ln = P.st === 'free' && P.grounded ? clamp(-turn * 0.05, -0.4, 0.4) * Math.min(1, spd / 7) : 0;
    m.ln = (m.ln || 0) + (ln - (m.ln || 0)) * Math.min(1, 10 * rdt);
    if (playing && !P.mounted && !P.m.riding && P.grounded && P.st === 'free' && spd > 9) {
      m.dt = (m.dt || 0) - rdt;
      if (m.dt <= 0) {
        m.dt = 0.1;
        const f = fwd();
        fx.dust(P.pos.x - f.x * 0.3, P.pos.y + 0.08, P.pos.z - f.z * 0.3, 1, 1.2, 1);
      }
    }
    if (playing && spd > 16 && Math.floor(performance.now() * .022) !== m.speedFrame) {
      m.speedFrame = Math.floor(performance.now() * .022);
      fx.pixel?.('speed', P.pos.x, P.pos.y + .7, P.pos.z, spd > 25 ? 2 : 1, .75 + spd * .035, P.vel);
    }
    animRig(
      m,
      {
        spd,
        air: !phone && !P.grounded,
        vy: phone ? 0 : P.vel.y,
        swimming:P.swimming,
        mode: phone ? 'free' : P.st === 'vault' ? 'mantle' : P.st,
        t: P.t,
        u: clamp(P.t / (P.st === 'vault' ? move.vault.duration : move.mantle.duration), 0, 1),
        lean: m.ln,
        brake: P.brake,
        takeoff: P.takeoff,
        gesture: P.gesture,
        trick: P.tricks.active,
        chainedTrick: P.tricks.completed.length > 0,
        landing: P.landing,
        slideLean: P.slideLean,
        cable: P.rail?.track.cable,
        shimmy:P.grip?.shift,gripTravel:P.grip?.travel,vault:P.st==='vault',
        verticalWall:P.verticalWall,climbRate: P.climbRate,
        gripEdge: phone ? null : P.st === 'hang' ? P.grip?.edge :
          P.st === 'mantle' || P.st === 'vault' ? P.mantleEdge : null,
        groundForward: P.grounded && !phone ? -(
          P.groundNormal.x * Math.sin(P.yaw) + P.groundNormal.z * Math.cos(P.yaw)
        ) / Math.max(.7, P.groundNormal.y) : 0,
        groundAcross: P.grounded && !phone ? -(
          P.groundNormal.x * Math.cos(P.yaw) - P.groundNormal.z * Math.sin(P.yaw)
        ) / Math.max(.7, P.groundNormal.y) : 0,
        dodgeSide: P.dodgeSide,
        dodgeForward: P.dodgeForward,
        phone,
        at,
        step: P.step,
        col: at===chargedAttack ? [1,.58,.13] : P.step % 2 ? [0.7, 0.4, 1] : [0.3, 0.75, 1],
        trail: !phone && (at
          ? P.t >= at.hs - 0.04 && P.t <= at.he + 0.16
          : P.st === 'dash' || (P.st === 'free' && spd > 22)),
        tw: 1,
        spin: P.tricks.active?.kind==='cross'?P.tricks.active.side*2*Math.PI*es(P.tricks.active.elapsed/trickPoses.cross.duration):
          at===chargedAttack ? chargedSpin(P.t) :
          at && at.spin ? clamp((P.t - at.hs) / 0.3, 0, 1) * Math.PI * 2 : 0,
      },
      rdt,
    );
    if(P.throwTime>0){
      const pull=Math.sin(Math.PI*P.throwTime/.45);
      m.torso.rotation.y=1.1*pull;
      m.sL.rotation.x=m.sR.rotation.x=-1.9*pull;

    }
    m.mats.forEach((x) =>
      x.emissive.setHex(P.counter > 0 && P.st === 'free' ? 0x5a4a10 : P.inv > 0 ? 0x9eeaff : 0xffeddf),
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
    if (P.grounded && !_pg && _pvy < -5 && !slamEnd) {
      audio.play('land', clamp((-_pvy - 5) / 22, 0, 1));
      _stepT = .15; // The landing already includes the first footfall.
    }
    const onFoot=!P.driving&&!P.m.rideMotion&&!P.swimming;
    if (onFoot && P.grounded && P.st === 'free' && spd > 2) {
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
        if (P.st === 'roll') P.jbuf = Math.max(P.jbuf, move.roll.cancel - P.t + 0.06);
        P.jumpHeld = true;
        break;
      case 'dash':
        P.dbuf = move.dash.buffer;
        break;
      case 'dodge':
        P.ebuf = move.dodge.buffer;
        P.rollBuffer = move.roll.buffer;
        break;
      case 'slide':
        P.slideBuffer = move.slide.buffer;
        P.rollBuffer = move.roll.buffer;
        break;
      case 'trick':
        if (parkourTricks()) P.trickInput = { trick: trickFromInput(...movementAxes()), time: 0.15 };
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
    if (P.fieldShield > 0) {
      P.fieldShield = 0;
      P.inv = Math.max(P.inv, 0.18);
      audio.play('block');
      fx.burst(P.pos.x, P.pos.y + 0.8, P.pos.z, 8, fx.SM2);
      hud.message('PLACA ABSORVEU O IMPACTO');
      return;
    }
    if (parkourTricks() && !P.grounded) {
      if (P.tricks.started.length && !P.tricks.cancelled) hud.message('MANOBRA INTERROMPIDA');
      P.tricks.active = null;
      P.tricks.cancelled = true;
      P.trickInput = null;
    }
    const armored = P.st === 'atk' && P.atk?.armor && P.t < P.atk.he;
    P.hp -= (enemy.damage ?? 9) * (armored ? 0.6 : 1) * (1 - (P.arenaUpgrades?.armor ?? 0));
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
    resetTricks();
    P.dodgeCooldown = 0;
    P.airDodged = false;
    P.pos.fromArray(spawn);
    P.previous.copy(P.pos);
    P.vel.set(0, 0, 0);
    P.lock = null;
    P.grounded = true;
    view.focus.copy(P.pos).y += 1.2;
    hud.message('Reiniciado');
    audio.play('respawn');
  }

  function launch(velocity, portable = false) {
    if ((!P.grounded && (!portable || P.usedSpringInAir)) || !['free', 'slide', 'roll'].includes(P.st)) return false;
    if (P.grounded) P.jumps = 1;
    P.st = 'free';
    P.vel.fromArray(velocity);
    P.yaw = Math.atan2(P.vel.x, P.vel.z);
    P.grounded = false;
    P.usedSpringInAir = portable;
    P.coy = P.jbuf = 0;
    P.boostTime = 0.58;
    P.parkourTime = 2.1;
    P.gesture = 'double';
    P.takeoff = 0.26;
    view.fovKick = Math.max(view.fovKick, 11);
    fx.burst(P.pos.x, P.pos.y + 0.25, P.pos.z, 12, fx.SM2);
    audio.play('djump');
    return true;
  }

  return {
    step: playerStep,
    assistHit(e,from){
      const dir=e.pos.clone().sub(from);dir.y=0;
      hurt(e,{id:'dupla',dmg:18,lift:6,kb:12,posture:21,stun:.5,guardBreak:true},dir.normalize());
    },
    throwTarget(){
      const e=P.lock;
      if(!e||e.boss||e.hp<=0||P.throwTime>0||(P.st!=='free'&&!(P.st==='atk'&&P.attackContact))||!P.grounded||P.pos.distanceTo(e.pos)>2.45||
        !(e.stun>0||e.vulnerable>0||P.counter>0)||!hasLineTo(e))return false;
      const dir=e.pos.clone().sub(P.pos);dir.y=0;dir.normalize();
      P.yaw=Math.atan2(dir.x,dir.z);
      if(P.st==='atk')finishStrike(P.atk,P.t);
      P.st='free';P.atk=null;P.throwTime=.45;
      hurt(e,{id:'arremesso',dmg:15,posture:25,kb:19,stun:.75,lift:8,guardBreak:true},dir);
      e.vel.copy(dir).multiplyScalar(19);e.vel.y=8;e.stun=.75;
      audio.play('lunge');hud.message('ARREMESSO!');
      return true;
    },
    nearbyClimb,
    interactClimb,
    resetTricks,
    draw(dt, alpha, playing, phone, transit=false) {
      animPlayer(dt, alpha, playing, phone);
      if (playing && !transit) playMovementSounds(dt);
    },
    takeHit,
    launch,
    fieldSpring() {
      const direction = inputDir() || fwd();
      const speed = clamp(Math.hypot(P.vel.x, P.vel.z), 12, 19);
      return launch([direction.x * speed, 21, direction.z * speed], true);
    },
    fieldTurbo() {
      if (!P.grounded || !['free', 'slide', 'roll'].includes(P.st) || P.fieldBoost > 0) return false;
      const direction = inputDir() || fwd();
      const speed = Math.max(17, Math.hypot(P.vel.x, P.vel.z));
      P.fieldBoost = 1.65;
      P.parkourTime = Math.max(P.parkourTime, P.fieldBoost);
      P.vel.x = direction.x * speed;
      P.vel.z = direction.z * speed;
      if (P.st === 'slide' || P.st === 'roll') {
        P.dd.copy(direction);
        P.slideSpeed = speed;
      }
      view.fovKick = Math.max(view.fovKick, 8);
      fx.dust(P.pos.x, P.pos.y + 0.05, P.pos.z, 9, 3.1);
      audio.play('dash', false);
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
      if (P.st !== 'dodge' || P.t > move.dodge.evadeWindow) return false;
      if (P.dodgePerfect) return true;
      P.dodgePerfect = true;
      feedback.slow=.36;
      P.counter = 1.4;
      openCounterWindow(P.offense);
      style?.award('perfect-dodge', 55);
      restoreAirDash();
      feedback.glitch = Math.max(feedback.glitch, 0.1);
      fx.burst(P.pos.x, P.pos.y + 0.16, P.pos.z, 6, fx.SM2);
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
      if (P.vel.y > 2 && P.st === 'free' && P.boostTime<=0) P.vel.y *= move.jump.cut;
    },
    clear() {
      P.jbuf = P.dbuf = P.ebuf = P.rollBuffer = P.slideBuffer = 0;
      P.queuedAttack = null;
      P.trickInput = null;
      P.jumpHeld = false;
      P.pbuf = P.heavyTime = 0;
      P.heavyHeld = false;
      if (P.st === 'charge') P.st = 'free';
    },
  };
}
