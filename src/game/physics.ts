import RAPIER from '@dimforge/rapier3d';
import { Vector3, type Object3D } from 'three';
import { FIXED_STEP } from '../engine/frame-loop';
import type { ArenaLayout, JumpPad, Platform } from './arena-layout';
import { movement } from './movement';

const TERRAIN = 0x0001;
const CHARACTER = 0x0002;
const TRIGGER = 0x0004;
// Only movement uses these layers. A passer-by must never intercept a camera,
// vehicle or sight ray, or count as a parkour wall.
const PLAYER = 0x0008, PERSON = 0x0010;
const playerQuery = (CHARACTER << 16) | TERRAIN | PERSON;
const enemyQuery = (CHARACTER << 16) | TERRAIN | PLAYER;
const terrainGroups = (TERRAIN << 16) | CHARACTER;
const characterGroups = (CHARACTER << 16) | TERRAIN;
const triggerGroups = (TRIGGER << 16) | CHARACTER;
const sensorQueryGroups = (CHARACTER << 16) | TRIGGER;
const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 };
const SKIN = 0.02;
export const JUMP_PAD_RADIUS = 1.25;

export interface ActorBody {
  pos: Vector3;
  vel: Vector3;
  r: number;
  grounded: boolean;
  groundNormal?: Vector3;
  wb: Platform | null;
  wk: Vector3 | null;
  wn: Vector3 | null;
}

