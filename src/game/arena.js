import {createStreetCombat} from './street-combat';
import {createFreerun,prepareFreerun} from './freerun';
import {createRides} from './rides';
import {createCarChase} from './car-chase';
import {createWanted} from './wanted';
import {createRiver,inRiver} from './river';
import {createStreetDrive} from './street-drive';
import {createMinimap} from '../ui/minimap';
import {createCityLife} from './city-life';
import {createProfile} from './nerd-profile';
import { createPlannedCity } from './planned-city';
import { createDeliveries } from './deliveries';
import { PerspectiveCamera } from 'three';
import { FIXED_STEP, startFrameLoop } from '../engine/frame-loop';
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

export async function createArena({ controls, audio, hud, renderer, cityClock, settings, onPrologueScene, onPrologueComplete }) {
  const layout = createPlannedCity();
  const [cast, urban, opening, places] = await Promise.all([
    prepareCast(),
    import('./living-city'),
    import('./prologue'),
    import('./city-attractions'),
  ]);
  const course=prepareFreerun(layout);
  const physics = createPhysics(layout);
  hud.progress(70, 'Montando Itabuna City');
  const { scene, followLight, sun } = createScenery(layout);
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
  let presentation = 'tour';
  let period = 'Dia';
  let defeated = false;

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
    onEnemyDown(){if(!prologue?.active)combat.win();},
    onContact(e){if(!prologue?.active)combat.hit(e);},
    onCityStrike(actor,attack,yaw) {
      if(!prologue?.active && !life.venues.current)return combat.strike(attack,yaw)||city.strike(actor,attack,yaw);
    },
    onDefeat() {
      defeated = true;
      return true;
    },
  });
  const city = urban?.createLivingCity({ scene, cast, player, settings, physics, audio, fx,
    reportCrime:(points,reason)=>wanted.report(points,reason), onVehicleHit: playerController.takeHit, cityPlan: layout.cityPlan });
  const attractions = places?.createCityAttractions({ scene, cast, player, hud, audio, cityPlan: layout.cityPlan });
  const rosterKinds = new Map([['levi', 1], ['gunner', 3]]);
  const enemyController = createEnemies({
    ...context,
    layout,
    scene,
    camera,
    onPlayerHit: playerController.takeHit,
    onVehicleHit:amount=>drive.damage(amount),
    evade: playerController.evade,
    deflect: playerController.deflect,
    reflectHit: playerController.reflectHit,
    cast,
    rosterKinds,
  });
  const chase=layout.cityPlan ? createCarChase({player,physics,city,bounds:layout.cityPlan.bounds,streets:layout.cityPlan.streets,notify:text=>hud.message(text),damage:amount=>drive.damage(amount)}):null;
  const wanted=createWanted({chase,player,physics,enemies,controller:enemyController,hud,audio,radius:layout.radius});
  physics.register(player, 1.7, true);
  const parkour = createParkourInteractions({
    plan: layout.cityPlan, scene, player, launch: playerController.launch, controls, hud, style, audio,
  });
  function placePlayer(point, facing = player.freestyle ? 0 : Math.PI) {
    player.swimming=false;
    player.pos.fromArray(point);
    player.previous.copy(player.pos);
    player.vel.set(0, 0, 0);
    player.yaw = facing;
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
    player.throwTime = 0;
    player.attackContact = false;
    player.lax = player.laz = player.brake = 0;
    player.rail = null;
    player.grip = null;
    player.mantleEdge = null;
    player.wallContact = 0;
    player.gesture = null;
    player.climbRate = 0;
    playerController.clear();
    playerController.resetTricks();
    cameraController.snap(facing === 0 ? Math.PI : facing - Math.PI);
    feedback.freeze = feedback.glitch = 0;
  }

  const mission = createMission({
    layout, cast, controls, scene, camera, hud, audio, player, style, enemies: enemyController, placePlayer,
  });

  const prologue = opening?.createPrologue({ cast, layout, fx, guideTo: mission.guideTo, scene, camera, player, placePlayer, controls, physics,
    enemies: enemyController, hud, audio, settings, onScene: onPrologueScene, onComplete: onPrologueComplete });

  const profile=createProfile(attractions,{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
  const jobs = createDeliveries({profile,scene,player,controls,physics,hud,audio,fx,plan:layout.cityPlan,wallet:attractions,mission});

  const life=createCityLife({profile,wallet:attractions,scene,player,cast,placePlayer,physics,plan:layout.cityPlan,
    climbs:layout.climbs,controls,renderer,camera,view:cameraController.view,hud,mission,city,clock:cityClock,jobs,enemies:enemyController});

  physics.streetProps(scene.userData.obstacles,scene.userData.shakeTree);
  const river=createRiver(scene,physics,fx);
  const drive=createStreetDrive({...context,scene,cast,city,life,playerController});
  const freerun=createFreerun(course,{...context,scene,playerController,layout});
  physics.step(); // Refresh spatial queries before choosing clear parking spots.
  const rides=createRides({...context,scene,life,river,playerController,city});
  const combat=createStreetCombat({...context,scene,profile,mission,playerController});
  life.inviteMatos=combat.invite;
  life.freerun=course;
  const radar=createMinimap({patrols:chase?.markers,plan:layout.cityPlan,climbs:layout.climbs,player,life,enemies,jobs,mission,view:cameraController.view});

  // Shopkeepers, the guide and job actors do not belong to the walking crowd.
  const residents=[];
  scene.traverse(node=>{if(node.userData.solidPerson)residents.push(node);});

  function rememberPositions() {
    player.previous.copy(player.pos);
    for (const enemy of enemies) if (enemy.active) enemy.previous.copy(enemy.pos);
  }

  function step(dt) {
    if (!playing || hud.dialogActive) return;
    if(feedback.slow>0){
      feedback.slow-=dt;
      if(settings.motion>.1)dt*=.36;
    }
    cityClock.seconds += dt;
    if (prologue?.active && !prologue.step(defeated, dt)) {
      defeated = false;
      return;
    }
    if (defeated) {
      defeated = false;
      combat.reset();rides.reset();freerun.reset();drive.reset();
      life.reset();
      wanted.clear();
      mission.defeat();
      audio.play('respawn');
      hud.message('PONTO DE RETORNO');
    }
    if (!prologue?.active) {
      if(!life.venues.current&&!player.driving&&!player.swimming)mission.step();
      life.step(dt);
      jobs?.step(dt);
      if (hud.dialogActive) return;
    }
    style.step(dt);
    if (!playing) return;
    rememberPositions();
    if (!prologue?.active) city?.stepTraffic(dt, player.pos);
    if (feedback.freeze > 0) {
      feedback.freeze -= dt;
      return;
    }
    const outdoors=!prologue?.active&&!life.venues.current;
    if(!prologue?.active)combat.step(dt,outdoors);
    if(outdoors)river.step(dt,player);
    const wet=outdoors&&!player.driving&&!rides.active&&!life.work.driving&&inRiver(player.pos.x,player.pos.z)&&player.pos.y<.27&&player.vel.y<=0;
    if(wet&&!player.swimming){
      player.bob=0;player.bobRate=Math.max(-2,player.vel.y*.15);
      player.st='free';player.lock=null;player.atk=null;playerController.clear();
      player.vel.multiplyScalar(.23);player.vel.y=0;
      fx.burst(player.pos.x,.24,player.pos.z,14,fx.SM2);audio.play('splash');
    }
    player.swimming=wet;
    const riding=player.driving;
    physics.syncPeople(enemies,outdoors ? city.walkers : [],!riding && !life.work.driving,residents);
    if(outdoors)drive.step(dt);
    // Don't keep a stunned rider in a loop that skips the on-foot recovery timer.
    if(player.st==='hurt'){
      if(rides.active)rides.leave(false);
      if(life.work.driving)life.work.cancel();
    }
    if(!riding){
      if(rides.active)rides.step(dt);
      else if(wet)river.swim(dt,player,controls,cameraController.view.yaw);
      else if(life.work.driving)life.work.drive(dt);
      else if(!life.transit&&!life.actions.busy&&(!outdoors||!freerun.step(dt)))playerController.step(dt);
    }
    if (outdoors && !riding && !rides.active && !wet && !life.work.driving) parkour.step(dt);
    if(!prologue?.active)wanted.step(dt,outdoors);
    enemyController.step(dt);
    physics.step();
  }

  function draw(dt, alpha, now) {
    if (!playing && presentation === 'off') return;
    if(playing&&feedback.slow>0&&settings.motion>.1)dt*=.36;
    const blend = playing ? alpha : 1;
    const active = playing && !hud.dialogActive;
    if (!prologue?.cinematic) {
      playerController.draw(dt, blend, active, phoneOpen, life.transit);
      cameraController.update(dt, active ? 'play' : playing ? 'hold' : presentation, blend);
      enemyController.draw(dt, blend);
    }
    if (prologue?.active) prologue.draw(playing ? dt : 0,now);
    if (city && (active || presentation === 'tour')) {
      const observer = playing ? player.pos : camera.position;
      city.update(dt, observer, active && !prologue?.active);
    }
    const exploring = active && !prologue?.active;
    if (attractions && (exploring || presentation === 'tour')) attractions.update(dt, now / 1000, exploring);
    if (!prologue?.active) mission.draw(now, playing, dt);
    parkour.draw(now, playing && !prologue?.active);
    jobs?.draw(now,exploring);
    if (exploring || (active && prologue?.running)) {
      if (prologue?.running) hud.interact(null);
      const climb = playerController.nearbyClimb();
      const shop = exploring && attractions?.closest();
      const job = exploring && !life.dates.active && !life.delivery && life.work.active<0 && jobs?.nearby();
      if (climb) hud.interact(climb.label, controls.code('interact'), 'Subir');
      else if (job) hud.interact(job.name,controls.code('interact'),'Entregar',job.seconds+' s • 3 destinos');
      else if (shop) hud.interact(shop.name, controls.code('interact'), 'Comprar em', shop.style);
    }
    life.draw(now,dt,exploring);
    if(exploring||player.driving||player.swimming){
      if(player.swimming){
        player.m.g.position.y+=player.bob-.78;
        hud.interact('da água',controls.code('jump').replace('Space','Espaço'),'Sair');
      }
      drive.draw();
      if(exploring){rides.draw();freerun.draw();if(!rides.active&&!player.driving&&!life.work.driving)combat.draw();}
    }
    hud.wanted(exploring?wanted:null,enemyController.boss);
    radar(now,active && !prologue?.cinematic && !life.venues.current,Boolean(prologue?.active));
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
    const vehicle=life.transit?'metro':drive.model||player.m.rideMotion?.kind;
    const velocity=life.transit?life.trainSpeed:Math.hypot(player.vel.x,player.vel.z);
    const braking=!life.transit&&controls.held(rides.active?'slide':'jump');
    audio.engine(active&&vehicle?velocity:-1,vehicle,braking);
    audio.wind(active ? Math.hypot(player.vel.x, player.vel.z) : 0);
    feedback.glitch *= Math.exp(-6 * dt);
    period = followLight(!playing && presentation === 'tour' ? camera.position : player.pos, cityClock.seconds);
    hud.period(period);
    renderer.render(scene, camera, now, feedback.glitch * settings.motion);
  }

  function visitShop(shop) {
    const offer = attractions.offer(shop,order=>{
      if(player.grounded && player.st==='free'){
        controls.clear();
        playerController.clear();
        life.actions.start(false,order);
      }
    });
    const key = controls.code('interact').replace(/^Key/, '');
    hud.dialog([{ speaker: offer.speaker, role: offer.role, text: offer.text,
      offer: { label: offer.label + ' · ' + key + ' / X', select: offer.select } }]);
    audio.play('nav');
  }

  function resize() {
    renderer.resize(innerWidth, innerHeight);
    cameraController.resize(innerWidth, innerHeight);
  }

  resize();
  draw(FIXED_STEP, 1, performance.now());
  if (renderer.webgl.extensions.has('KHR_parallel_shader_compile'))
    await renderer.webgl.compileAsync(scene, camera);
  else renderer.webgl.compile(scene, camera);
  const stop = startFrameLoop(step, draw);

  return {
    advanceEscape: () => prologue?.advancePrompt(),
    get life(){return prologue?.active?null:life;},
    get period() { return period; },
    get cinematic() { return Boolean(prologue?.cinematic || life.transit || life.actions.busy); },
    present(mode) {
      if (prologue?.active) prologue.stop();
      wanted.clear();
      combat.reset();rides.reset();freerun.reset();drive.reset();
      life.reset();
      hud.wallet(null);
      phoneOpen = false;
      presentation = mode;
    },
    save: () => !prologue?.active && mission.save(),
    play(mode) {
      phoneOpen = false;
      presentation = 'hold';
      if (mode && prologue?.active) prologue.stop();
      if (mode) {
        wanted.clear();
        city.resetWalkers();
        combat.reset();rides.reset();freerun.reset();drive.reset();
        life.reset();
        defeated = false;
        player.freestyle = mode !== 'prologue';
        player.mhp = 100;
        player.fieldBoost = player.fieldShield = 0;
        if (mode === 'prologue') {
          style.reset();
          player.extraDash = 0;
          player.perks = { reflect: false, aerialRecovery: false };
          prologue.start();
        } else {
          mission.reset(mode);
        }
        audio.mode('sinal', 'sinal');
      }
      audio.focusMusic(true);
      if (attractions && !prologue?.active) attractions.showWallet(true);
      else hud.wallet(null);
      playing = true;
    },
    pause() {
      playing = false;
      phoneOpen = true;
      presentation = 'hold';
      playerController.clear();
      audio.engine(-1);
      audio.focusMusic(false);
    },
    press(action) {
      if(life.transit||life.actions.busy)return;
      if(player.driving){
        if(action==='interact')drive.interact();
        if(action==='trick')drive.leap();
        return;
      }
      if(rides.active){
        if(action==='interact'||action==='jump'||action==='trick')rides.leave(action!=='interact');
        return;
      }
      if(life.work.driving&&action==='trick'){
        const {x,z}=player.vel;
        life.work.cancel();
        playerController.launch([x,12,z],true);
        hud.message('Moto abandonada • turno encerrado');
        return;
      }
      if(freerun.press(action))return;
      if(player.swimming){
        if(action==='interact'&&rides.interact())return;
        if(action==='jump'){player.vel.y=11;player.swimming=false;player.grounded=false;audio.play('jump');}
        return;
      }
      if (prologue?.escape) { prologue.press(action); return; }
      if (prologue?.running && action === 'interact') { playerController.interactClimb(); return; }
      if (prologue?.cinematic || (prologue?.active && action === 'interact')) return;
      if (action === 'interact') {
        const handled = (!prologue?.active && (playerController.throwTarget() || (!life.work.driving&&combat.pickup()) || rides.interact() || drive.interact() || life.interact())) || playerController.interactClimb() || (!life.dates.active && !life.delivery && life.work.active<0 && jobs?.start()) || parkour.interact();
        const shop = !handled && attractions?.closest();
        if (shop) visitShop(shop);
        else if (!handled) mission.interact();
        if (hud.dialogActive || life.actions.busy) {
          controls.clear();
          playerController.clear();
        }
      } else if(life.work.driving)return;
      else if (action === 'item') jobs.launch();
      else playerController.press(action);
    },
    dispose() {
      playing = false;
      stop();
      audio.engine(-1);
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
