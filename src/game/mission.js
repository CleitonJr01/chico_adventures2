import { Mesh, MeshBasicMaterial, OctahedronGeometry, RingGeometry, Vector3, DoubleSide } from 'three';
import { nextChapter } from './campaign';
import { animRig, createCastRig } from './rig';
import liaPortrait from '../assets/menu/retrato-lia.webp';
import doraPortrait from '../assets/menu/retrato-dora.webp';
import noxPortrait from '../assets/menu/retrato-nox.webp';
import {
  readCheckpoint,
  readArenaCheckpoint,
  readCityCheckpoint,
  readRecords,
  saveCheckpoint,
  saveArenaCheckpoint,
  saveCityCheckpoint,
  saveRecords,
  recordChapter,
  earnedAbilities,
} from './progress';

const portraits = { lia: liaPortrait, dora: doraPortrait, nox: noxPortrait };
const replies = {
  sinal: ['surpreso', 'Uma fita lá em cima? Pode deixar. Vou pelo telhado.'],
  metro: ['assustado', 'Um trem vazio chegando sozinho… tá. Eu procuro o bilhete.'],
  feira: ['irritado', 'Tomaram até os telhados da feira? Eu vou abrir passagem.'],
  praca: ['neutro', 'Chave ao lado da turbina. Entendi. A praça volta a acender hoje.'],
};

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
  arenaRun,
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
    found = false,
    finished = false;
  let clockStartedAt = null,
    talked = 0,
    returnPoint = layout.playerSpawn;
  let cityPoint = layout.playerSpawn;
  const clock = () => elapsed + (clockStartedAt === null ? 0 : (performance.now() - clockStartedAt) / 1000);
  const checkpointIndex = (point) => objectives.findIndex((objective) => objective.checkpoint === point);
  const near = (point, radius, height) =>
    Math.hypot(player.pos.x - point[0], player.pos.z - point[2]) < radius &&
    Math.abs(player.pos.y - point[1]) < height;
  const outside = (point) => [point[0], point[1], point[2] + 2.75];

  function snapshotStats() {
    return {
      seconds: clock(),
      deaths,
      score: style.score,
      peak: style.peak,
    };
  }

  function storePoint(point, manual) {
    return saveCheckpoint({
      chapter: chapter.id,
      point,
      ...snapshotStats(),
      found,
      ...(manual && { manual }),
    });
  }

  function activate(objective, writeCheckpoint = true) {
    engaging = true;
    enemies.setRoster(objective.roster);
    returnPoint = objective.respawnAt ?? outside(objective.at);
    if (objective.type === 'boss') player.hp = player.mhp;
    else if (objective.checkpoint) player.hp = Math.min(player.mhp, player.hp + 30);
    if (objective.checkpoint && writeCheckpoint) storePoint(objective.checkpoint);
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

  function restoreStats(save) {
    elapsed = save.seconds;
    deaths = save.deaths;
    style.restore(save.score, save.peak);
  }

  function reset(nextMode, savedArena) {
    const resume = nextMode === 'continue-route' ? readCheckpoint() : null;
    mode = nextMode === 'arena' ? 'arena' : ['city', 'continue-city'].includes(nextMode) ? 'city' : 'route';
    clockStartedAt = null;
    elapsed = deaths = index = talked = 0;
    found = finished = engaging = false;
    const run = arenaRun();
    cityPoint = nextMode === 'continue-city' ? readCityCheckpoint() ?? layout.playerSpawn : layout.playerSpawn;
    returnPoint = mode === 'city' ? cityPoint : run?.at ?? layout.playerSpawn;
    style.reset();
    player.extraDash = run ? run.upgrades.dash : Number(records.extraDash);
    player.perks = run ? { reflect: run.upgrades.reflect, aerialRecovery: false } : earnedAbilities();
    placePlayer(returnPoint);
    if (mode === 'city') {
      enemies.setRoster([]);
      return;
    }
    if (run) {
      if (savedArena) {
        restoreStats(savedArena);
        player.hp = Math.min(player.mhp, savedArena.hp);
      }
      return;
    }
    player.inv = 0;
    enemies.setRoster([]);
    if (!resume || (resume.chapter ?? 'sinal') !== chapter.id) {
      saveCheckpoint(null);
      return;
    }
    if (resume.point === 'manual') {
      const { index: savedIndex, at, engaging: wasEngaging, talked: savedTalk } = resume.manual;
      const savedObjective = objectives[savedIndex];
      if (!savedObjective || Math.hypot(at[0], at[2]) > layout.radius || at[1] < 0 || at[1] > 60) return;
      restoreStats(resume);
      index = savedIndex;
      talked = savedTalk;
      found = resume.found;
      if (wasEngaging && savedObjective.roster) activate(savedObjective, false);
      returnPoint = at;
      placePlayer(returnPoint);
      return;
    }
    const restored = checkpointIndex(resume.point);
    if (restored < 0) return;
    restoreStats(resume);
    found = resume.found;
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
    save() {
      if (finished) return false;
      if (mode === 'city') return saveCityCheckpoint(cityPoint);
      const run = arenaRun();
      if (run) return player.hp > 0 && saveArenaCheckpoint({
        chapter: chapter.id, hp: player.hp, ...snapshotStats(), ...run.snapshot(),
      });
      return mode === 'route' && storePoint('manual', {
        index, at: [...returnPoint], engaging, talked,
      });
    },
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
      if (!['route','city'].includes(mode) || engaging || finished || !near(guide.point, 2.4, 1.65)) return;
      audio.play('nav');
      const guideLine = (text) => ({
        speaker: guide.name, role: guide.role, portrait: portraits[guide.model], text,
      });
      const chico = (expression, text, reward) => ({ speaker: 'ChicoNerd', expression, text, reward });
      let lines;
      if (talked === 2) {
        lines = [
          guideLine('O bairro ainda vai ouvir esse sinal. Segue em frente.'),
          chico('neutro', 'Eu sigo. Diz pro pessoal ficar de olho nos telhados.'),
        ];
      } else if (found) {
        talked = 2;
        style.award('favor-' + guide.id, guide.reward);
        player.hp = player.mhp;
        audio.play('checkpoint');
        lines = [
          guideLine(guide.answer),
          chico('feliz', 'Sabia que ia valer a pena dar a volta!', `Vida restaurada · +${guide.reward} de estilo`),
        ];
      } else {
        lines = talked
          ? [guideLine(guide.reminder), chico('pensativo', 'Deixa eu lembrar do caminho… vou tentar por outro lado.')]
          : [guideLine(guide.request), chico(...replies[chapter.id])];
        talked = 1;
      }
      elapsed = clock();
      clockStartedAt = null;
      hud.dialog(lines, () => { if (!finished) clockStartedAt ??= performance.now(); });
      return true;
    },
    defeat() {
      deaths++;
      const active = objectives[index];
      if (mode === 'route' && engaging && active.roster) enemies.setRoster(active.roster);
      placePlayer(returnPoint);
      audio.cue('loss');
    },
    finishArena(cleared) {
      const run = arenaRun();
      if (!run || finished) return;
      finished = true;
      elapsed = clock();
      clockStartedAt = null;
      const saved = readArenaCheckpoint();
      if (saved?.chapter === chapter.id && saved.seed === run.seed) saveArenaCheckpoint(null);
      const record = style.score > records.arenaScore;
      if (record) {
        records.arenaScore = style.score;
        saveRecords(records);
      }
      audio.cue(cleared ? 'win' : 'loss');
      onResult({
        mode: 'arena', id: chapter.id, chapter: chapter.name, cleared,
        seed: run.seed,
        waves: cleared ? run.totalWaves : run.wave - 1, totalWaves: run.totalWaves,
        seconds: elapsed, score: style.score, rank: style.peak, record,
      });
    },
    step() {
      if (mode === 'city') {
        if (player.grounded && player.st === 'free') cityPoint = player.pos.toArray();
        return;
      }
      if (mode !== 'route' || finished) return;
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
      const run = mode === 'arena' ? arenaRun() : null;
      const scout = playing && run && (enemies.nearbyCount === 0 || enemies.liveCount === 1) ? enemies.closest : null;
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
      const inCity = mode === 'city';
      const talk = (inRoute || (playing && inCity)) && !engaging && near(guide.point, 2.4, 1.5);
      hud.interact(talk ? guide.name : null, controls.code('interact'));
      relic.visible = inRoute && !found;
      relic.position.copy(secretPoint).y += 0.68 + 0.13 * Math.sin(now * 0.003);
      relic.rotation.y = now * 0.0018;
      if (objectiveVisible) updateTarget(objective.at, now);
      else if (scout) updateTarget(scout.pos.toArray(), now);
      else hud.waypoint(null);
      const activeBoss = run || (engaging && objective.type === 'boss') ? enemies.boss : null;
      hud.objective(
        playing
          ? {
              chapter: run ? 'Arena Livre · ' + chapter.name : chapter.name,
              title: inCity ? 'Exploração livre' : run ? run.name : objective.title,
              hint: run
                ? scout && enemies.nearbyCount === 0
                  ? 'Siga o marcador até a próxima criatura.'
                  : `${controls.code('trick').replace(/^Key/, '')} + direção no ar · Manobra`
                : inCity ? 'Escadas amarelas levam aos telhados. Use a manobra aérea para pontuar.' : objective.hint,
              count: run ? enemies.liveCount :
                engaging && objective.type === 'encounter' && inRoute ? enemies.liveCount : null,
              modifier: run?.modifier,
              progress: inCity ? null : run ? `Onda ${run.wave}/${run.totalWaves}` : `${index + 1}/${objectives.length}`,
              seconds: inCity ? null : clock(),
              boss: activeBoss,
            }
          : null,
      );
    },
  };
}
