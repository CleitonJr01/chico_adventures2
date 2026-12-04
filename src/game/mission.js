import { Mesh, MeshBasicMaterial, OctahedronGeometry, RingGeometry, Vector3, DoubleSide } from 'three';
import { nextChapter } from './campaign';
import { animRig, createCastRig } from './rig';
import {
  readCheckpoint,
  readRecords,
  saveCheckpoint,
  saveRecords,
  recordChapter,
  earnedAbilities,
} from './progress';

export function createMission({
  chapter,
  cast,
  scene,
  camera,
  controls,
  hud,
  audio,
  player,
  style,
  enemies,
  placePlayer,
  onResult,
}) {
  const records = readRecords();
  const { objectives, guide, secret, layout } = chapter;
  const target = new Vector3(),
    markerPoint = new Vector3(),
    secretPoint = new Vector3(...secret);
  const marker = new Mesh(new OctahedronGeometry(0.29), new MeshBasicMaterial({ color: 0xa0ffe3 }));
  const beacon = new Mesh(
    new RingGeometry(0.91, 1.04, 32).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: 0x7ee1c9,
      side: DoubleSide,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  const relic = new Mesh(new OctahedronGeometry(0.26), new MeshBasicMaterial({ color: 0xffbf63 }));
  const npc = createCastRig(cast, guide.model, 1.68, scene);
  const npcPoint = new Vector3(...guide.point);
  npc.g.position.copy(npcPoint);
  npc.g.rotation.y = 0.36;
  scene.add(marker, beacon, relic);

  let mode = null,
    index = 0,
    engaging = false,
    deaths = 0,
    elapsed = 0,
    saveTick = 0,
    found = false,
    finished = false;
  let clockStartedAt = null,
    talked = 0,
    returnPoint = layout.playerSpawn;
  const clock = () => elapsed + (clockStartedAt === null ? 0 : (performance.now() - clockStartedAt) / 1000);
  const checkpointIndex = (point) => objectives.findIndex((objective) => objective.checkpoint === point);
  const near = (point, radius, height) =>
    Math.hypot(player.pos.x - point[0], player.pos.z - point[2]) < radius &&
    Math.abs(player.pos.y - point[1]) < height;
  const outside = (point) => [point[0], point[1], point[2] + 2.75];

  function storePoint(point) {
    saveCheckpoint({
      chapter: chapter.id,
      point,
      seconds: clock(),
      deaths,
      found,
      score: style.score,
      peak: style.peak,
    });
  }

  function activate(objective) {
    engaging = true;
    enemies.setRoster(objective.roster);
    returnPoint = objective.respawnAt ?? outside(objective.at);
    if (objective.type === 'boss') player.hp = player.mhp;
    else if (objective.checkpoint) player.hp = Math.min(player.mhp, player.hp + 30);
    if (objective.checkpoint) storePoint(objective.checkpoint);
    audio.play(objective.type === 'boss' ? 'alarm' : 'checkpoint');
  }

  function phaseComplete() {
    index++;
    engaging = false;
    audio.play('checkpoint');
    hud.message('PASSAGEM LIBERADA');
  }

  function finish() {
    finished = true;
    elapsed = clock();
    clockStartedAt = null;
    saveCheckpoint(null);
    const before = earnedAbilities();
    const record = recordChapter(chapter.id, elapsed, style.score);
    const reward =
      chapter.id === 'metro' && !before.reflect
        ? 'Parry refletor liberado.'
        : chapter.id === 'feira' && !before.aerialRecovery
          ? 'Recarga aérea por defesa perfeita liberada.'
          : '';
    if (chapter.id === 'sinal') {
      records.bestTime = records.bestTime === null ? elapsed : Math.min(elapsed, records.bestTime);
      records.routeScore = Math.max(records.routeScore, style.score);
    }
    const unlocked = !records.extraDash;
    records.extraDash = true;
    saveRecords(records);
    const next = nextChapter(chapter.id);
    audio.cue('win');
    audio.play('finish');
    onResult({
      id: chapter.id,
      chapter: chapter.name,
      next: next?.id,
      nextName: next?.name,
      seconds: elapsed,
      score: style.score,
      rank: style.peak,
      deaths,
      found,
      record,
      unlocked,
      reward,
    });
  }

  function reset(nextMode) {
    const resume = nextMode === 'continue-route' ? readCheckpoint() : null;
    mode = nextMode === 'arena' ? 'arena' : 'route';
    clockStartedAt = null;
    elapsed = deaths = saveTick = index = talked = 0;
    found = finished = engaging = false;
    returnPoint = layout.playerSpawn;
    style.reset();
    player.extraDash = records.extraDash ? 1 : 0;
    player.perks = earnedAbilities();
    placePlayer(returnPoint);
    player.inv = 0;
    if (mode === 'arena') {
      enemies.spawnTraining();
      return;
    }
    enemies.setRoster([]);
    if (!resume || (resume.chapter ?? 'sinal') !== chapter.id) {
      saveCheckpoint(null);
      return;
    }
    const restored = checkpointIndex(resume.point);
    if (restored < 0) return;
    elapsed = resume.seconds;
    deaths = resume.deaths;
    found = resume.found;
    style.restore(resume.score, resume.peak);
    const objective = objectives[restored];
    returnPoint = objective.respawnAt ?? outside(objective.at);
    if (objective.type === 'visit') index = restored + 1;
    else {
      index = restored;
      activate(objective);
    }
    placePlayer(returnPoint);
  }

  function updateTarget(at, now) {
    markerPoint.fromArray(at);
    beacon.position.copy(markerPoint).y += 0.039;
    marker.position.copy(markerPoint).y += 1.2 + 0.12 * Math.sin(now * 0.005);
    marker.rotation.y = now * 0.0019;
    camera.updateMatrixWorld();
    target.copy(marker.position).applyMatrix4(camera.matrixWorldInverse);
    const behind = target.z >= -0.1;
    if (behind) target.z = -Math.max(0.1, Math.abs(target.z));
    target.applyMatrix4(camera.projectionMatrix);
    if (behind && Math.abs(target.x) < 0.9) target.x = Math.sign(target.x || 1) * 0.9;
    const edge = Math.max(Math.abs(target.x) / 0.86, Math.abs(target.y) / 0.68, 1);
    const distance = Math.hypot(markerPoint.x - player.pos.x, markerPoint.z - player.pos.z);
    const elevation = markerPoint.y - player.pos.y;
    hud.waypoint(target.x / edge, target.y / edge, distance, elevation,
      behind || edge > 1 ? Math.atan2(-target.y, target.x) : null);
  }

  return {
    records,
    reset,
    get hasCheckpoint() {
      return readCheckpoint() !== null;
    },
    startClock() {
      clockStartedAt ??= performance.now();
    },
    pauseClock() {
      elapsed = clock();
      clockStartedAt = null;
    },
    interact() {
      if (mode !== 'route' || engaging || finished || !near(guide.point, 2.4, 1.65)) return;
      audio.play('nav');
      if (talked === 2) {
        hud.dialog(guide.name, guide.role, 'O bairro ainda vai ouvir esse sinal. Segue em frente.');
      } else if (found) {
        talked = 2;
        style.award('favor-' + guide.id, guide.reward);
        player.hp = player.mhp;
        audio.play('checkpoint');
        hud.dialog(guide.name, guide.role, guide.answer, `Vida restaurada · +${guide.reward} de estilo`);
      } else {
        hud.dialog(guide.name, guide.role, talked ? guide.reminder : guide.request);
        talked = 1;
      }
    },
    defeat() {
      deaths++;
      const active = objectives[index];
      if (mode === 'route' && engaging && active.roster) enemies.setRoster(active.roster);
      placePlayer(returnPoint);
      audio.cue('loss');
    },
    step(dt) {
      if (!mode || finished) return;
      if (mode === 'arena') {
        saveTick += dt;
        if (saveTick > 0.8 && style.score > records.arenaScore) {
          records.arenaScore = style.score;
          saveRecords(records);
          saveTick = 0;
        }
        return;
      }
      if (!found && near(secret, 1.22, 1.3)) {
        found = true;
        records.foundSignal = true;
        saveRecords(records);
        style.award('secret', 72);
        audio.cue('secret');
        audio.play('checkpoint');
        hud.message(chapter.secretName.toUpperCase() + ' · ENCONTRADO');
      }
      const objective = objectives[index];
      if (engaging) {
        if (enemies.liveCount === 0) phaseComplete();
        return;
      }
      if (objective.type === 'visit' && objective.at[1] >= 3 && !player.grounded) return;
      if (!near(objective.at, objective.radius ?? 2.25, objective.at[1] > 1.5 ? 0.95 : 1.28)) return;
      if (objective.roster) activate(objective);
      else if (objective.type === 'exit') finish();
      else {
        returnPoint = objective.respawnAt ?? objective.at;
        if (objective.checkpoint) {
          player.hp = player.mhp;
          storePoint(objective.checkpoint);
          hud.message('CHECKPOINT ATUALIZADO');
        }
        audio.play('ready');
        index++;
      }
    },
    draw(now, playing, dt) {
      const inRoute = playing && mode === 'route' && !finished;
      const inArena = playing && mode === 'arena';
      const nearby = inArena ? enemies.nearbyCount : null;
      const scout = inArena && nearby === 0 ? enemies.closest : null;
      const objective = objectives[index];
      const objectiveVisible = inRoute && (!engaging || !near(objective.at, 24, 10));
      marker.visible = beacon.visible = objectiveVisible;
      npc.g.visible = mode !== 'arena';
      if (npc.g.visible) {
        if (near(guide.point, 5, 2))
          npc.g.rotation.y = Math.atan2(player.pos.x - npcPoint.x, player.pos.z - npcPoint.z);
        animRig(npc, { spd: 0, mode: 'free', air: false, vy: 0, tw: 1 }, dt);
        npc.sL.rotation.z += Math.sin(now * 0.002) * dt * 0.64;
        npc.head.rotation.z += Math.sin(now * 0.0016 + 1) * dt * 0.42;
      }
      const talk = inRoute && !engaging && near(guide.point, 2.4, 1.5);
      hud.interact(talk ? guide.name : null, controls.code('interact'));
      relic.visible = inRoute && !found;
      relic.position.copy(secretPoint).y += 0.68 + 0.13 * Math.sin(now * 0.003);
      relic.rotation.y = now * 0.0018;
      if (objectiveVisible) updateTarget(objective.at, now);
      else if (scout) updateTarget(scout.pos.toArray(), now);
      else hud.waypoint(null);
      const activeBoss = engaging && objective.type === 'boss' ? enemies.boss : null;
      hud.objective(
        playing
          ? {
              chapter: mode === 'arena' ? 'TREINAMENTO' : chapter.name,
              title: mode === 'arena' ? 'Arena livre' : objective.title,
              hint:
                mode === 'arena'
                  ? scout
                    ? 'Siga o marcador até a ameaça mais próxima.'
                    : 'Explore o cais, os silos e a oficina. As criaturas reaparecem no próprio setor.'
                  : objective.hint,
              count: inArena ? nearby :
                engaging && objective.type === 'encounter' && inRoute ? enemies.liveCount : null,
              progress: inRoute ? `${index + 1}/${objectives.length}` : null,
              seconds: clock(),
              boss: activeBoss,
            }
          : null,
      );
    },
  };
}
