import * as THREE from 'three';
import { approach, clamp, lerpAngle } from '../engine/math';
import { animRig, createCastRig } from './rig';
import { createCreatureRig } from './creature-rig';
import { archetypes, bossKinds, bossPatterns, creatureKinds } from './enemy-archetypes';
import { areaPatterns, createBossHazards } from './hazards';

const MAX_ATTACKS = 2;
const volleyAngles = [-.17, .17];
const WorldUp = new THREE.Vector3(0, 1, 0);
const attackPatterns = {
  beetle: ['wave', 'crush'],
  wisp: ['bolt', 'volley'],
  gecko: ['pounce'],
  gunner: ['burst', 'bolt', 'volley'],
  elite: ['bolt', 'dash'],
};

export function createEnemies({
  scene,
  camera,
  player,
  enemies,
  physics,
  view,
  fx,
  cast,
  rosterKinds,
  audio,
  hud,
  onPlayerHit,
  onVehicleHit,
  evade,
  deflect,
  reflectHit,
}) {
  const v = () => new THREE.Vector3();
  const barBack = new THREE.PlaneGeometry(1.16, 0.12);
  const barFill = new THREE.PlaneGeometry(1.12, 0.075).translate(0.56, 0, 0);
  const barBackground = new THREE.MeshBasicMaterial({ color: 0x151c22 });
  const ringGeometry = new THREE.RingGeometry(0.92, 1, 36).rotateX(-Math.PI / 2);
  const lineGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const flash = new THREE.Color();
  const steerMatrix = new THREE.Matrix4();
  const aim = v(),
    projectileEnd = v(),
    toPlayer = v(),
    from = v(),
    steer = v(),
    route = v();
  const distanceToPlayer = (enemy) => Math.hypot(player.pos.x - enemy.pos.x, player.pos.z - enemy.pos.z);
  const shots = [];
  const attackTokens = new Set();
  const candidates = [];
  const hazards = createBossHazards(scene);
  let arenaWave = 0;
  const normalRules = { health: 1, damage: 1, speed: 1 };
  let waveRules = normalRules;

  function warningMesh(geometry, color) {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  }

  function allocate(kind) {
    const spec = archetypes[kind];
    const creature = creatureKinds.includes(kind);
    const rig = creature ? createCreatureRig(kind, scene) : createCastRig(cast, kind, (1.78 * spec.scale) / 0.79, scene);
    rig.g.visible = false;
    const bar = new THREE.Group();
    const fill = new THREE.Mesh(barFill, new THREE.MeshBasicMaterial({ color: spec.color }));
    fill.position.set(-0.56, 0, 0.012);
    bar.add(new THREE.Mesh(barBack, barBackground), fill);
    bar.visible = false;
    scene.add(bar);
    const enemy = {
      kind,
      spec,
      active: false,
      boss: bossKinds.includes(kind),
      duelist: kind==='levi' || kind==='besouro',
      creature,
      guard: kind === 'guard' || kind === 'brute' || kind === 'beetle',
      pos: v(),
      previous: v(),
      vel: v(),
      r: spec.radius,
      grounded: true,
      wb: null,
      wk: null,
      wn: null,
      m: rig,
      bar,
      fill,
      ring: warningMesh(ringGeometry, spec.color),
      line: warningMesh(lineGeometry, spec.color),
      direction: v(),
      origin: v(),
      home: v(),
      hp: 0,
      dead: Infinity,
      stun: 0,
      vulnerable: 0,
      yaw: 0,
    };
    // Draw each lane in the same local space as the central warning.
    if (enemy.duelist || kind === 'gunner') {
      for (const angle of volleyAngles) {
        const wing = new THREE.Mesh(lineGeometry, enemy.line.material);
        enemy.line.add(wing);
        wing.userData.angle = angle;
      }
    }
    physics.register(enemy, enemy.boss ? 2.7 : kind==='guard' ? 2.12 : Math.max(1.62, enemy.r * 2 + 0.12));
    enemies.push(enemy);
    return enemy;
  }

  for (const [kind, count] of rosterKinds) {
    for (let index = 0; index < count; index++) allocate(kind);
  }

  function reset(enemy, x, y, z, stagger = 0) {
    enemy.hunter = null;
    enemy.active = true;
    enemy.entryTime = 0;
    enemy.home.set(x, y, z);
    enemy.pos.copy(enemy.home);
    enemy.previous.copy(enemy.pos);
    enemy.vel.set(0, 0, 0);
    enemy.grounded = true;
    const healthBonus = enemy.boss ? (arenaWave > 0 ? 0.12 : 0) : 0.05 * arenaWave;
    enemy.hp = enemy.mhp = Math.round(enemy.spec.health * (1 + healthBonus) * waveRules.health);
    enemy.dead = enemy.stun = enemy.vulnerable = enemy.flash = enemy.jg = 0;
    enemy.pressure = enemy.pressureWindow = enemy.poise = 0;
    enemy.phase = 1;
    enemy.cycle = 0;
    enemy.posture = enemy.kind === 'beetle' ? 69 : 58;
    enemy.cooldown = 0.6 + stagger;
    enemy.pattern = null;
    enemy.sideShot = false;
    enemy.firstHit = undefined;
    enemy.wind = enemy.orbit = enemy.jumpCooldown = 0;
    enemy.side = x < 0 ? -1 : 1;
    enemy.hit = false;
    enemy.m.g.visible = true;
  }

  function deactivate(enemy) {
    enemy.active = false;
    enemy.hp = 0;
    enemy.dead = Infinity;
    enemy.pattern = null;
    enemy.m.g.visible = enemy.bar.visible = enemy.ring.visible = enemy.line.visible = false;
  }

  function retire(unit) {
    if(player.lock===unit)player.lock=null;
    for(const shot of shots)if(shot.owner===unit)shot.alive=shot.mesh.visible=false;
    deactivate(unit);
    unit.hunter=null;
  }

  function deploy(kind,at,lastSeen) {
    const unit=enemies.find(e=>e.kind===kind && !e.active) ?? allocate(kind);
    reset(unit,at.x,at.y,at.z,.45);
    unit.hunter=lastSeen;
    unit.defeatReported=false;
    unit.yaw=Math.atan2(lastSeen.x-at.x,lastSeen.z-at.z);
    return unit;
  }

  function setRoster(spawns, wave = 0, rules = normalRules, keepHunters = false) {
    arenaWave = wave;
    waveRules = rules;
    hazards.clear();
    if(!keepHunters || !player.lock?.hunter)player.lock=null;
    for (const projectile of shots) {
      if(keepHunters && projectile.owner?.hunter)continue;
      projectile.alive = false;
      projectile.mesh.visible = false;
    }
    for (const enemy of enemies) if(!keepHunters || !enemy.hunter)deactivate(enemy);
    spawns.forEach(({ kind, x, y = 0, z }, index) => {
      const candidate = enemies.find((enemy) => enemy.kind === kind && !enemy.active) ?? allocate(kind);
      reset(candidate, x, y, z, (rules.attackDelay ?? 0) + (index % 4) * 0.24);
    });
  }

  // Reuse only fallen or left-behind members of the convoy. Never grow the pool.
  function reinforce({kind,x,y=0,z}) {
    const unit=enemies.find(e=>e.active && e.kind===kind && e!==player.lock &&
      (e.hp<=0 ? e.dead<1.84 : distanceToPlayer(e)>20 || e.pos.y<y-4));
    if(!unit) return;
    reset(unit,x,y,z,.35);
    unit.yaw=Math.atan2(player.pos.x-x,player.pos.z-z);
    unit.vel.set(Math.sin(unit.yaw)*3,6,Math.cos(unit.yaw)*3);
    unit.grounded=false;
    unit.entryTime=.36;
    fx.dust(x,y,z,6,2);
  }

  function sound(enemy, name) {
    const dx = enemy.pos.x - player.pos.x,
      dz = enemy.pos.z - player.pos.z;
    audio.play(name, undefined, {
      v: Math.pow(clamp(1 - Math.hypot(dx, dz) / 37, 0, 1), 1.2),
      pan: clamp((dx * Math.cos(view.yaw) - dz * Math.sin(view.yaw)) / 10, -1, 1),
    });
  }

  function damage(enemy, amount, source = enemy.pos, canParry = true) {
    if (player.fleeing && ['climb','mantle','grind'].includes(player.st)) return;
    if (player.driving){onVehicleHit?.(amount);return;}
    if (canParry && deflect?.(enemy)) return;
    if (evade()) return;
    if (player.inv > 0) return;
    onPlayerHit({ pos: source, damage: amount * (1 + 0.035 * arenaWave) * waveRules.damage });
  }

  const boltGeometry = new THREE.OctahedronGeometry(0.25);
  const boltMaterial = new THREE.MeshBasicMaterial({ color: 0xffb984 });
  const returnMaterial = new THREE.MeshBasicMaterial({ color: 0x8bffd8 });
  function fire(enemy, spread = 0) {
    let shot = shots.find((projectile) => !projectile.alive);
    if (!shot) {
      if (shots.length >= 18) return;
      const mesh = new THREE.Mesh(boltGeometry, boltMaterial);
      scene.add(mesh);
      shot = { mesh, velocity: v() };
      shots.push(shot);
    }
    shot.mesh.position.copy(enemy.pos).y += enemy.boss ? 1.75 : 1.35;
    shot.velocity
      .copy(enemy.direction)
      .applyAxisAngle(WorldUp, spread)
      .multiplyScalar(enemy.boss ? 18 : 21);
    shot.mesh.visible = shot.alive = true;
    shot.reflected = false;
    shot.mesh.material = boltMaterial;
    shot.life = 2;
    shot.damage = enemy.spec.damage;
    shot.owner = enemy;
  }

  function stepProjectiles(dt) {
    for (const shot of shots) {
      if (!shot.alive) continue;
      shot.life -= dt;
      const origin = shot.mesh.position;
      projectileEnd.copy(origin).addScaledVector(shot.velocity, dt);
      let expire = shot.life <= 0 || !physics.unobstructed(origin, projectileEnd);
      if (!expire && shot.reflected) {
        for (const enemy of enemies) {
          if (enemy.hp <= 0) continue;
          aim.copy(enemy.pos).y += enemy.boss ? 1.22 : 0.87;
          const portion = clamp(
            steer.subVectors(aim, origin).dot(shot.velocity) / (shot.velocity.lengthSq() * dt),
            0,
            1,
          );
          route.copy(origin).addScaledVector(shot.velocity, portion * dt);
          if (route.distanceToSquared(aim) > (enemy.r + 0.33) ** 2) continue;
          reflectHit(enemy, shot.velocity);
          expire = true;
          break;
        }
      } else if (!expire) {
        // A sidestep can clear the projectile before its hit test. Reward a
        // shot crossing the old hurtbox only during the precise dodge window.
        if(player.st==='dodge'&&player.evadeFrom&&!player.dodgePerfect){
          const portion=clamp(steer.subVectors(player.evadeFrom,origin).dot(shot.velocity)/
            (shot.velocity.lengthSq()*dt),0,1);
          route.copy(origin).addScaledVector(shot.velocity,portion*dt);
          if(route.distanceToSquared(player.evadeFrom)<.72**2&&evade()){
            shot.alive=shot.mesh.visible=false;
            continue;
          }
        }
        toPlayer.copy(player.pos).y += 0.83;
        const fraction = clamp(
          steer.subVectors(toPlayer, origin).dot(shot.velocity) / (shot.velocity.lengthSq() * dt),
          0,
          1,
        );
        route.copy(origin).addScaledVector(shot.velocity, fraction * dt);
        if (route.distanceToSquared(toPlayer) < 0.72 * 0.72) {
          if (player.perks?.reflect && deflect(shot.owner)) {
            aim.copy(shot.owner.pos).y += shot.owner.boss ? 1.22 : 0.87;
            shot.velocity.subVectors(aim, origin).normalize().multiplyScalar(26);
            shot.reflected = true;
            shot.mesh.material = returnMaterial;
            shot.life = 1.5;
            continue;
          }
          damage(shot.owner, shot.damage, origin);
          expire = true;
        }
      }
      if (expire) shot.alive = shot.mesh.visible = false;
      else origin.copy(projectileEnd);
    }
  }

  function lockDirection(enemy) {
    aim.set(player.pos.x, player.pos.y + 0.86, player.pos.z);
    from.copy(enemy.pos).y += enemy.boss ? 1.75 : 1.35;
    enemy.direction.subVectors(aim, from).normalize();
    enemy.yaw = Math.atan2(enemy.direction.x, enemy.direction.z);
  }

  function begin(enemy, followUp = null) {
    const faster = enemy.phase >= 2;
    const choices = enemy.boss ? bossPatterns[enemy.kind][enemy.phase - 1] : attackPatterns[enemy.kind];
    const close = distanceToPlayer(enemy) < 2.6;
    enemy.pattern = followUp ?? (close && enemy.kind==='gecko' ? 'bite'
      : close && enemy.kind==='gunner' ? 'bash'
      : choices ? choices[enemy.cycle++ % choices.length] : enemy.guard ? 'crush' : 'dash');
    enemy.origin.copy(enemy.pos);
    enemy.wind = enemy.spec.windup * (faster ? (enemy.phase === 3 ? 0.72 : 0.83) : 1);
    if (enemy.pattern === 'wave' || areaPatterns.has(enemy.pattern)) enemy.wind += 0.13;
    if (followUp) enemy.wind = followUp==='hook' ? .43 : .65;
    if (enemy.pattern==='jab' || enemy.pattern==='bash') enemy.wind=.52;
    if (enemy.pattern==='bite') enemy.wind=.34;
    enemy.t = 0;
    enemy.hit = false;
    enemy.sideShot = false;
    lockDirection(enemy);
    if (areaPatterns.has(enemy.pattern)) hazards.prepare(enemy, player);
    sound(enemy, enemy.pattern === 'wave' || areaPatterns.has(enemy.pattern) ? 'alarm' : 'warn');
  }

  function activeWindow(enemy) {
    if (areaPatterns.has(enemy.pattern)) return 0.86;
    if (enemy.pattern === 'burst') return .42;
    if (enemy.pattern === 'pounce') return 0.48;
    return enemy.pattern === 'wave' ? 0.93 : enemy.pattern === 'dash' ? 0.22 : 0.16;
  }

  function routeAround(enemy, dx, dz, distance) {
    steer.set(dx / distance, 0, dz / distance);
    from.copy(enemy.pos);
    route.copy(from).addScaledVector(steer, 2);
    if (physics.unobstructed(from, route, 0.72)) return steer;
    steer.applyAxisAngle(WorldUp, enemy.side * 1.08);
    route.copy(from).addScaledVector(steer, 2.1);
    if (!physics.unobstructed(from, route, 0.72)) {
      enemy.side = -enemy.side;
      steer.set(dx / distance, 0, dz / distance).applyAxisAngle(WorldUp, enemy.side * 1.22);
    }
    return steer;
  }

  function attackPriority(enemy) {
    if (enemy.hp <= 0 || enemy.pattern || enemy.cooldown > 0 || enemy.vulnerable > 0 || enemy.stun > 0)
      return null;
    const distance = distanceToPlayer(enemy);
    if (distance > enemy.spec.range) return null;
    if (!enemy.boss && !['gunner','wisp','gecko'].includes(enemy.kind) && Math.abs(enemy.pos.y - player.pos.y) > 1.7)
      return null;
    if (enemy.kind === 'gecko' && Math.abs(enemy.pos.y - player.pos.y) > 3.8) return null;
    if (!physics.unobstructed(enemy.pos, player.pos, 0.98)) return null;
    const facing =
      distance < 0.08
        ? 1
        : ((player.pos.x - enemy.pos.x) * Math.sin(view.yaw) +
            (player.pos.z - enemy.pos.z) * Math.cos(view.yaw)) /
          distance;
    return (
      Math.min(3, -enemy.cooldown) +
      (facing > 0.1 ? 2 : 0) +
      (player.lock === enemy ? 1.4 : 0) -
      distance * 0.045
    );
  }

  function assignAttackTokens() {
    attackTokens.clear();
    candidates.length = 0;
    let live = 0;
    let attacking = 0;
    for (const enemy of enemies) {
      if (enemy.hp > 0 && distanceToPlayer(enemy) < 32) {
        live++;
        if (enemy.pattern && enemy.t < enemy.wind + activeWindow(enemy)) attacking++;
      }
      const priority = attackPriority(enemy);
      if (priority !== null) candidates.push({ enemy, priority });
    }
    const remaining = MAX_ATTACKS + Number(live >= (arenaWave >= 3 ? 4 : 5)) - attacking;
    if (remaining <= 0) return;
    candidates.sort((a, b) => b.priority - a.priority);
    for (let i = 0; i < Math.min(remaining, candidates.length); i++) attackTokens.add(candidates[i].enemy);
  }

  function stepEnemy(enemy, dt) {
    if (!enemy.active) return;
    if (enemy.hp <= 0) {
      enemy.dead -= dt;
      if (enemy.dead > 0) {
        approach(enemy.vel, 0, 0, 16 * dt);
        physics.move(enemy, dt, 1);
      }
      return;
    }
    const distance = Math.max(0.001, distanceToPlayer(enemy));
    if (arenaWave && distance > 52 && !enemy.pattern && enemy.stun <= 0) return;
    const dx = player.pos.x - enemy.pos.x,
      dz = player.pos.z - enemy.pos.z;
    enemy.entryTime=Math.max(0,enemy.entryTime-dt);
    enemy.flash -= dt;
    enemy.poise = Math.max(0, enemy.poise - dt);
    enemy.pressureWindow -= dt;
    if (enemy.pressureWindow <= 0) enemy.pressure = 0;
    if (enemy.firstHit !== undefined) enemy.firstHit += dt;
    const threshold = bossPatterns[enemy.kind]?.length === 3 ? (enemy.phase === 1 ? 0.68 : 0.34) : 0.52;
    if (enemy.boss && enemy.phase < bossPatterns[enemy.kind].length && enemy.hp <= enemy.mhp * threshold) {
      enemy.phase++;
      hazards.clear();
      enemy.pattern = null;
      enemy.cooldown = 0.4;
      enemy.vulnerable = 0;
      enemy.cycle = 0;
      hud.message(enemy.phase === 3 ? 'SOBRECARGA TOTAL' : 'NOVO PADRÃO DE ATAQUE');
      sound(enemy, 'alarm');
    }
    if (enemy.vulnerable > 0) {
      enemy.vulnerable = Math.max(0, enemy.vulnerable - dt);
      if (enemy.guard && enemy.vulnerable === 0) enemy.posture = enemy.kind === 'beetle' ? 69 : 58;
    }
    if (enemy.stun > 0) {
      enemy.stun -= dt;
      approach(enemy.vel, 0, 0, (enemy.grounded ? 16 : 4) * dt);
      physics.move(enemy, dt, enemy.grounded ? 1 : 0.44);
      return;
    }
    if (!enemy.pattern) {
      enemy.cooldown -= dt;
      enemy.jumpCooldown -= dt;
      const ranged = enemy.kind === 'gunner' || enemy.kind === 'wisp';
      const wanted = ranged ? 9.5 : enemy.duelist ? 1.55 : enemy.boss ? 5 : enemy.kind==='guard' ? 1.55 : 2.7;
      const range = enemy.hunter ? 48 : ranged || arenaWave ? 34 : 25;
      const goal=enemy.hunter ?? player.pos;
      const gx=goal.x-enemy.pos.x, gz=goal.z-enemy.pos.z;
      const gapToGoal=Math.max(.001,Math.hypot(gx,gz));
      const dir = routeAround(enemy,gx,gz,gapToGoal);
      const speed = enemy.spec.speed * waveRules.speed;
      let pace = distance > wanted + 1 && distance < range ? speed : 0;
      if ((ranged || enemy.kind === 'assassin') && distance < (ranged ? 6 : 3.6))
        pace = -speed * 0.75;
      if(enemy.hunter && goal.distanceToSquared(player.pos)>4)
        pace=gapToGoal>1 ? speed : 0;
      if (enemy.vulnerable > 0 && enemy.guard) pace *= 0.35;
      if (pace === 0 && !enemy.boss && distance < wanted + 0.8) {
        dir.set((dz / distance) * enemy.side, 0, (-dx / distance) * enemy.side);
        pace = enemy.kind === 'wisp' ? 4.6 : enemy.kind==='pursuer' ? 4 : 2.1;
      }
      for (const other of enemies) {
        if (other === enemy || other.hp <= 0) continue;
        const x = enemy.pos.x - other.pos.x,
          z = enemy.pos.z - other.pos.z,
          gap = Math.hypot(x, z);
        if (gap > 0.001 && gap < 1.52) {
          dir.x += (x / gap) * 0.34;
          dir.z += (z / gap) * 0.34;
        }
      }
      approach(enemy.vel, dir.x * pace, dir.z * pace, (enemy.kind==='pursuer' ? 42 : 29) * dt);
      enemy.yaw = lerpAngle(enemy.yaw, Math.atan2(dx, dz), 1 - Math.exp(-13 * dt));
      if (
        enemy.kind === 'pursuer' &&
        enemy.grounded &&
        enemy.jumpCooldown <= 0 &&
        distance < 8 &&
        (enemy.wb?.h < enemy.pos.y + 2.85 || player.pos.y - enemy.pos.y > 0.85)
      ) {
        enemy.vel.y = 13.7;
        enemy.jumpCooldown = 1.28;
      }
      if (attackTokens.has(enemy)) begin(enemy);
    } else {
      const previous = enemy.t;
      enemy.t += dt;
      const time = enemy.t - enemy.wind;
      const active = activeWindow(enemy);
      if (time < 0) {
        approach(enemy.vel, 0, 0, 28 * dt);
        if (enemy.t < enemy.wind * 0.56 && !areaPatterns.has(enemy.pattern)) lockDirection(enemy);
      } else if (time <= active) {
        if (previous < enemy.wind) {
          if (enemy.pattern === 'bolt' || enemy.pattern === 'burst') fire(enemy);
          if (['jab','hook','bash','bite'].includes(enemy.pattern)) {
            enemy.vel.set(Math.sin(enemy.yaw)*6,0,Math.cos(enemy.yaw)*6);
          }
          if (['wave','crush'].includes(enemy.pattern) && enemy.duelist)
            fx.dust(enemy.pos.x,enemy.pos.y,enemy.pos.z,14,5);
          if (enemy.pattern === 'volley') {
            fire(enemy);
            for (const angle of volleyAngles) fire(enemy, angle);
          }
          if (enemy.pattern === 'pounce' && enemy.grounded) enemy.vel.y = 8.8;
          sound(enemy, enemy.pattern === 'wave' || areaPatterns.has(enemy.pattern) ? 'shock' : 'lunge');
        }
        if (enemy.pattern==='burst') {
          for (const beat of [.18,.36]) {
            if(previous<enemy.wind+beat && time>=beat) {
              fire(enemy);
              sound(enemy,'lunge');
            }
          }
        }
        if (enemy.boss && enemy.phase >= 2 && areaPatterns.has(enemy.pattern) && time > 0.46 && !enemy.sideShot) {
          enemy.sideShot = true;
          fire(enemy, -0.21);
          fire(enemy, 0.21);
        }
        if (enemy.pattern === 'dash' || enemy.pattern === 'pounce') {
          const speed = enemy.duelist ? 16 : enemy.boss ? 26 : enemy.pattern === 'pounce' ? (time < 0.23 ? 20 : 11) : 19;
          enemy.vel.x = Math.sin(enemy.yaw) * speed;
          enemy.vel.z = Math.cos(enemy.yaw) * speed;
        }
        if (!enemy.hit) {
          const wave = enemy.pattern === 'wave';
          const melee = ['dash', 'crush', 'pounce','bite','bash','jab','hook'].includes(enemy.pattern);
          const radius = 1 + time * (enemy.phase >= 2 ? 13.8 : 11.5);
          const separation = wave
            ? Math.hypot(player.pos.x - enemy.origin.x, player.pos.z - enemy.origin.z)
            : distance;
          const ahead = (Math.sin(enemy.yaw) * dx + Math.cos(enemy.yaw) * dz) / distance;
          const inRange = areaPatterns.has(enemy.pattern)
            ? hazards.hit(enemy, player, time)
            : wave
              ? Math.abs(separation - radius) < 0.75 && player.pos.y - enemy.origin.y < 0.85
              : melee &&
                separation < enemy.spec.reach &&
                Math.abs(player.pos.y - enemy.pos.y) < 1.55 &&
                ahead > 0.05;
          if (inRange && physics.unobstructed(enemy.pos, player.pos, 0.75)) {
            enemy.hit = true;
            damage(enemy, enemy.spec.damage * (enemy.pattern==='jab' ? .55 : 1), enemy.pos, !wave && !areaPatterns.has(enemy.pattern));
          }
        }
      } else {
        approach(enemy.vel, 0, 0, 51 * dt);
        if (enemy.duelist && (enemy.pattern==='jab' || (enemy.phase>=2 && enemy.pattern==='dash'))) {
          enemy.vel.x=enemy.vel.z=0;
          begin(enemy,enemy.pattern==='jab'?'hook':'wave');
          physics.move(enemy,dt,1);
          return;
        }
        const recovery = enemy.spec.recovery * (enemy.phase >= 2 ? 0.85 : 1);
        if (enemy.boss) enemy.vulnerable = Math.max(enemy.vulnerable, 0.08);
        if (time >= active + recovery) {
          enemy.pattern = null;
          enemy.cooldown = enemy.spec.cooldown * (enemy.phase >= 2 ? 0.72 : 1) + Math.random() * 0.22;
        }
      }
    }
    physics.move(enemy, dt, 1);
  }

  function drawEnemy(enemy, dt, alpha) {
    const pattern = enemy.pattern;
    const visible = enemy.active && (enemy.hp > 0 || enemy.dead > 1.84) &&
      (!arenaWave || distanceToPlayer(enemy) < 64);
    const windup = enemy.hp > 0 && pattern && enemy.t < enemy.wind;
    const wave = enemy.hp > 0 && pattern === 'wave' && !windup && enemy.t - enemy.wind <= activeWindow(enemy);
    const ranged = ['bolt','volley','burst'].includes(pattern);
    const rush = (enemy.duelist || enemy.kind==='pursuer') && pattern === 'dash';
    const aimed = ranged || pattern === 'pounce' || rush;
    enemy.m.g.visible = visible;
    enemy.bar.visible = !player.fleeing && visible && enemy.hp > 0 && !enemy.boss;
    enemy.ring.visible = visible && !areaPatterns.has(pattern) && (wave || (!!windup && !aimed));
    const followUp = enemy.boss && enemy.phase >= 2 && areaPatterns.has(pattern) &&
      !windup && !enemy.sideShot;
    enemy.line.visible = visible && ((!!windup && aimed) || followUp);
    if (!visible) return;

    const model = enemy.m;
    model.g.position.lerpVectors(enemy.previous, enemy.pos, alpha);
    // Reinforcements spring over the parapet, then settle into their run.
    if(enemy.entryTime>0) model.g.position.y-=1.45*(enemy.entryTime/.36)**2;
    model.g.rotation.y = enemy.yaw;
    const speed = Math.hypot(enemy.vel.x, enemy.vel.z);
    const charging = pattern === 'dash' && !windup && enemy.t - enemy.wind < 0.22;
    const mode = enemy.hp <= 0 ? 'dead' : enemy.stun > 0 ? 'hurt' : charging ? 'dash' : 'free';
    if (model.perform) model.perform(enemy, dt);
    else animRig(model, { spd: speed, mode, air: !enemy.grounded, vy: enemy.vel.y, tw: 1,
      combat: mode==='free' || charging ? enemy : null }, dt);
    if (windup && !model.perform && !['levi','besouro','gunner','guard','pursuer'].includes(enemy.kind)) {
      const progress = enemy.t / enemy.wind;
      model.torso.rotation.x = (ranged ? -0.11 : -0.4) * progress;
      model.sR.rotation.x = (ranged ? -1.3 : 1.4) * progress;
      if (!ranged) model.sL.rotation.x = 1.1 * progress;
    }
    flash.set(
      enemy.flash > 0
        ? enemy.flash > 0.08
          ? 0xf4c69a
          : 0x392126
        : enemy.vulnerable > 0
          ? 0x194a50
          : enemy.poise > 0 && !windup
            ? 0x70451e
          : windup
            ? enemy.spec.color
            : 0x000000,
    );
    for (const m of model.mats) {
      m.emissive.copy(flash);
      m.emissiveIntensity = windup && enemy.flash <= 0 ? 0.42 : 0.58;
    }
    enemy.bar.position.copy(model.g.position).y += enemy.creature && enemy.kind !== 'wisp' ? 1.55 : 2.72 * enemy.spec.scale + 0.2;
    enemy.bar.quaternion.copy(camera.quaternion);
    enemy.fill.scale.x = Math.max(0.001, enemy.hp / enemy.mhp);
    if (enemy.line.visible) {
      enemy.line.position.copy(model.g.position).y += 0.035;
      enemy.line.rotation.y = enemy.yaw;
      const width = rush ? 1.6 : pattern === 'pounce' ? 0.55 : 0.1;
      enemy.line.scale.set(followUp ? 1.3 : width + (0.16 * enemy.t) / enemy.wind, 1, rush ? 6.4 : enemy.spec.range);
      for (const wing of enemy.line.children) {
        wing.visible = pattern === 'volley';
        if (!wing.visible) continue;
        // Cancel the nonuniform scale of the primary warning before rotating.
        wing.matrixAutoUpdate = false;
        wing.matrix.makeScale(1 / enemy.line.scale.x, 1, 1 / enemy.line.scale.z)
          .multiply(steerMatrix.makeRotationY(wing.userData.angle)).scale(enemy.line.scale);
        wing.matrixWorldNeedsUpdate = true;
      }
      enemy.line.material.opacity = followUp ? 0.38 : 0.28 + (0.5 * enemy.t) / enemy.wind;
    }
    if (enemy.ring.visible) {
      const radius = wave
        ? 1 + (enemy.t - enemy.wind) * (enemy.phase >= 2 ? 13.8 : 11.5)
        : pattern === 'wave'
          ? 2 + (2.4 * enemy.t) / enemy.wind
          : enemy.spec.reach;
      enemy.ring.position.copy(wave ? enemy.origin : model.g.position).y += 0.04;
      enemy.ring.scale.set(radius, 1, radius);
      enemy.ring.material.opacity = wave ? 0.88 : 0.32 + (0.48 * enemy.t) / enemy.wind;
    }
  }

  return {
    setRoster, deploy, retire,
    setWorkRoster(spawns){setRoster(spawns,0,normalRules,true);},
    get workCount(){return enemies.filter(e=>e.active && !e.hunter && e.hp>0).length;},
    reinforce,
    hideActors() { for (const e of enemies) e.m.g.visible=false; },
    get liveCount() {
      return enemies.filter((enemy) => enemy.active && enemy.hp > 0).length;
    },
    get nearbyCount() {
      return enemies.filter((enemy) => enemy.hp > 0 && enemy.pos.distanceToSquared(player.pos) < 32 ** 2).length;
    },
    get closestWorker() {
      let closest = null;
      let gap = Infinity;
      for (const enemy of enemies) {
        if (enemy.hp <= 0 || enemy.hunter) continue;
        const distance = enemy.pos.distanceToSquared(player.pos);
        if (distance >= gap) continue;
        closest = enemy;
        gap = distance;
      }
      return closest;
    },
    get boss() {
      return enemies.find((enemy) => enemy.active && enemy.boss);
    },
    step(dt) {
      assignAttackTokens();
      for (const enemy of enemies) stepEnemy(enemy, dt);
      stepProjectiles(dt);
    },
    draw(dt, alpha) {
      hazards.draw();
      for (const enemy of enemies) drawEnemy(enemy, dt, alpha);
    },
  };
}
