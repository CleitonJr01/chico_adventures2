import { PerspectiveCamera } from 'three';
import { FIXED_STEP, startFrameLoop } from '../engine/frame-loop';
import { arenaRoster } from './arena-spawns';
import { createCameraController } from './camera';
import { createDash } from './dash';
import { createEffects } from './effects';
import { createEnemies } from './enemies';
import { createMission } from './mission';
import { movement } from './movement';
import { createOffense } from './offense';
import { createParkourInteractions } from './parkour-interactions';
import { createPhysics } from './physics';
import { createPlayer, createPlayerController } from './player';
import { createCastRig, prepareCast } from './rig';
import { createScenery } from './scenery';
import { createStyle } from './style';

export async function createArena({ chapter, controls, audio, hud, renderer, settings, onResult }) {
  const { layout } = chapter;
  const cast = await prepareCast();
  const physics = createPhysics(layout);
  hud.progress(70, 'Montando ' + chapter.name);
  const { scene, followLight, sun } = createScenery(layout, chapter.art);
  const rig = createCastRig(cast, 'chico', 1.7, scene);
  const camera = new PerspectiveCamera(70, 1, 0.1, layout.radius * 2 + 140);
  const player = createPlayer(layout.playerSpawn, rig);
  const enemies = [];
  const feedback = { freeze: 0, slow: 0, glitch: 0 };
  const cameraController = createCameraController({ scene, camera, player, controls, physics, settings, worldRadius: layout.radius });
  const fx = createEffects(scene, camera, rig);
  const style = createStyle((rank) => audio.play('rank', rank.length));
  let playing = false;
  let defeated = false;
  let slowBudget = 0;

  const context = {
    player,
    enemies,
    controls,
    physics,
    fx,
    audio,
    hud,
    feedback,
    view: cameraController.view,
    style,
    rails: layout.rails ?? [],
  };
  const playerController = createPlayerController({
    ...context,
    spawn: layout.playerSpawn,
    onDefeat() {
      defeated = true;
      return true;
    },
  });
  const rosterKinds = new Map();
  const trainingRoster = layout.enemySpawns.length ? arenaRoster(layout) : [];
  for (const roster of [...chapter.objectives.map((objective) => objective.roster ?? []), trainingRoster]) {
    const count = new Map();
    for (const { kind } of roster) count.set(kind, (count.get(kind) ?? 0) + 1);
    for (const [kind, size] of count) rosterKinds.set(kind, Math.max(size, rosterKinds.get(kind) ?? 0));
  }
  const enemyController = createEnemies({
    ...context,
    layout,
    scene,
    camera,
    onPlayerHit: playerController.takeHit,
    evade: playerController.evade,
    deflect: playerController.deflect,
    reflectHit: playerController.reflectHit,
    trainingRoster,
    cast,
    rosterKinds,
  });
  const actors = [player, ...enemies];
  physics.register(player, 1.7);
  const parkour = createParkourInteractions({
    chapter, scene, player, launch: playerController.launch, controls, hud, style, audio,
  });

  function placePlayer(point) {
    player.pos.fromArray(point);
    player.previous.copy(player.pos);
    player.vel.set(0, 0, 0);
    player.yaw = Math.PI;
    player.hp = player.mhp;
    player.lock = null;
    player.st = 'free';
    player.atk = null;
    player.t = player.rn = player.combo = player.counter = player.parkourTime = player.boostTime = 0;
    player.inv = 0.85;
    player.grounded = true;
    player.wb = player.wn = player.wk = null;
    player.coy = movement.jump.coyote;
    player.jumps = 1;
    player.dash = createDash(player.extraDash);
    player.offense = createOffense();
    player.attackContact = false;
    player.lax = player.laz = player.brake = 0;
    player.rail = null;
    playerController.clear();
    cameraController.snap();
    feedback.freeze = feedback.slow = feedback.glitch = slowBudget = 0;
  }

  const mission = createMission({
    chapter,
    cast,
    controls,
    scene,
    camera,
    hud,
    audio,
    player,
    style,
    enemies: enemyController,
    placePlayer,
    onResult(result) {
      playing = false;
      audio.intensity(0);
      onResult(result);
    },
  });

  function step(dt) {
    if (!playing) return;
    if (defeated) {
      defeated = false;
      mission.defeat();
      audio.play('respawn');
      hud.message('PONTO DE RETORNO');
    }
    mission.step(dt);
    style.step(dt);
    if (!playing) return;
    if (feedback.freeze > 0) {
      feedback.freeze -= dt;
      for (const actor of actors) actor.previous.copy(actor.pos);
      return;
    }
    if (feedback.slow > 0) {
      feedback.slow -= dt;
      slowBudget += 0.36;
      if (slowBudget < 1) return;
      slowBudget -= 1;
    } else slowBudget = 0;

    for (const actor of actors) actor.previous.copy(actor.pos);
    playerController.step(dt);
    parkour.step(dt);
    enemyController.step(dt);
    physics.step();
  }

  function draw(dt, alpha, now) {
    const blend = playing ? (feedback.slow > 0 ? Math.min(1, slowBudget + alpha * 0.36) : alpha) : 1;
    playerController.draw(dt, blend, playing);
    cameraController.update(dt, playing);
    enemyController.draw(dt, blend);
    mission.draw(now, playing, dt);
    parkour.draw(now, playing);
    fx.update(dt);
    fx.dashEcho(dt, playing && player.st === 'dash' && settings.motion > 0.1);
    hud.update(player, style);
    if (playing) {
      const fight = enemies.some(
        (enemy) => enemy.hp > 0 && enemy.pos.distanceToSquared(player.pos) < 23 ** 2,
      );
      audio.intensity(
        enemyController.boss?.hp > 0 ? 2 : Number(fight),
        style.rank.startsWith('S') ? style.rank.length : 0,
        Number(player.parkourTime > 0 && Math.hypot(player.vel.x, player.vel.z) > 8),
      );
    }
    feedback.glitch *= Math.exp(-6 * dt);
    followLight(player.pos);
    renderer.render(scene, camera, now, feedback.glitch * settings.motion);
  }

  function resize() {
    renderer.resize(innerWidth, innerHeight);
    cameraController.resize(innerWidth, innerHeight);
    sun.castShadow = settings.pixels || innerWidth <= 1700;
  }

  resize();
  draw(FIXED_STEP, 1, performance.now());
  if (renderer.webgl.extensions.has('KHR_parallel_shader_compile'))
    await renderer.webgl.compileAsync(scene, camera);
  else renderer.webgl.compile(scene, camera);
  const stop = startFrameLoop(step, draw);

  return {
    chapter: chapter.id,
    records: mission.records,
    get hasCheckpoint() {
      return mission.hasCheckpoint;
    },
    play(mode) {
      if (mode) {
        defeated = false;
        mission.reset(mode);
        audio.mode(mode === 'arena' ? 'arena' : chapter.id);
      }
      mission.startClock();
      playing = true;
    },
    pause() {
      playing = false;
      mission.pauseClock();
      playerController.clear();
      audio.intensity(0);
    },
    press(action) {
      if (action === 'interact') {
        if (!parkour.interact()) mission.interact();
      }
      else playerController.press(action);
    },
    dispose() {
      playing = false;
      stop();
      physics.dispose();
      const assets = new Set();
      scene.traverse((object) => {
        if (object.geometry && !object.geometry.userData.cast) assets.add(object.geometry);
        if (object.isInstancedMesh) assets.add(object);
        if (object.skeleton) assets.add(object.skeleton);
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!material) continue;
          if (material.map) assets.add(material.map);
          assets.add(material);
        }
      });
      for (const asset of assets) asset.dispose();
      sun.dispose();
      renderer.webgl.renderLists.dispose();
      scene.clear();
    },
    release: playerController.release,
    look: cameraController.look,
    resize,
  };
}
