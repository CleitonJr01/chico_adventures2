import { CatmullRomCurve3, Mesh, MeshBasicMaterial, OctahedronGeometry, Vector3 } from 'three';
import { clamp, lerpAngle } from '../engine/math';

export const cameraTuning = {
  minPitch: -0.26,
  maxPitch: 1.08,
  baseFov: 70,
  maxFov: 85,
  baseDistance: 4.45,
  speedDistance: 2.1,
  yawDamping: 28,
  pitchDamping: 21,
  collisionRelease: 5,
  maxLookAhead: 1.9,
  recenterAfter: 2.1,
};

const weight = (rate, dt) => 1 - Math.exp(-rate * dt);
const smooth = (value, target, rate, dt) => value + (target - value) * weight(rate, dt);
const worldUp = new Vector3(0, 1, 0);

export function createCameraController({
  scene,
  camera,
  player,
  physics,
  settings = { motion: 0.65, sensitivity: 1 },
  worldRadius = 92,
  tour,
}) {
  const tune = cameraTuning;
  const view = {
    yaw: 0,
    pitch: 0.15,
    roll: 0,
    shake: 0,
    fovKick: 0,
    fovBoost: 0,
    dip: 0,
    focus: player.pos.clone().addScaledVector(worldUp, 1.25),
  };
  const mark = new Mesh(new OctahedronGeometry(0.22), new MeshBasicMaterial({ color: 0xff4d5e }));
  mark.visible = false;
  scene.add(mark);

  const desired = new Vector3();
  const feet = new Vector3();
  const target = new Vector3();
  const origin = new Vector3();
  const lookAhead = new Vector3();
  const pivot = new Vector3();
  const velocity = new Vector3();
  const source = tour?.eye ?? [
    [18, 14, 41],
    [-32, 21, 28],
    [-worldRadius * 0.35, 22, -14],
    [1, 25, -47],
    [34, 19, -24],
    [34, 11, 29],
  ];
  const aims = tour?.look ?? [
    [1, 4, 13],
    [-5, 6, 2],
    [-12, 8, -13],
    [0, 4, -24],
    [12, 5, -7],
    [12, 5, 23],
  ];
  const eyeCurve = new CatmullRomCurve3(
    source.map((point) => new Vector3(...point)),
    true,
  );
  const aimCurve = new CatmullRomCurve3(
    aims.map((point) => new Vector3(...point)),
    true,
  );

  let yawInput = 0;
  let pitchInput = 0.15;
  let manualAge = 0;
  let mouseOrbit = false;
  let clock = 0;
  let tourClock = 0;
  let distance = tune.baseDistance;
  let collisionDistance = tune.baseDistance;
  let lastMode = null;
  let pivotHeight = 1.27;
  let pitchOffset = 0;
  let lastWallSide = 1;

  function follow(dt, alpha) {
    feet.lerpVectors(player.previous ?? player.pos, player.pos, alpha);
    const wall = player.st === 'wall';
    const rail = player.st === 'grind';
    const traversing = ['hang', 'mantle', 'vault', 'climb'].includes(player.st);
    const crouched = player.st === 'slide' || player.st === 'roll';
    const speed = Math.hypot(player.vel.x, player.vel.z);
    const pace = clamp((speed - 5) / 21, 0, 1);
    const motion = settings.motion ?? 0.65;
    let lock = player.lock;
    if (lock?.hp <= 0) lock = player.lock = null;
    const boarding=player.doorView!=null;
    if (boarding && !mouseOrbit && motion>.1) {
      yawInput=lerpAngle(yawInput,player.doorView,weight(6,dt));
      pitchInput=smooth(pitchInput,.26,6,dt);
    } else if (player.datePartner && !mouseOrbit && manualAge>.65) {
      const partner=player.datePartner;
      const axis=Math.atan2(partner.z-feet.z,feet.x-partner.x);
      const side=Math.cos(axis-yawInput)<0?Math.PI:0;
      yawInput=lerpAngle(yawInput,axis+side,weight(5,dt));
      pitchInput=smooth(pitchInput,.16,5,dt);
    } else if ((player.driving||player.mounted||player.m.riding) && !mouseOrbit && manualAge > .65) {
      yawInput = lerpAngle(yawInput, player.yaw + Math.PI, weight(5, dt));
      pitchInput = smooth(pitchInput, .29, 5, dt);
    } else if (lock && !mouseOrbit) {
      yawInput = lerpAngle(yawInput, Math.atan2(feet.x - lock.pos.x, feet.z - lock.pos.z), weight(7, dt));
      pitchInput = smooth(pitchInput, 0.16, 3, dt);
    } else if (!mouseOrbit && settings.recenter && manualAge > tune.recenterAfter && speed > 6 &&
      player.grounded && player.st === 'free') {
      yawInput = lerpAngle(yawInput, Math.atan2(-player.vel.x, -player.vel.z), weight(1.35, dt));
    }
    view.yaw = lerpAngle(view.yaw, yawInput, weight(tune.yawDamping, dt));
    view.pitch = smooth(view.pitch, pitchInput, tune.pitchDamping, dt);

    pivotHeight = smooth(pivotHeight, boarding ? 1.06 : player.driving ? 1.96 : crouched ? .96 : 1.27, 10, dt);
    origin.copy(feet).y += pivotHeight;
    view.dip *= Math.exp(-8 * dt);
    const verticalLead = player.grounded || traversing ? 0 : clamp(player.vel.y * .025, -.39, .21);
    velocity.set(player.vel.x, 0, player.vel.z).multiplyScalar(traversing ? .035 : .10);
    if (velocity.lengthSq() > tune.maxLookAhead ** 2) velocity.setLength(tune.maxLookAhead);
    lookAhead.lerp(velocity, weight(6.8, dt));
    pivot.copy(origin);
    pivot.y += clamp(view.focus.y - origin.y, -.38, .38) * .64;
    pivot.addScaledVector(lookAhead, 0.19);
    pivot.lerpVectors(origin, pivot, physics.cameraFraction(origin, pivot));
    view.focus.x = smooth(view.focus.x, feet.x + lookAhead.x, 20, dt);
    view.focus.z = smooth(view.focus.z, feet.z + lookAhead.z, 20, dt);
    view.focus.y = smooth(
      view.focus.y,
      origin.y + verticalLead - view.dip * motion * .35,
      13,
      dt,
    );
    // Avoid lingering behind teleports or when an obstacle suddenly pushes the player.
    if (view.focus.distanceToSquared(origin) > 25) view.focus.copy(origin);

    pitchOffset = smooth(pitchOffset, wall ? .035 : rail ? .050 : 0, 9, dt);
    const pitch = clamp(view.pitch + pitchOffset * motion, tune.minPitch, tune.maxPitch);
    distance = smooth(distance, tune.baseDistance + (player.driving && !boarding ? 3 : 0) + pace * tune.speedDistance + (rail ? 0.42 : 0), 6, dt);
    const radial = Math.cos(pitch) * distance;
    desired.set(
      pivot.x + Math.sin(view.yaw) * radial,
      Math.max(0.24, pivot.y + Math.sin(pitch) * distance),
      pivot.z + Math.cos(view.yaw) * radial,
    );
    const orbit = origin.distanceTo(desired);
    const limit = orbit * physics.cameraFraction(origin, desired);
    collisionDistance = Math.min(limit, smooth(collisionDistance, limit, tune.collisionRelease, dt));
    camera.position.lerpVectors(origin, desired, orbit > 0.001 ? collisionDistance / orbit : 0);
    player.m.g.visible = player.m.g.visible ? collisionDistance > .66 : collisionDistance > .85;

    target.copy(view.focus).lerp(origin, clamp(1 - collisionDistance / 2.5, 0, 0.85));
    if(player.datePartner)target.lerp(desired.copy(player.datePartner).setY(origin.y),.5);
    if (lock) target.lerp(desired.set(lock.pos.x, lock.pos.y + 1, lock.pos.z), 0.22);
    camera.lookAt(target);
    if (wall && Math.abs(player.wsd) > .01) lastWallSide = player.wsd;
    view.roll = smooth(view.roll, wall ? lastWallSide * .064 : 0, 6.5, dt);
    const impact = Math.min(.32, view.shake) * (settings.shake ?? motion);
    view.shake = Math.max(0, view.shake * Math.exp(-15 * dt) - dt * .12);
    camera.rotateX(Math.sin(clock * 32) * impact * .033);
    camera.rotateZ(view.roll * motion + Math.cos(clock * 27) * impact * .024);
    view.fovKick *= Math.exp(-8 * dt);
    view.fovBoost = smooth(view.fovBoost, pace * 12.5, 5, dt);
    setFov(tune.baseFov + Math.min(tune.maxFov - tune.baseFov, view.fovBoost + view.fovKick) * motion);
    mark.visible = Boolean(lock);
    if (lock) {
      mark.position.copy(lock.m.g.position).y += 2.8;
      mark.rotation.y += 4 * dt;
    }
  }

  function setFov(fov) {
    if (Math.abs(camera.fov - fov) < 0.015) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  function enter(mode) {
    if (mode === 'play' && lastMode !== 'hold') {
      view.focus.copy(player.pos).y += 1.27;
      collisionDistance = distance = tune.baseDistance;
    }
    if (mode === 'tour' && lastMode !== 'hold') tourClock = 0;
    lastMode = mode;
  }

  return {
    view,
    snap(yaw = 0) {
      view.yaw = yawInput = yaw;
      view.pitch = pitchInput = 0.15;
      view.focus.copy(player.pos).y += 1.25;
      view.fovBoost = view.fovKick = view.roll = view.shake = view.dip = 0;
      lookAhead.set(0, 0, 0);
      pivotHeight = 1.27;
      pitchOffset = 0;
      collisionDistance = distance = tune.baseDistance;
    },
    update(dt, mode, alpha = 1) {
      clock += dt;
      if (lastMode !== mode) enter(mode);
      if (mode === 'hold' || mode === 'off') return;
      if (mode === 'play') {
        manualAge = mouseOrbit ? 0 : manualAge + dt;
        follow(dt, alpha);
      } else {
        mark.visible = false;
        player.m.g.visible = true;
        // A little motion remains even with the effects slider at zero. Reduced motion parks the shot.
        const reduced =
          typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        tourClock += reduced ? 0 : dt;
        const progress = (tourClock % 57) / 57;
        eyeCurve.getPointAt(progress, camera.position);
        aimCurve.getPoint(progress, target);
        camera.lookAt(target);
        setFov(55);
      }
    },
    setMouseOrbit(active) {
      mouseOrbit = active;
    },
    look(dx, dy) {
      yawInput -= dx * 0.0024 * settings.sensitivity;
      pitchInput = clamp(pitchInput + dy * 0.0024 * settings.sensitivity, tune.minPitch, tune.maxPitch);
      if (Math.abs(dx) + Math.abs(dy) > 0.01) manualAge = 0;
    },
    resize(width, height) {
      camera.aspect = Math.max(width, 2) / Math.max(height, 2);
      camera.updateProjectionMatrix();
    },
  };
}
