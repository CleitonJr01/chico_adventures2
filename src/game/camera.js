import { Vector3 as V3, Mesh, OctahedronGeometry, MeshBasicMaterial } from 'three';
import { clamp, lerpAngle as aLerp } from '../engine/math';

export function createCameraController({
  scene,
  camera: C,
  player: P,
  controls,
  physics,
  settings = { motion: 0.65, sensitivity: 1 },
  worldRadius = 92,
}) {
  const view = {
    yaw: 0,
    pitch: 0.14,
    roll: 0,
    shake: 0,
    fovKick: 0,
    fovBoost: 0,
    dip: 0,
    focus: P.pos.clone(),
  };
  view.focus.y += 1.5;
  const mark = new Mesh(new OctahedronGeometry(0.22), new MeshBasicMaterial({ color: 0xff4d5e }));
  mark.visible = false;
  scene.add(mark);
  function camStep(rdt) {
    const renderPosition = P.m.g.position;
    if (controls.held('camL')) view.yaw += 2.6 * rdt;
    if (controls.held('camR')) view.yaw -= 2.6 * rdt;
    if (controls.held('camU')) view.pitch = Math.max(-0.1, view.pitch - 1.5 * rdt);
    if (controls.held('camD')) view.pitch = Math.min(1.2, view.pitch + 1.5 * rdt);
    const T = P.lock && P.lock.hp > 0 ? P.lock : null;
    if (P.lock && !T) P.lock = null;
    if (T) {
      view.yaw = aLerp(view.yaw, Math.atan2(P.pos.x - T.pos.x, P.pos.z - T.pos.z), 1 - Math.exp(-6 * rdt));
      view.pitch += (0.16 - view.pitch) * (1 - Math.exp(-3 * rdt));
    }
    const k = 1 - Math.exp(-16 * rdt);
    view.dip *= Math.exp(-7 * rdt);
    const la = 1 - Math.exp(-4 * rdt);
    P.lax = (P.lax || 0) + (P.vel.x * (P.st === 'wall' ? 0.11 : 0.075) - (P.lax || 0)) * la;
    P.laz = (P.laz || 0) + (P.vel.z * (P.st === 'wall' ? 0.11 : 0.075) - (P.laz || 0)) * la;
    view.focus.x += (renderPosition.x + P.lax - view.focus.x) * k;
    view.focus.z += (renderPosition.z + P.laz - view.focus.z) * k;
    view.focus.y += (renderPosition.y + 1.2 - view.dip - view.focus.y) * (1 - Math.exp(-9 * rdt));
    const pitch = view.pitch + (P.st === 'wall' ? 0.09 : 0);
    const cp = Math.cos(pitch),
      dist = P.st === 'wall' ? 5.2 : 5.0;
    C.position.set(
      view.focus.x + Math.sin(view.yaw) * cp * dist,
      Math.max(0.3, view.focus.y + Math.sin(pitch) * dist),
      view.focus.z + Math.cos(view.yaw) * cp * dist,
    );
    if (view.shake > 0) {
      C.position.x += (Math.random() - 0.5) * view.shake * settings.motion;
      C.position.y += (Math.random() - 0.5) * view.shake * settings.motion;
      view.shake = Math.max(0, view.shake - 3 * rdt);
    }
    camCollide(rdt);
    const lk = view.focus.clone();
    if (T) lk.lerp(new V3(T.pos.x, T.pos.y + 1, T.pos.z), 0.25);
    C.lookAt(lk);
    {
      const s = Math.sin(view.yaw),
        c = Math.cos(view.yaw),
        lat = P.vel.x * c - P.vel.z * s;
      view.roll +=
        (clamp(-lat * 0.012 - (P.st === 'dash' ? 0.1 : 0), -0.3, 0.3) - view.roll) * Math.min(1, 8 * rdt);
      C.rotateZ(view.roll * settings.motion * 0.6);
    }
    view.fovKick *= Math.exp(-7 * rdt);
    view.fovBoost +=
      (clamp(Math.hypot(P.vel.x, P.vel.z) - 8, 0, 18) * 0.7 - view.fovBoost) * (1 - Math.exp(-4 * rdt));
    C.fov = 72 + Math.min(12, view.fovKick + view.fovBoost) * settings.motion;
    C.updateProjectionMatrix();
    mark.visible = !!T;
    if (T) {
      mark.position.copy(T.m.g.position).y += 2.8;
      mark.rotation.y += 4 * rdt;
    }
  }

  const origin = new V3();
  let collisionFraction = 1;
  function camCollide(dt) {
    origin.copy(P.m.g.position).y += 1.25;
    const limit = physics.cameraFraction(origin, C.position);
    collisionFraction = Math.min(
      limit,
      collisionFraction + (limit - collisionFraction) * (1 - Math.exp(-4 * dt)),
    );
    if (collisionFraction > 0.999) collisionFraction = 1;
    C.position.lerpVectors(origin, C.position, collisionFraction);
    P.m.g.visible = origin.distanceTo(C.position) > 0.85;
  }

  let menuTime = 0;
  function menuCamera(dt) {
    P.m.g.visible = true;
    mark.visible = false;
    menuTime += dt;
    const angle = 0.6 + menuTime * 0.09;
    const orbit = Math.max(92, worldRadius * 0.86);
    const height = Math.max(44, worldRadius * 0.44);
    C.position.set(Math.sin(angle) * orbit, height + Math.sin(menuTime * 0.35) * 3, Math.cos(angle) * orbit);
    C.lookAt(1.5, 4, -10);
    C.fov = 52;
    C.updateProjectionMatrix();
  }

  return {
    view,
    snap() {
      view.yaw = 0;
      view.pitch = 0.15;
      view.focus.copy(P.pos).y += 1.2;
      view.fovBoost = view.fovKick = view.roll = view.shake = view.dip = 0;
      collisionFraction = 1;
    },
    update(dt, playing) {
      if (playing) camStep(dt);
      else menuCamera(dt);
    },
    look(dx, dy) {
      view.yaw -= dx * 0.0024 * settings.sensitivity;
      view.pitch = clamp(view.pitch + dy * 0.0024 * settings.sensitivity, -0.1, 1.2);
    },
    resize(width, height) {
      C.aspect = Math.max(width, 2) / Math.max(height, 2);
      C.updateProjectionMatrix();
    },
  };
}
