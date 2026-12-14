import { PerspectiveCamera } from 'three';
import { FIXED_STEP, startFrameLoop } from '../engine/frame-loop';
import { arenaWaves, createArenaRun } from './arena-run';
import { createCameraController } from './camera';
import { createDash } from './dash';
import { createEffects } from './effects';
import { createFieldSupplies } from './field-supplies';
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

export async function createArena({ chapter, controls, audio, hud, renderer, cityClock, settings, onResult, onReward, onItems, onPrologueScene, onPrologueComplete }) {
  const { layout } = chapter;
  const isCity = Boolean(layout.cityPlan);
  const [cast, urban, opening, places] = await Promise.all([
    prepareCast(),
    isCity ? import('./living-city') : null,
    isCity ? import('./prologue') : null,
    isCity ? import('./city-attractions') : null,
  ]);
  const physics = createPhysics(layout);
  hud.progress(70, 'Montando ' + chapter.name);
  const { scene, followLight, sun } = createScenery(layout, chapter.art);
  const rig = createCastRig(cast, 'chico', 1.7, scene);
  const camera = new PerspectiveCamera(70, 1, 0.1, layout.radius * 2 + 140);
  const player = createPlayer(layout.playerSpawn, rig);
  const enemies = [];
  const feedback = { freeze: 0, glitch: 0 };
  const cameraController = createCameraController({ scene, camera, player, physics, settings,
    worldRadius: layout.radius, tour: layout.cityPlan?.tour });
  const fx = createEffects(scene, camera, rig);
  const style = createStyle((rank) => audio.play('rank', rank.length));
  let playing = false;
  let phoneOpen = false;
  let storyCall = false;
  let presentation = 'tour';
  let period = 'Dia';
  let defeated = false;
  let run = null;
  let itemSlot = 0;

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
    climbs: layout.climbs ?? [],
  };
  const playerController = createPlayerController({
    ...context,
    spawn: layout.playerSpawn,
    onVehicleStrike(actor, attack) { if (!prologue?.active) city?.strike(actor, attack); },
    onDefeat() {
      defeated = true;
      return true;
    },
  });
  const city = urban?.createLivingCity({ scene, cast, player, settings, physics, audio, fx,
    onVehicleHit: playerController.takeHit, cityPlan: layout.cityPlan });
  const attractions = places?.createCityAttractions({ scene, cast, player, hud, audio, cityPlan: layout.cityPlan });
  const rosterKinds = new Map();
  const waveRosters = isCity ? [[{ kind: 'levi' }]] : arenaWaves(chapter).map((wave) => wave.roster);
  for (const roster of [...chapter.objectives.map((objective) => objective.roster ?? []), ...waveRosters]) {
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
    cast,
    rosterKinds,
  });
  physics.register(player, 1.7);
  const parkour = createParkourInteractions({
    chapter, scene, player, launch: playerController.launch, controls, hud, style, audio,
  });
  const fieldSupplies = createFieldSupplies({
    chapter, scene, camera, player, controls, hud, audio, physics,
    collect(kind) {
      if (!run?.addItem(kind)) {
        hud.message('BOLSA CHEIA · USE UM ITEM');
        return false;
      }
      itemSlot = run.items.length - 1;
      showItems();
      return true;
    },
  });

  function placePlayer(point) {
    player.pos.fromArray(point);
    player.previous.copy(player.pos);
    player.vel.set(0, 0, 0);
    player.yaw = player.freestyle ? 0 : Math.PI;
    player.hp = player.mhp;
    player.lock = null;
    player.st = 'free';
    player.atk = null;
    player.t = player.rn = player.combo = player.counter = player.parkourTime = player.boostTime = 0;
    player.inv = 0.85;
    player.grounded = true;
    player.groundNormal.set(0, 1, 0);
    player.wb = player.wn = player.wk = null;
    player.coy = movement.jump.coyote;
    player.jumps = 1;
    player.dash = createDash(player.extraDash);
    player.offense = createOffense();
    player.dodgeCooldown = 0;
    player.airDodged = false;
    player.usedSpringInAir = false;
    player.attackContact = false;
    player.lax = player.laz = player.brake = 0;
    player.rail = null;
    player.grip = null;
    player.wallContact = 0;
    player.gesture = null;
    player.climbRate = 0;
    playerController.clear();
    playerController.resetTricks();
    cameraController.snap(player.freestyle ? Math.PI : 0);
    feedback.freeze = feedback.glitch = 0;
  }

  const prologue = opening?.createPrologue({ scene, camera, player, placePlayer, controls, physics,
    enemies: enemyController, hud, audio, settings, onScene: onPrologueScene, onComplete: onPrologueComplete });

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
    arenaRun: () => run,
    onResult(result) {
      playing = false;
      presentation = 'hold';
      audio.intensity(0);
      onResult(result);
    },
  });

  function startWave() {
    enemyController.setRoster(run.roster, run.wave, run.waveRules);
    audio.play(run.wave === run.totalWaves ? 'alarm' : 'checkpoint');
  }

  function showItems() {
    onItems(run?.items ?? [], itemSlot);
  }

  function cycleItem() {
    if (!run || run.status !== 'combat' || run.items.length < 2) return;
    itemSlot = (itemSlot + 1) % run.items.length;
    audio.play('nav');
    showItems();
  }

  function useItem() {
    if (!run || run.status !== 'combat') return;
    const item = run.items[itemSlot];
    if (!item) {
      hud.message('SEM ITENS');
      return;
    }
    if (item === 'kit') {
      if (player.hp >= player.mhp) {
        hud.message('VIDA CHEIA');
        return;
      }
      player.hp = Math.min(player.mhp, player.hp + 35);
      audio.play('checkpoint');
      hud.message('KIT DE CAMPO · VIDA RESTAURADA');
    } else if (item === 'spring') {
      if (!playerController.fieldSpring()) {
        hud.message(player.usedSpringInAir ? 'POUSE PARA USAR OUTRA MOLA' : 'MOLA INDISPONÍVEL NESTE MOVIMENTO');
        return;
      }
      hud.message('MOLA DE SALTO');
    } else if (item === 'boost') {
      if (!playerController.fieldTurbo()) {
        hud.message(player.fieldBoost > 0 ? 'TURBINA JÁ ATIVA' : 'USE A TURBINA NO CHÃO');
        return;
      }
      hud.message('TURBINA DE RUA');
    } else if (item === 'shield') {
      if (player.fieldShield > 0) {
        hud.message('PLACA JÁ ATIVA');
        return;
      }
      player.fieldShield = 10;
      fx.burst(player.pos.x, player.pos.y + 0.8, player.pos.z, 9, fx.SM2);
      audio.play('checkpoint');
      hud.message('PLACA PRONTA · ABSORVE UM ATAQUE');
    } else if (item === 'pulse') {
      const nearby = enemies.filter((enemy) => enemy.hp > 0 &&
        Math.abs(enemy.pos.y - player.pos.y) < 2 && enemy.pos.distanceToSquared(player.pos) <= 25 &&
        physics.unobstructed(player.pos, enemy.pos, 0.95));
      if (!nearby.length) {
        hud.message('SEM ALVOS PARA A BOBINA');
        return;
      }
      for (const enemy of nearby) {
        if (enemy.boss) enemy.vulnerable = Math.max(1.25, enemy.vulnerable);
        else {
          enemy.stun = Math.max(0.8, enemy.stun);
          enemy.pattern = null;
          enemy.cooldown = Math.max(0.35, enemy.cooldown);
        }
        fx.burst(enemy.pos.x, enemy.pos.y + 0.8, enemy.pos.z, 5, fx.SM2);
      }
      fx.burst(player.pos.x, player.pos.y + 0.5, player.pos.z, 18, fx.SM2);
      audio.play('shock');
      feedback.glitch = Math.max(0.14, feedback.glitch);
      hud.message('BOBINA DE CHOQUE');
    }
    run.useItem(itemSlot);
    itemSlot = Math.max(0, Math.min(itemSlot, run.items.length - 1));
    showItems();
  }

  function rememberPositions() {
    player.previous.copy(player.pos);
    for (const enemy of enemies) if (enemy.active) enemy.previous.copy(enemy.pos);
  }

  function step(dt) {
    if (!playing || hud.dialogActive) return;
    cityClock.seconds += dt;
    if (prologue?.active && !prologue.step(defeated, dt)) {
      defeated = false;
      return;
    }
    if (defeated) {
      defeated = false;
      if (run) {
        mission.finishArena(false);
        return;
      }
      mission.defeat();
      audio.play('respawn');
      hud.message('PONTO DE RETORNO');
    }
    if (run && enemyController.liveCount === 0 && run.clearWave()) {
      if (run.status === 'complete') mission.finishArena(true);
      else {
        playing = false;
        mission.pauseClock();
        playerController.clear();
        audio.intensity(0);
        audio.play('rank', 2);
        onReward({ wave: run.wave, totalWaves: run.totalWaves, choices: run.choices });
      }
      return;
    }
    if (!prologue?.active) mission.step();
    style.step(dt);
    if (!playing) return;
    if (run?.status === 'combat') fieldSupplies.step(dt, run.at);
    rememberPositions();
    if (!prologue?.active) city?.stepTraffic(dt, player.pos);
    if (feedback.freeze > 0) {
      feedback.freeze -= dt;
      return;
    }
    playerController.step(dt);
    if (!prologue?.active) parkour.step(dt);
    enemyController.step(dt);
    physics.step();
  }

  function draw(dt, alpha, now) {
    if (!playing && presentation === 'off') return;
    const blend = playing ? alpha : 1;
    const active = playing && !hud.dialogActive;
    if (!prologue?.cinematic) {
      playerController.draw(dt, blend, active, phoneOpen || storyCall);
      cameraController.update(dt, active ? 'play' : playing ? 'hold' : presentation);
      enemyController.draw(dt, blend);
    }
    if (prologue?.active) prologue.draw(playing ? dt : 0);
    if (city && (active || presentation === 'tour')) {
      const observer = playing ? player.pos : camera.position;
      city.update(dt, observer, active && !prologue?.active);
    }
    const exploring = active && !prologue?.active && !run;
    if (attractions && (exploring || presentation === 'tour')) attractions.update(dt, now / 1000, exploring);
    if (!prologue?.active) mission.draw(now, playing || run?.status === 'reward', dt);
    parkour.draw(now, playing && !prologue?.active);
    fieldSupplies.draw(now, playing && !prologue?.active);
    if (exploring) {
      const climb = playerController.nearbyClimb();
      const shop = attractions?.closest();
      if (climb) hud.interact(climb.label, controls.code('interact'), 'Subir');
      else if (shop) hud.interact(shop.name, controls.code('interact'), 'Comprar em', shop.style);
    }
    fx.update(dt);
    fx.dashEcho(dt, playing && player.st === 'dash' && settings.motion > 0.1);
    hud.update(player, style);
    if (playing) {
      const fight = !prologue?.cinematic && enemies.some(
        (enemy) => enemy.hp > 0 && enemy.pos.distanceToSquared(player.pos) < 23 ** 2,
      );
      audio.intensity(
        !prologue?.cinematic && enemyController.boss?.hp > 0 ? 2 : Number(fight),
        style.rank.startsWith('S') ? style.rank.length : 0,
        Number(player.parkourTime > 0 && Math.hypot(player.vel.x, player.vel.z) > 8),
      );
    }
    audio.wind(active ? Math.hypot(player.vel.x, player.vel.z) : 0);
    feedback.glitch *= Math.exp(-6 * dt);
    period = followLight(!playing && presentation === 'tour' ? camera.position : player.pos, cityClock.seconds);
    hud.period(period);
    renderer.render(scene, camera, now, feedback.glitch * settings.motion);
  }

  function visitShop(shop) {
    const offer = attractions.offer(shop);
    const key = controls.code('interact').replace(/^Key/, '');
    mission.pauseClock();
    hud.dialog([{ speaker: offer.speaker, role: offer.role, text: offer.text,
      offer: { label: offer.label + ' · ' + key + ' / X', select: offer.select } }], () => mission.startClock());
    audio.play('nav');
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
    isCity,
    advanceEscape: () => prologue?.advancePrompt(),
    prologueCall(lines) {
      storyCall = true;
      audio.play('nav');
      mission.pauseClock();
      hud.dialog(lines, () => { storyCall = false; mission.startClock(); });
    },
    get period() { return period; },
    get cinematic() { return Boolean(prologue?.cinematic); },
    present(mode) {
      if (prologue?.active) prologue.stop();
      hud.wallet(null);
      phoneOpen = false;
      presentation = mode;
    },
    records: mission.records,
    save: () => !prologue?.active && mission.save(),
    get hasCheckpoint() {
      return mission.hasCheckpoint;
    },
    get activeCards() {
      return run?.activeCards ?? [];
    },
    play(mode, seed, savedArena) {
      phoneOpen = false;
      presentation = 'hold';
      if (mode && prologue?.active) prologue.stop();
      if (mode) {
        defeated = false;
        run = mode === 'arena' ? createArenaRun(chapter, seed, savedArena) : null;
        player.arenaMode = Boolean(run);
        player.freestyle = ['city','continue-city'].includes(mode);
        player.arenaUpgrades = run?.upgrades;
        player.mhp = 100 + (run?.upgrades.maxHealth ?? 0);
        player.fieldBoost = player.fieldShield = 0;
        itemSlot = 0;
        fieldSupplies.reset(run?.seed ?? null);
        if (mode === 'prologue') {
          style.reset();
          player.extraDash = 0;
          player.perks = { reflect: false, aerialRecovery: false };
          prologue.start();
        } else {
          mission.reset(mode, savedArena);
          if (run) startWave();
        }
        audio.mode(mode === 'arena' ? 'arena' : chapter.id, chapter.id);
      }
      audio.focusMusic(true);
      if (attractions && !run && !prologue?.active) attractions.showWallet(true);
      else hud.wallet(null);
      showItems();
      if (!prologue?.active) mission.startClock();
      playing = true;
    },
    chooseReward(id) {
      const card = run?.choose(id);
      if (!card) return false;
      const hp = player.hp;
      player.mhp = 100 + run.upgrades.maxHealth;
      player.extraDash = run.upgrades.dash;
      player.perks.reflect = run.upgrades.reflect;
      placePlayer(run.at);
      player.hp = Math.min(player.mhp, hp + 6 + (card.heal ?? 0));
      startWave();
      showItems();
      hud.message(run.modifier ? `${run.modifier.label.toUpperCase()} · ${run.modifier.description}` : card.name.toUpperCase());
      mission.startClock();
      playing = true;
      return true;
    },
    pause() {
      playing = false;
      phoneOpen = true;
      presentation = 'hold';
      mission.pauseClock();
      playerController.clear();
      audio.focusMusic(false);
    },
    press(action) {
      if (prologue?.escape) { prologue.press(action); return; }
      if (prologue?.cinematic || (prologue?.active && action === 'interact')) return;
      if (action === 'interact') {
        const handled = fieldSupplies.interact() || playerController.interactClimb() || parkour.interact();
        const shop = !handled && !run && attractions?.closest();
        if (shop) visitShop(shop);
        else if (!handled) mission.interact();
        if (hud.dialogActive) {
          controls.clear();
          playerController.clear();
        }
      } else if (action === 'item') useItem();
      else if (action === 'cycle-item') cycleItem();
      else playerController.press(action);
    },
    dispose() {
      playing = false;
      stop();
      physics.dispose();
      fx.dispose();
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
    setMouseOrbit: cameraController.setMouseOrbit,
    resize,
  };
}