export function createPhysics(layout: ArenaLayout) {
  const world = new RAPIER.World({ x: 0, y: -movement.gravity, z: 0 });
  world.timestep = FIXED_STEP;
  const controller = world.createCharacterController(SKIN);
  controller.enableAutostep(.48, .24, false);
  controller.enableSnapToGround(.22);
  const walls = new Map<number, Platform>();
  const pads = new Map<number, JumpPad>();
  const characters = new WeakMap<ActorBody, { collider: RAPIER.Collider; halfHeight: number }>();
  const cameraProbe = new RAPIER.Ball(0.28);
  const standingProbe = new RAPIER.Capsule(.39, .43);
  const origin = new Vector3();
  const delta = new Vector3();
  const normal = new Vector3();
  const triggerProbe = new RAPIER.Ball(0.2);
  const ray = new RAPIER.Ray(origin, delta);
  const solidOnly = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
  const surfaces = new Map<number, 'concreto' | 'metal'>();

  world.createCollider(
    RAPIER.ColliderDesc.cuboid(layout.radius + 1, 0.5, layout.radius + 1)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(terrainGroups),
  );
  for (const platform of layout.platforms) {
    const base = platform.base ?? 0;
    const collider = world.createCollider(
      RAPIER.ColliderDesc.cuboid(platform.w / 2, (platform.h - base) / 2, platform.d / 2)
        .setTranslation(platform.x, (platform.h + base) / 2, platform.z)
        .setCollisionGroups(terrainGroups),
    );
    walls.set(collider.handle, platform);
    if (platform.surface) surfaces.set(collider.handle, platform.surface);
  }
  for (const ramp of layout.ramps ?? []) {
    const { x, z, w, d, low, high, axis, reverse } = ramp;
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    const vertices = new Float32Array(
      corners
        .flatMap(([a, b]) => [x + (a * w) / 2, low - 0.38, z + (b * d) / 2])
        .concat(
          corners.flatMap(([a, b]) => [
            x + (a * w) / 2,
            (axis === 'z' ? b : a) * (reverse ? -1 : 1) < 0 ? high : low,
            z + (b * d) / 2,
          ]),
        ),
    );
    const hull = RAPIER.ColliderDesc.convexHull(vertices);
    if (!hull) continue;
    const collider = world.createCollider(hull.setCollisionGroups(terrainGroups));
    surfaces.set(collider.handle, 'metal');
  }
  for (const pad of layout.jumpPads) {
    const collider = world.createCollider(
      RAPIER.ColliderDesc.cylinder(0.12, JUMP_PAD_RADIUS)
        .setTranslation(pad.x, 0.12, pad.z)
        .setSensor(true)
        .setCollisionGroups(triggerGroups),
    );
    pads.set(collider.handle, pad);
  }
  world.step();

  const scenery = new Set<number>();
  const trees = new Map<number, [number,number]>();
  let shakeTree: ((x:number,z:number)=>void) | undefined;
  function hitProp(handle:number) {
    const tree=trees.get(handle);
    if(tree) shakeTree?.(...tree);
  }
  function streetProps(props: number[][], onTreeHit?: (x:number,z:number)=>void) {
    shakeTree=onTreeHit;
    for (const [x,y,z,w,h,d,kind] of props) {
      const shape=kind===2 ? RAPIER.ColliderDesc.ball(w)
        : RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2);
      const collider=world.createCollider(shape.setTranslation(x,y+h/2,z).setCollisionGroups(terrainGroups));
      scenery.add(collider.handle);
      if(kind)trees.set(collider.handle,[x,z]);
    }
    world.step();
  }

  // Probe the whole chassis, leaving clearance for the curb and the wheels.
  function chassis(width: number, height: number, length: number, ownHandle?: number) {
    const own = ownHandle === undefined ? undefined : world.getCollider(ownHandle);
    const hull = new RAPIER.Cuboid(width/2, (height-.23)/2, length/2);
    const probe = (at: Vector3, yaw: number, separatingFrom?: number) => {
      origin.copy(at).y += (height+.23)/2;
      const rotation={x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};
      return world.intersectionWithShape(origin, rotation, hull, solidOnly, characterGroups, own,
        undefined, separatingFrom === undefined ? undefined : collider => collider.handle !== separatingFrom)?.handle;
    };
    // Only light vehicles need the contact plane for sliding and pivoting.
    probe.contact = (handle:number, at:Vector3, yaw:number) => {
      origin.copy(at).y += (height+.23)/2;
      return world.getCollider(handle)?.contactShape(hull,origin,
        {x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},0);
    };
    return probe;
  }

  let hero: ActorBody | undefined;
  const crowd: RAPIER.Collider[] = [];
  const feet=new Vector3();
  interface Walker {
    hp: number;
    rig: { g: { visible: boolean; position: Vector3; scale: Vector3 } };
  }
  // Reuse capsules only for nearby, living pedestrians. Actors use a separate
  // query mask from the terrain probes used by weapons and vehicle impacts.
  function syncPeople(enemies: (ActorBody & {active:boolean;hp:number;entryTime:number})[], walkers: Walker[], onFoot: boolean, residents: Object3D[] = []) {
    if (!hero) return;
    const actor = characters.get(hero)!;
    actor.collider.setCollisionGroups(onFoot ? (PLAYER << 16) | CHARACTER : characterGroups);
    actor.collider.setTranslation(origin.copy(hero.pos).setY(hero.pos.y+actor.halfHeight+SKIN));
    for (const enemy of enemies) {
      const e=characters.get(enemy);
      if(!e)continue;
      const live=enemy.active && enemy.hp>0 && !(enemy.entryTime>0);
      e.collider.setCollisionGroups(live ? (PERSON << 16) | CHARACTER : characterGroups);
      if(live)e.collider.setTranslation(origin.copy(enemy.pos).setY(enemy.pos.y+e.halfHeight+SKIN));
    }
    let used=0;
    function capsule(position: Vector3, scale: Vector3){
      const radius=Math.min(.39,scale.x*.18),half=scale.y*.48;
      const collider=crowd[used++] ?? world.createCollider(RAPIER.ColliderDesc.capsule(half-radius,radius)
        .setCollisionGroups((PERSON << 16) | CHARACTER));
      if(used>crowd.length)crowd.push(collider);
      collider.setEnabled(true);
      if(Math.abs(collider.radius()-radius)>.001)collider.setRadius(radius);
      if(Math.abs(collider.halfHeight()-half+radius)>.001)collider.setHalfHeight(half-radius);
      collider.setTranslation(origin.copy(position).setY(position.y+half));
    }
    for(const walker of walkers){
      const {position,visible,scale}=walker.rig.g;
      if(visible && walker.hp>0 && position.distanceToSquared(hero.pos)<9**2)capsule(position,scale);
    }
    for(const person of residents){
      if(!person.visible || !person.parent?.visible || person.userData.carried)continue;
      person.getWorldPosition(feet);
      if(feet.distanceToSquared(hero.pos)<9**2)capsule(feet,person.scale);
    }
    for(;used<crowd.length;used++)crowd[used].setEnabled(false);
  }

  function register(body: ActorBody, height: number, isPlayer=false) {
    if(isPlayer)hero=body;
    const halfHeight = height / 2;
    const collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(halfHeight - body.r, body.r)
        .setTranslation(body.pos.x, body.pos.y + halfHeight + SKIN, body.pos.z)
        .setCollisionGroups(characterGroups),
    );
    characters.set(body, { collider, halfHeight });
  }

  function solidBox(size: readonly [number, number, number]) {
    const [width, height, length] = size;
    const collider = world.createCollider(RAPIER.ColliderDesc.cuboid(width / 2, height / 2, length / 2)
      .setCollisionGroups(terrainGroups).setEnabled(false));
    let active = false;
    return {
      handle: collider.handle,
      set(position: Vector3, yaw = 0, enabled = true) {
        if (active !== enabled) {
          active = enabled;
          collider.setEnabled(active);
        }
        if (!active) return;
        const halfYaw = yaw * 0.5;
        collider.setTranslation({ x: position.x, y: position.y + height / 2, z: position.z });
        collider.setRotation({ x: 0, y: Math.sin(halfYaw), z: 0, w: Math.cos(halfYaw) });
      },
    };
  }

  function move(body: ActorBody, dt: number, gravityScale: number) {
    const character = characters.get(body);
    if (!character) throw new Error('Corpo do personagem precisa ser registrado.');
    const { collider, halfHeight } = character;
    origin.set(body.pos.x, body.pos.y + halfHeight + SKIN, body.pos.z);
    collider.setTranslation(origin);
    body.vel.y -= movement.gravity * gravityScale * dt;
    delta.copy(body.vel).multiplyScalar(dt);
    controller.computeColliderMovement(
      collider,
      delta,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      body===hero ? playerQuery : enemyQuery,
    );
    const actual = controller.computedMovement();
    body.pos.x += actual.x;
    body.pos.y = Math.max(0, body.pos.y + actual.y);
    body.pos.z += actual.z;
    body.grounded = controller.computedGrounded() && body.vel.y <= 0;
    body.wn = body.wk = body.wb = null;
    body.groundNormal?.set(0, 1, 0);

    for (let index = 0; index < controller.numComputedCollisions(); index++) {
      const contact = controller.computedCollision(index);
      if (!contact) continue;
      const outward = contact.normal1;
      if (body.grounded && outward.y > .58 && outward.y < .999)
        body.groundNormal?.set(outward.x, outward.y, outward.z);
      if (outward.y < -0.6 && body.vel.y > 0) body.vel.y = 0;
      if (!contact.collider) continue;
      if (scenery.has(contact.collider.handle)) {
        // Rapier clips displacement, but does not update our gameplay velocity.
        normal.set(outward.x,0,outward.z);
        const speed=body.vel.dot(normal);
        if (speed < -4 || (outward.y>.55 && body.vel.y < -6)) hitProp(contact.collider.handle);
        if (speed < 0 && Math.abs(outward.y)<.65) {
          body.vel.addScaledVector(normal,-speed/normal.lengthSq());
        }
        continue;
      }
      if (Math.abs(outward.y) > 0.48) continue;
      const platform = walls.get(contact.collider.handle);
      if (!platform) continue;
      normal.set(outward.x, 0, outward.z).normalize();
      body.wb = platform;
      body.wk = normal.clone();
      if (body.pos.y < platform.h - 1.6) body.wn = body.wk;
    }
    if (body.grounded) body.vel.y = 0;

    if (layout.cityPlan) {
      const { minX, maxX, minZ, maxZ } = layout.cityPlan.bounds;
      body.pos.x = Math.max(minX, Math.min(maxX, body.pos.x));
      body.pos.z = Math.max(minZ, Math.min(maxZ, body.pos.z));
    } else {
      const distance = Math.hypot(body.pos.x, body.pos.z);
      if (distance > layout.radius) {
        body.pos.x *= layout.radius / distance;
        body.pos.z *= layout.radius / distance;
      }
    }
  }

  function cameraFraction(from: Vector3, to: Vector3) {
    delta.subVectors(to, from);
    const collision = world.castShape(
      from,
      UPRIGHT,
      delta,
      cameraProbe,
      SKIN,
      1,
      false,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      characterGroups,
    );
    return collision?.time_of_impact ?? 1;
  }

  function jumpPadAt(feet: Vector3) {
    origin.set(feet.x, feet.y + 0.12, feet.z);
    const hit = world.intersectionWithShape(
      origin,
      UPRIGHT,
      triggerProbe,
      RAPIER.QueryFilterFlags.EXCLUDE_SOLIDS,
      sensorQueryGroups,
    );
    return hit ? pads.get(hit.handle) : undefined;
  }

  function cast(from: Vector3, to: Vector3, height = 0, ignore?: number) {
    origin.copy(from);
    origin.y += height;
    delta.subVectors(to, from);
    return world.castRay(ray, 1, true, solidOnly, characterGroups, ignore===undefined?undefined:world.getCollider(ignore));
  }

  function groundSurface(position: Vector3) {
    origin.copy(position);
    origin.y += 0.15;
    delta.set(0, -1, 0);
    const contact = world.castRay(ray, 0.5, true, solidOnly, characterGroups);
    return contact ? (surfaces.get(contact.collider.handle) ?? 'concreto') : 'concreto';
  }

  function floorAt(position:Vector3){
    origin.copy(position).y+=.48;
    delta.set(0,-1,0);
    const hit=world.castRay(ray,1,true,solidOnly,characterGroups);
    return hit ? origin.y-hit.timeOfImpact : position.y;
  }

  function freeToStand(position: Vector3, ignore?: number) {
    origin.copy(position).y += .88;
    return !world.intersectionWithShape(origin, UPRIGHT, standingProbe, solidOnly, characterGroups, ignore===undefined?undefined:world.getCollider(ignore));
  }

  function traversalClear(body: ActorBody, from: Vector3, to: Vector3) {
    const character = characters.get(body);
    if (!character) return false;
    delta.subVectors(to, from);
    if (delta.lengthSq() < 1e-10) return true;
    origin.copy(from).y += character.halfHeight + SKIN;
    const hit = world.castShape(origin, UPRIGHT, delta, character.collider.shape, 0, 1,
      false, solidOnly, body===hero ? playerQuery : enemyQuery);
    // A time of one means the shape touches only at the requested endpoint.
    return !hit || hit.time_of_impact >= .9999;
  }

  function wallAt(position: Vector3, heading: Vector3, reach: number, height = .88) {
    origin.copy(position).y += height;
    delta.copy(heading);
    const hit = world.castRayAndGetNormal(ray, reach, false, solidOnly, characterGroups);
    const platform = hit && walls.get(hit.collider.handle);
    if (!platform || !hit || Math.abs(hit.normal.y) > .2) return null;
    return { platform, normal: new Vector3(hit.normal.x, 0, hit.normal.z).normalize() };
  }

  return {
    register, streetProps, chassis, hitProp,
    syncPeople,
    solidBox,
    move,
    cameraFraction,
    jumpPadAt,
    groundSurface,
    freeToStand, floorAt,
    traversalClear,
    ridePathClear(body: ActorBody, from: Vector3, to: Vector3) {
      const bounds=layout.cityPlan?.bounds;
      if(!bounds||to.x<bounds.minX||to.x>bounds.maxX||to.z<bounds.minZ||to.z>bounds.maxZ)return false;
      return traversalClear(body,from,to);
    },
    wallAt,
    unobstructed: (from: Vector3, to: Vector3, height = 0, ignore?: number) => !cast(from, to, height, ignore),
    step: () => world.step(),
    dispose() {
      world.free();
    },
  };
}
