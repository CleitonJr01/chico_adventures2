import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';
import { Object3D, PerspectiveCamera, Scene, Vector3 } from 'three';

let vite,
  createStyle,
  createControls,
  actions,
  readRecords,
  saveRecords,
  formatTime,
  readCheckpoint,
  saveCheckpoint;
let district, checkpoints, archetypes, attacks, chapters, cityChapter, nextChapter, bossPatterns;
let createSettings, dash, movement;
let offense;
let createPlayer, createPlayerController;
let arenaRoster, parkourItems;
let arenaWaves, createArenaRun, tricks;
let fieldSupplyLocations, fieldSupplyPlacements;
let fieldDropClock, railPath;
let createFieldSupplies;
let cityLight, streetStep, readArenaCheckpoint, saveArenaCheckpoint;
let steerMomentum, movementState, trafficSignal;
let createCameraController, cameraTuning;
before(async () => {
  vite = await createServer({
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  ({ createStyle } = await vite.ssrLoadModule('/src/game/style.ts'));
  ({ createControls, actions } = await vite.ssrLoadModule('/src/game/controls.ts'));
  ({ createCameraController, cameraTuning } = await vite.ssrLoadModule('/src/game/camera.js'));
  ({ readRecords, saveRecords, formatTime, readCheckpoint, saveCheckpoint,
    readArenaCheckpoint, saveArenaCheckpoint } =
    await vite.ssrLoadModule('/src/game/progress.ts'));
  ({ cityLight } = await vite.ssrLoadModule('/src/game/day-cycle.ts'));
  ({ steerMomentum, movementState } = await vite.ssrLoadModule('/src/game/locomotion.ts'));
  ({ trafficSignal } = await vite.ssrLoadModule('/src/game/living-city.js'));
  ({ streetStep } = await vite.ssrLoadModule('/src/game/city-layout.ts'));
  ({ district, checkpoints } = await vite.ssrLoadModule('/src/game/district.ts'));
  ({ archetypes, bossPatterns } = await vite.ssrLoadModule('/src/game/enemy-archetypes.ts'));
  ({ chapters, cityChapter, nextChapter } = await vite.ssrLoadModule('/src/game/campaign.ts'));
  ({ createSettings } = await vite.ssrLoadModule('/src/game/settings.ts'));
  ({ movement } = await vite.ssrLoadModule('/src/game/movement.ts'));
  ({ createPlayer, createPlayerController } = await vite.ssrLoadModule('/src/game/player.js'));
  dash = await vite.ssrLoadModule('/src/game/dash.ts');
  offense = await vite.ssrLoadModule('/src/game/offense.ts');
  ({ arenaRoster } = await vite.ssrLoadModule('/src/game/arena-spawns.ts'));
  ({ arenaWaves, createArenaRun } = await vite.ssrLoadModule('/src/game/arena-run.ts'));
  ({ fieldSupplyLocations, fieldSupplyPlacements } = await vite.ssrLoadModule('/src/game/field-supply-layout.ts'));
  fieldDropClock = await vite.ssrLoadModule('/src/game/field-drop-clock.ts');
  ({ createFieldSupplies } = await vite.ssrLoadModule('/src/game/field-supplies.js'));
  ({ railPath } = await vite.ssrLoadModule('/src/game/rail-path.ts'));
  tricks = await vite.ssrLoadModule('/src/game/parkour-tricks.ts');
  ({ parkourItems } = await vite.ssrLoadModule('/src/game/parkour-items.ts'));
  attacks = await vite.ssrLoadModule('/src/game/attacks.ts');
});
after(() => vite?.close());

test('a órbita manual tem prioridade sobre a mira, respeita os limites verticais e devolve o controle à mira', () => {
  const player = {
    pos: new Vector3(), vel: new Vector3(), m: { g: new Object3D() }, grounded: true,
    lock: { hp: 1, pos: new Vector3(0, 0, -5), m: { g: new Object3D() } },
  };
  const orbit = createCameraController({
    scene: new Scene(), camera: new PerspectiveCamera(), player,
    physics: { cameraFraction: () => 1 },
  });
  const settle = () => {
    for (let i = 0; i < 180; i++) orbit.update(1 / 60, 'play');
  };
  orbit.setMouseOrbit(true);
  orbit.look(260, 2000);
  settle();
  assert.ok(Math.abs(orbit.view.yaw + 0.624) < 0.001);
  assert.ok(Math.abs(orbit.view.pitch - cameraTuning.maxPitch) < 0.001);
  orbit.look(0, -4000);
  settle();
  assert.ok(Math.abs(orbit.view.pitch - cameraTuning.minPitch) < 0.001);
  orbit.setMouseOrbit(false);
  settle();
  assert.ok(Math.abs(orbit.view.yaw) < 0.001);
  assert.ok(Math.abs(orbit.view.pitch - 0.16) < 0.001);
});

test('a câmera segue a física interpolada e a vibração não altera o caminho da colisão', () => {
  const player = {
    pos: new Vector3(10, 1, 0), previous: new Vector3(9, 1, 0), vel: new Vector3(), grounded: false,
    st: 'free', m: { g: new Object3D() },
  };
  player.m.g.position.set(-70, -30, 60);
  const camera = new PerspectiveCamera();
  let sweep;
  const orbit = createCameraController({
    scene: new Scene(), camera, player,
    physics: { cameraFraction(from, to) { sweep = [from.clone(), to.clone()]; return .52; } },
  });
  orbit.update(1 / 60, 'play', .25);
  assert.equal(sweep[0].x, 9.25);
  for (let i = 0; i < 180; i++) orbit.update(1 / 60, 'play', .25);
  const stopped = camera.position.clone();
  orbit.view.shake = .7;
  for (let i = 0; i < 20; i++) {
    orbit.update(1 / 60, 'play', .25);
    assert.ok(camera.position.distanceTo(stopped) < .001);
  }
});

test('a borda usa a face tocada e rejeita puxar Chico para o lado em uma quina', async () => {
  const { ledgePoints } = await vite.ssrLoadModule('/src/game/ledge.ts');
  const box = { x: 0, z: 0, w: 4, d: 3, h: 4.25, zone: 0 };
  const normal = new Vector3(0, 0, 1);
  const hold = ledgePoints(box, normal, new Vector3(.45, 2.98, 2.02), .45);
  assert.deepEqual(hold.edge.toArray(), [.45, 4.25, 1.5]);
  assert.equal(hold.hang.x, hold.top.x);
  assert.ok(hold.hang.z > 1.95 && hold.top.z < 1);
  assert.equal(ledgePoints(box, normal, new Vector3(1.95, 2.98, 2.02), .45), null);
});

test('a direção no ar conserva velocidade e a inversão no chão responde sem interferir no eixo vertical', () => {
  const velocity = new Vector3(0, 9, 22);
  const turn = new Vector3(1, 0, 0);
  for (let step = 0; step < 12; step++) steerMomentum(velocity, turn, 15.8, false, true, 1 / 60);
  assert.ok(velocity.x > 14);
  assert.ok(Math.hypot(velocity.x, velocity.z) > 21);
  assert.equal(velocity.y, 9);
  assert.equal(steerMomentum(velocity, new Vector3(-1,0,0), 15.8, true, false, 1 / 60), true);
  assert.equal(movementState({ st:'free', grounded:false, vel:velocity, gesture:'wall-jump', takeoff:.18, landing:0 }), 'WallJumping');
  assert.equal(movementState({ st:'hang', grounded:false, vel:velocity, gesture:null, takeoff:0, landing:0 }), 'LedgeGrab');
});

test('a exploração urbana usa uma planta própria e o ciclo do semáforo é periódico', () => {
  assert.equal(cityChapter.layout.urban, true);
  assert.ok(cityChapter.layout.cityPlan);
  assert.ok(chapters.every(({ layout }) => !layout.urban && !layout.cityPlan));
  assert.equal(trafficSignal(0,0), 'green');
  assert.equal(trafficSignal(7.5,0), 'amber');
  assert.equal(trafficSignal(10,0), 'red');
  assert.equal(trafficSignal(14,0), 'green');
});

test('a retomada da cidade traz a posição antiga para a entrada e conserva a posição da planta nova', async () => {
  const { readCityCheckpoint, saveCityCheckpoint } = await vite.ssrLoadModule('/src/game/progress.ts');
  const previousStorage = globalThis.localStorage;
  const values = new Map([['chico.origens.city.v1', JSON.stringify([8, 14, 58])]]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  });
  try {
    assert.deepEqual(readCityCheckpoint(), cityChapter.layout.playerSpawn);
    const point = cityChapter.layout.climbs[0].exit;
    assert.equal(saveCityCheckpoint(point), true);
    assert.deepEqual(readCityCheckpoint(), point);
    saveCityCheckpoint([620, 0, 0]);
    assert.deepEqual(readCityCheckpoint(), cityChapter.layout.playerSpawn);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: previousStorage });
  }
});

test('as ruas dos quatro mapas formam uma rede contínua entre lotes e os bairros ganham acessos verticais', () => {
  for (const { layout, name } of chapters) {
    const { streets } = layout;
    const key = (x, z) => `${x},${z}`;
    const tiles = new Map(streets.map((tile) => [key(tile.x, tile.z), tile]));
    assert.ok(tiles.size > 60, name);
    assert.equal(tiles.size, streets.length, name);
    const accessible = [streets[0]];
    const seen = new Set([key(streets[0].x, streets[0].z)]);
    for (const tile of accessible) {
      for (const [direction, [dx, dz]] of [[0, -1], [1, 0], [0, 1], [-1, 0]].entries()) {
        if (!(tile.links & (1 << direction))) continue;
        const nextKey = key(tile.x + dx * streetStep, tile.z + dz * streetStep);
        const next = tiles.get(nextKey);
        assert.ok(next?.links & (1 << ((direction + 2) % 4)), name);
        if (seen.has(nextKey)) continue;
        seen.add(nextKey);
        accessible.push(next);
      }
    }
    assert.equal(seen.size, tiles.size, name);
    assert.ok(layout.ramps.some(({ high, w }) => high === 1.52 && w === 3.6), name);
  }
});

test('dia, tarde e noite fecham um ciclo contínuo de seis minutos', () => {
  assert.equal(cityLight(18).period, 'Dia');
  assert.equal(cityLight(170).period, 'Tarde');
  assert.equal(cityLight(260).period, 'Noite');
  assert.equal(cityLight(260).night, 1);
  assert.ok(cityLight(18).sunlight > cityLight(170).sunlight);
  assert.ok(cityLight(170).sunlight > cityLight(260).sunlight);
  assert.deepEqual(cityLight(378), cityLight(18));
  assert.ok(Math.abs(cityLight(359.99).sunlight - cityLight(0).sunlight) < 0.001);
});

test('variedade supera repetição e a nota reage a dano e inatividade', () => {
  const ranks = [];
  const style = createStyle((rank) => ranks.push(rank));
  assert.equal(style.award('jab', 50), 50);
  assert.ok(style.award('jab', 50) < 50);
  assert.equal(style.award('rush', 50), 50);
  for (const action of ['dash', 'counter', 'vault', 'slam', 'perfect', 'finisher']) style.award(action, 100);
  assert.equal(style.rank, 'SSS');
  assert.ok(ranks.includes('SSS'));
  const points = style.score;
  style.damage();
  assert.notEqual(style.rank, 'SSS');
  style.step(32);
  assert.equal(style.rank, 'D');
  assert.equal(style.score, points);
  assert.equal(style.peak, 'SSS');
  style.reset();
  assert.equal(style.score, 0);
});

test('migração mantém remapeamentos da v1 e atribui uma tecla livre ao slide', () => {
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  });
  const legacyKeys = Object.fromEntries(
    actions.filter(([id]) => id !== 'slide').map(([id, , key]) => [id, key]),
  );
  legacyKeys.jump = 'ControlLeft';
  localStorage.setItem('arena_keys', JSON.stringify(legacyKeys));
  const controls = createControls();
  assert.equal(controls.code('jump'), 'ControlLeft');
  assert.notEqual(controls.code('slide'), controls.code('jump'));
  const remap = controls.setBinding('slide', 'KeyW');
  assert.equal(remap.swappedLabel, 'FRENTE');
  assert.equal(controls.press('KeyW'), 'slide');
  assert.equal(controls.release('KeyW'), 'slide');
  assert.equal(controls.setBinding('slide', 'F2').accepted, false);
  controls.gamepad(0.25, 0.75);
  assert.deepEqual(controls.movement(), [0.25, 0.75]);
  controls.clear();
  assert.deepEqual(controls.movement(), [0, 0]);

  const remapped = Object.fromEntries(actions.filter(([id]) => id !== 'cycle-item')
    .map(([id, , key]) => [id, key]));
  Object.assign(remapped, { fwd: 'KeyV', back: 'KeyX', left: 'KeyZ', right: 'KeyB' });
  localStorage.setItem('arena_keys', JSON.stringify(remapped));
  const migrated = createControls();
  assert.equal(migrated.code('fwd'), 'KeyV');
  assert.equal(new Set(actions.map(([id]) => migrated.code(id))).size, actions.length);
});

test('recordes e habilidade sobrevivem à leitura seguinte', () => {
  localStorage.setItem('chico.distrito.v1', '{');
  assert.equal(readRecords().extraDash, false);
  const data = { bestTime: 68.51, routeScore: 1480, arenaScore: 490, extraDash: true, foundSignal: true };
  saveRecords(data);
  assert.deepEqual(readRecords(), data);
  assert.equal(formatTime(data.bestTime), '01:08.5');
  const point = { point: 'antenna', seconds: 29.5, deaths: 1, score: 490, peak: 'A', found: true };
  saveCheckpoint(point);
  assert.deepEqual(readCheckpoint(), point);
  saveCheckpoint(null);
  assert.equal(readCheckpoint(), null);
});

test('o celular registra rota e Arena e restaura as próximas ofertas da mesma semente', () => {
  const stats = { seconds: 27, deaths: 0, score: 85, peak: 'B' };
  const route = { chapter: 'sinal', point: 'manual', ...stats, found: true,
    manual: { index: 2, at: [1, 0, 32], engaging: false, talked: 2 } };
  assert.ok(saveCheckpoint(route));
  assert.deepEqual(readCheckpoint(), route);
  assert.ok(saveCheckpoint(null));

  const chapter = chapters[0];
  const original = createArenaRun(chapter, 613953);
  original.clearWave();
  original.choose(original.choices[0].id);
  original.addItem('spring');
  const arena = { ...stats, chapter: chapter.id, hp: 70, ...original.snapshot() };
  assert.ok(saveArenaCheckpoint(arena));
  const saved = readArenaCheckpoint();
  assert.deepEqual(saved, arena);
  const restored = createArenaRun(chapter, saved.seed, saved);
  assert.deepEqual(restored.snapshot(), original.snapshot());
  assert.deepEqual(restored.upgrades, original.upgrades);
  assert.deepEqual(restored.roster, original.roster);
  restored.clearWave();
  original.clearWave();
  assert.deepEqual(restored.choices.map(({id}) => id), original.choices.map(({id}) => id));
  assert.ok(saveArenaCheckpoint(null));
  assert.equal(readArenaCheckpoint(), null);
});

test('o mesmo limite de dash vale no chão e no ar e a carga volta ao permanecer no chão', () => {
  const { createDash, spendDash, advanceDash, restoreDash } = dash;
  const state = createDash();
  const { cooldown, rechargeTime } = movement.dash;
  assert.equal(spendDash(state), true);
  assert.equal(spendDash(state), false);
  advanceDash(state, cooldown, false);
  assert.equal(spendDash(state), true);
  advanceDash(state, rechargeTime * 3, false);
  assert.equal(spendDash(state), false);
  advanceDash(state, rechargeTime * 0.75, true);
  advanceDash(state, rechargeTime, false);
  assert.equal(state.available, 0);
  advanceDash(state, rechargeTime * 0.25, true);
  assert.equal(state.available, 1);
  restoreDash(state);
  restoreDash(state);
  assert.equal(state.available, 2);
  assert.equal(createDash(1).available, 3);
});

test('a ofensiva desconta a animação da recuperação e mantém o teto por salto', () => {
  const { advanceOffense, beginAttack, createOffense, finishAttack, offenseTiming, openCounterWindow } = offense;
  const state = createOffense();
  assert.ok(beginAttack(state, false));
  finishAttack(state, true, false, 0, 0.15);
  assert.equal(state.recovery, 0);
  assert.equal(state.strikes, 1);
  for (let i = 0; i < offenseTiming.airLimit; i++) assert.ok(beginAttack(state, true));
  assert.equal(beginAttack(state, false), false);
  finishAttack(state, true, false, 0, 0.24);
  advanceOffense(state, 0.09, false, false);
  assert.equal(beginAttack(state, false), false);
  advanceOffense(state, 0.02, false, false);
  assert.equal(state.strikes, 0);
  assert.equal(beginAttack(state, true), false);
  advanceOffense(state, 0, false, true);
  assert.ok(beginAttack(state, false));

  finishAttack(state, false, false, 0.07, 0.08);
  advanceOffense(state, offenseTiming.missed, false, true);
  assert.equal(beginAttack(state, false), false);
  advanceOffense(state, 0.08, false, true);
  assert.ok(beginAttack(state, false));
  finishAttack(state, true, true, 0.15, 0.09);
  advanceOffense(state, offenseTiming.rest + 0.5, true, true);
  assert.equal(beginAttack(state, false), false);
  openCounterWindow(state);
  assert.equal(beginAttack(state, false), false);
  advanceOffense(state, offenseTiming.counterRecovery + 0.01, false, true);
  assert.ok(beginAttack(state, false));
  assert.equal(state.strikes, 1);
});

function movementFixture(move) {
  const player = createPlayer([0, 0, 0], null);
  const direction = [0, 0];
  const style = createStyle();
  const view = { yaw: 0, fovKick: 0 };
  const noop = () => {};
  const controller = createPlayerController({
    player, view, style,
    enemies: [],
    controls: { movement: () => direction },
    physics: { move: move ?? noop, jumpPadAt: noop },
    fx: { dust: noop, burst: noop, slashFx: noop, streak: noop },
    audio: { play: noop },
    hud: { message: noop },
    feedback: { freeze: 0, glitch: 0 },
  });
  const step = (frames = 1) => {
    for (let i = 0; i < frames; i++) controller.step(1 / 60);
  };
  return { player, direction, controller, style, step };
}

test('deslize usa a velocidade da corrida, conserva o embalo no salto e gasta ofensiva na rasteira', () => {
  const { player, direction, controller, step } = movementFixture();
  controller.press('slide');
  step(16);
  assert.equal(player.st, 'free');
  assert.equal(player.vel.length(), 0);

  direction[1] = 1;
  step(45);
  const runSpeed = -player.vel.z;
  controller.press('slide');
  step();
  assert.equal(player.st, 'slide');
  assert.ok(Math.abs(-player.vel.z - runSpeed) < 0.2);
  controller.press('jump');
  step(6);
  assert.equal(player.st, 'free');
  assert.ok(player.vel.y > 0);
  assert.ok(-player.vel.z > runSpeed * 0.87);

  player.grounded = true;
  player.vel.y = 0;
  controller.press('slide');
  step();
  assert.equal(player.st, 'slide');
  controller.press('atk');
  step(6);
  assert.equal(player.atk.id, 'slide-kick');
  assert.equal(player.offense.strikes, 1);
});

test('passo lateral tem janela curta, prêmio único e limite de uso no ar', () => {
  const { player, direction, controller, style, step } = movementFixture();
  player.lock = { hp: 1, pos: player.pos.clone().set(0, 0, 3) };
  direction[0] = 1;
  controller.press('dodge');
  step();
  assert.equal(player.st, 'dodge');
  assert.equal(player.yaw, 0);
  assert.ok(player.vel.x > 0);
  assert.equal(controller.evade(), true);
  const points = style.score;
  assert.equal(controller.evade(), true);
  assert.equal(style.score, points);
  step(9);
  assert.equal(controller.evade(), false);
  step(10);
  controller.press('dodge');
  step();
  assert.equal(player.st, 'free');

  player.grounded = false;
  step(20);
  controller.press('dodge');
  step();
  assert.equal(player.st, 'dodge');
  step(33);
  controller.press('dodge');
  step();
  assert.equal(player.st, 'free');
});

test('o modo ChicoNerd é opcional e fica salvo no navegador', () => {
  localStorage.removeItem('chico.settings.v2');
  const settings = createSettings();
  assert.equal(settings.values.chicoNerd, false);
  settings.values.chicoNerd = true;
  settings.save();
  assert.equal(createSettings().values.chicoNerd, true);
  localStorage.removeItem('chico.settings.v2');
});

test('o padrão visual antigo é atualizado, com opção de manter preferências retrô personalizadas', () => {
  localStorage.removeItem('chico.settings.v2');
  localStorage.setItem('chico.settings.v1', JSON.stringify({ crt: 0.28, pixels: true, palette: false, hints: false }));
  const settings = createSettings();
  assert.equal(settings.values.crt, 0);
  assert.equal(settings.values.palette, true);
  assert.equal(settings.values.pixels, true);
  assert.equal(settings.values.rays, true);
  assert.equal(settings.values.hints, false);
  localStorage.setItem('chico.settings.v1', JSON.stringify({ crt: 0.55, pixels: false, palette: true }));
  assert.equal(createSettings().values.crt, 0.55);
  assert.equal(createSettings().values.pixels, false);
  settings.values.crt = 0;
  settings.values.palette = false;
  settings.save();
  assert.equal(createSettings().values.crt, 0);
  assert.equal(createSettings().values.palette, false);
  localStorage.removeItem('chico.settings.v1');
  localStorage.removeItem('chico.settings.v2');
});

test('distrito define nove pontos únicos, plataformas sólidas e quatro inimigos com papéis distintos', () => {
  assert.equal(district.enemySpawns.length, 9);
  assert.equal(new Set(district.enemySpawns.map(String)).size, 9);
  assert.ok(district.platforms.every((p) => p.h > (p.base ?? 0)));
  assert.ok(
    district.platforms.some((p) => p.x === checkpoints.roof[0] && p.h === checkpoints.roof[1] && p.base > 0),
  );
  assert.equal(Object.keys(archetypes).filter((kind) => !['levi','besouro'].includes(kind)).length, 13);
  assert.ok(archetypes.pursuer.speed > archetypes.guard.speed);
  assert.ok(archetypes.gunner.range > archetypes.pursuer.range);
});

test('o duelo do prólogo tem espaço no interior da casa e Levi conserva a própria malha animada', async () => {
  const { readFile } = await import('node:fs/promises');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { house, duelStart, leviStart } = await vite.ssrLoadModule('/src/game/prologue-scene.js');
  const { bindLevi } = await vite.ssrLoadModule('/src/game/levi-rig.js');
  assert.equal(duelStart[1], 0);
  assert.equal(leviStart.y, 0);
  assert.ok(Math.abs(duelStart[2] - leviStart.z) >= 3);
  assert.ok(!cityChapter.layout.platforms.some((p) => (p.base ?? 0) < 3 &&
    Math.abs(house.x - p.x) < p.w / 2 + 5.8 && Math.abs(house.z - p.z) < p.d / 2 + 4.55));
  assert.deepEqual(bossPatterns.levi, [['jab', 'crush', 'wave'], ['dash', 'jab', 'crush'], ['volley', 'dash', 'jab', 'wave', 'crush']]);
  const bytes = await readFile(new URL('../src/assets/levi-feras-low-poly.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const root = bindLevi(scene.getObjectByProperty('isMesh', true));
  const mesh = root.getObjectByProperty('isSkinnedMesh', true);
  assert.equal(mesh.skeleton.bones.length, 13);
  const glasses = mesh.geometry.index.getX(420 * 3);
  const chain = mesh.geometry.index.getX(1295 * 3);
  const restGlasses = mesh.getVertexPosition(glasses, new Vector3());
  const restChain = mesh.getVertexPosition(chain, new Vector3());
  root.getObjectByName('head').rotation.y = Math.PI / 4;
  root.updateMatrixWorld(true);
  assert.ok(restGlasses.distanceTo(mesh.getVertexPosition(glasses, new Vector3())) > 0.04);
  assert.ok(restChain.distanceTo(mesh.getVertexPosition(chain, new Vector3())) < 1e-6);
});

test('a arena distribui criaturas pelos bairros e os itens ficam em superfícies acessíveis', () => {
  const roster = arenaRoster(chapters[0].layout);
  assert.equal(roster.length, 33);
  assert.equal(new Set(roster.map(({ kind }) => kind)).size, 9);
  assert.ok(roster.filter(({ x, z }) => Math.hypot(x, z) > 50).length >= 16);
  assert.ok(roster.filter(({ y }) => y > 2).length >= 5);

  for (const chapter of chapters) {
    const items = parkourItems[chapter.id];
    assert.equal(new Set(items.map(({ kind }) => kind)).size, 3);
    const points = items.map(({ at }) => at);
    if (chapter.id === 'sinal') points.push(...roster.map(({ x, y, z }) => [x, y ?? 0, z]));
    for (const [x, y, z] of points) {
      assert.ok(Math.hypot(x, z) < chapter.layout.radius);
      assert.ok(y === 0 || chapter.layout.platforms.some((platform) => platform.h === y &&
        Math.abs(platform.x - x) < platform.w / 2 && Math.abs(platform.z - z) < platform.d / 2));
      assert.ok(!chapter.layout.platforms.some((platform) => Math.abs(platform.x - x) < platform.w / 2 + .51 &&
        Math.abs(platform.z - z) < platform.d / 2 + .51 && (platform.base ?? 0) < y + 1.7 && platform.h > y + .12),
      `${chapter.id}: ${x}, ${y}, ${z}`);
    }
  }
});

test('as ondas da Arena usam setores e chefes distintos e só avançam após escolher uma carta válida', () => {
  for (const chapter of chapters) {
    const waves = arenaWaves(chapter);
    assert.equal(waves.length, 6);
    assert.deepEqual(waves.map(({ roster }) => roster.length), [3, 4, 5, 6, 7, 1]);
    assert.ok(new Set(waves.flatMap(({ roster }) => roster.map(({ kind }) => kind))).size >= 9);
    assert.equal(waves.at(-1).roster[0].kind, chapter.objectives.find(({ type }) => type === 'boss').roster[0].kind);
    assert.equal(new Set(waves.map(({ at }) => at.join(','))).size, 5);
    for (const { at, roster } of waves) {
      for (const { x, y = 0, z } of roster) {
        assert.ok(Math.hypot(x - at[0], z - at[2]) >= 6.5, chapter.id);
        assert.ok(!chapter.layout.platforms.some((block) =>
          (block.base ?? 0) < y + 1.7 && block.h > y + 0.1 &&
          Math.abs(x - block.x) < block.w / 2 + 0.4 && Math.abs(z - block.z) < block.d / 2 + 0.4,
        ), chapter.id);
      }
    }
    const run = createArenaRun(chapter, () => 0);
    for (let wave = 1; wave < run.totalWaves; wave++) {
      assert.equal(run.wave, wave);
      assert.equal(run.choose('punho-de-cobre'), null);
      assert.equal(run.clearWave(), true);
      assert.equal(run.clearWave(), false);
      assert.equal(new Set(run.choices.map(({ id }) => id)).size, 3);
      assert.equal(run.choose('qualquer-coisa'), null);
      assert.equal(run.status, 'reward');
      assert.ok(run.choose(run.choices[0].id));
    }
    assert.ok(run.upgrades.damage > 1);
    assert.ok(run.activeCards.some(({ count }) => count > 1));
    assert.equal(run.clearWave(), true);
    assert.equal(run.status, 'complete');
    assert.equal(run.choices.length, 0);
  }
});

test('o item da Arena fica na fila até o uso e uma nova partida limpa o inventário', () => {
  const run = createArenaRun(chapters[0], () => 0.62);
  assert.ok(run.clearWave());
  assert.equal(run.choices[0].id, 'kit-de-campo');
  assert.equal(run.useItem(), null);
  assert.ok(run.choose('kit-de-campo'));
  assert.deepEqual(run.items, ['kit']);
  assert.equal(run.useItem(), 'kit');
  assert.equal(run.useItem(), null);
  assert.ok(run.addItem('spring'));
  assert.ok(run.addItem('boost'));
  assert.ok(run.addItem('shield'));
  assert.equal(run.addItem('kit'), false);
  assert.equal(run.useItem(1), 'boost');
  assert.equal(run.useItem(2), null);
  assert.deepEqual(run.items, ['spring', 'shield']);
  assert.deepEqual(createArenaRun(chapters[0]).items, []);
});

test('a semente reproduz a rota, as cartas e os pontos de suprimento nos quatro mapas', () => {
  function route(chapter, seed) {
    const run = createArenaRun(chapter, seed);
    const stages = [];
    for (let index = 0; index < run.totalWaves; index++) {
      assert.equal(run.seed, seed);
      const { roster, at, modifier } = run;
      assert.equal(roster.length, index < 5 ? index + 3 : 1);
      assert.ok(roster.every(({ x, z }) => Math.hypot(x - at[0], z - at[2]) >= 6.5));
      assert.ok(run.clearWave());
      const cards = run.choices.map(({ id }) => id);
      stages.push({ roster, at, modifier: modifier?.id, cards });
      if (index < 5) assert.ok(run.choose(cards[0]));
    }
    assert.equal(new Set(stages.flatMap(({ modifier }) => modifier ? [modifier] : [])).size, 2);
    return stages;
  }
  for (const chapter of chapters) {
    const first = route(chapter, 281);
    const second = route(chapter, 964);
    assert.deepEqual(route(chapter, 281), first);
    assert.notDeepEqual(first.slice(1, 5).map(({ at }) => at), second.slice(1, 5).map(({ at }) => at));
    assert.deepEqual(first.at(-1).roster, second.at(-1).roster);
    const placements = fieldSupplyPlacements(chapter, 281);
    const alternative = fieldSupplyPlacements(chapter, 964);
    assert.ok(placements.length >= 20 && placements.length <= fieldSupplyLocations(chapter).length);
    assert.ok(placements.some(({ at }) => at[1] > 0));
    assert.deepEqual(placements, fieldSupplyPlacements(chapter, 281));
    assert.notDeepEqual(placements.map(({ at }) => at), alternative.map(({ at }) => at));
    assert.equal(new Set(placements.map(({ kind }) => kind)).size, 5);
  }
});

test('os suprimentos esperam 15 segundos antes da primeira remessa e um minuto entre remessas', () => {
  const clock = fieldDropClock.createFieldDropClock();
  assert.equal(clock(14.99), false);
  assert.equal(clock(0.01), true);
  assert.equal(clock(59.99), false);
  assert.equal(clock(0.01), true);
  const fresh = fieldDropClock.createFieldDropClock();
  assert.equal(fresh(1), false);
});

test('cápsulas só aparecem e podem ser coletadas depois do anúncio da remessa', () => {
  const chapter = chapters[0];
  const scene = new Scene();
  const player = { pos: new Vector3() };
  const collected = [];
  const notices = [];
  const supplies = createFieldSupplies({
    chapter, scene, player, audio: { play() {} },
    hud: { supplyNotice: (names) => notices.push(names), supplyMarker() {} },
    collect(kind) { collected.push(kind); return true; },
  });
  supplies.reset(96);
  const caches = scene.children.filter(({ name }) => name === 'field-supply');
  const visible = () => caches.filter(({ visible }) => visible);
  player.pos.copy(caches[0].position);
  assert.equal(visible().length, 0);
  assert.equal(supplies.interact(), false);
  supplies.step(15, chapter.layout.playerSpawn);
  assert.equal(visible().length, 2);
  assert.equal(notices.at(-1).length, 2);
  player.pos.copy(visible()[0].position);
  assert.equal(supplies.interact(), true);
  assert.equal(collected.length, 1);
  assert.equal(visible().length, 1);
  supplies.step(60, chapter.layout.playerSpawn);
  supplies.step(60, chapter.layout.playerSpawn);
  supplies.step(30, chapter.layout.playerSpawn);
  assert.equal(visible().length, 4);
  supplies.reset(null);
  assert.equal(visible().length, 0);
});

test('os cabos dos mapas jogáveis têm curva contínua com espaço para o Chico surfar', () => {
  for (const chapter of [...chapters, cityChapter]) {
    const cables = chapter.layout.rails.filter(({ sag }) => sag > 0);
    assert.ok(cables.length >= 3, chapter.id);
    for (const rail of cables) {
      const { curve, cable, length, progressAt } = railPath(rail);
      assert.ok(cable && length > 4);
      assert.ok(Math.abs(curve.getPoint(0.5).y - ((rail.start[1] + rail.end[1]) / 2 - rail.sag)) < 0.001);
      assert.ok(curve.getPointAt(progressAt(0.51)).distanceTo(curve.getPoint(0.51)) < 0.002);
      for (let i = 0; i <= 100; i++) {
        const { x, y, z } = curve.getPoint(i / 100);
        assert.ok(!chapter.layout.platforms.some((block) =>
          (block.base ?? 0) < y + 1.7 && block.h > y - 0.05 &&
          Math.abs(x - block.x) < block.w / 2 + 0.45 && Math.abs(z - block.z) < block.d / 2 + 0.45,
        ), `${chapter.id} ${rail.start.join(',')} em ${i}%`);
      }
    }
  }
});

test('poses variadas podem encadear no ar e só dão bônus em um pouso bem sucedido', () => {
  const { createTrickSequence, beginTrick, trickFromInput, advanceTrick, linkTrick, landTricks } = tricks;
  const sequence = createTrickSequence();
  linkTrick(sequence, 'rail');
  assert.ok(beginTrick(sequence, trickFromInput(0, 1), 0, 0));
  assert.equal(landTricks(sequence, 5, 0, false).points, 0);
  advanceTrick(sequence, 0.3, true);
  assert.equal(beginTrick(sequence, trickFromInput(0, 1), 1, 0), false);
  assert.ok(beginTrick(sequence, trickFromInput(1, 0), 1, 0));
  advanceTrick(sequence, 0.3, true);
  assert.equal(beginTrick(sequence, trickFromInput(0, -1), 3, 0), false);
  assert.equal(landTricks(sequence, 5, 0, true).points, 0);
  assert.equal(landTricks(sequence, 5, 0, false).family, 'parkour-link');
  assert.ok(landTricks(sequence, 5, 0, false).points > 50);
});

test('golpes têm identificadores únicos e janelas coerentes', () => {
  const moves = [
    ...attacks.groundAttacks,
    ...attacks.airAttacks,
    attacks.launchAttack,
    attacks.slamAttack,
    attacks.rushAttack,
    attacks.slideKickAttack,
    attacks.breakerAttack,
    attacks.finisherAttack,
    attacks.chargedAttack,
    attacks.railAttack,
  ];
  assert.equal(new Set(moves.map((attack) => attack.id)).size, moves.length);
  for (const { id, hs, he, dur, cancel, range, hitstop, dmg, posture } of moves) {
    assert.ok(0 < hs && hs < he && he <= dur, id);
    assert.ok(cancel >= he && cancel <= dur, id);
    assert.ok(range > 0 && hitstop > 0 && dmg > 0 && posture > 0, id);
  }
});

test('quatro fases têm checkpoints, saídas e um chefe com padrões distintos', () => {
  assert.equal(chapters.length, 4);
  for (const [index, chapter] of chapters.entries()) {
    const boss = chapter.objectives.find((target) => target.type === 'boss');
    assert.equal(chapter.objectives.at(-1).type, 'exit');
    assert.deepEqual(
      chapter.objectives.map((target) => target.checkpoint).filter(Boolean),
      ['outer-1', 'yard', 'outer-2', 'antenna'],
    );
    assert.ok(bossPatterns[boss.roster[0].kind].length >= 2);
    assert.equal(nextChapter(chapter.id)?.id, chapters[index + 1]?.id);
  }
  assert.equal(
    new Set(
      chapters.map((chapter) => chapter.objectives.find((target) => target.type === 'boss').roster[0].kind),
    ).size,
    4,
  );
  assert.equal(bossPatterns.warden.length, 3);
});

test('as quatro rotas principais percorrem os novos bairros com coberturas, trilhos e combate', () => {
  const models = new Set();
  for (const { name, layout, art, secret, objectives } of chapters) {
    const [x, y, z] = secret;
    assert.ok(layout.radius >= 150 && layout.platforms.length >= 130, name);
    assert.ok(objectives.length >= 24 && objectives.filter((target) => target.type === 'encounter').length === 3, name);
    const distance = objectives.slice(1).reduce((total, { at }, index) => {
      const previous = objectives[index].at;
      return total + Math.hypot(at[0] - previous[0], at[2] - previous[2]);
    }, 0);
    assert.ok(distance >= 650, name);
    for (const objective of objectives) {
      for (const [x, y, z] of [objective.at, ...(objective.respawnAt ? [objective.respawnAt] : []),
        ...(objective.roster ?? []).map(({x, z}) => [x, 0, z])]) {
        assert.ok(Math.hypot(x, z) < layout.radius, objective.title);
        assert.ok(!layout.platforms.some((p) => Math.abs(p.x - x) < p.w / 2 + 0.46 &&
          Math.abs(p.z - z) < p.d / 2 + 0.46 && (p.base ?? 0) < y + 1.7 && p.h > y + 0.12),
        `${name} · ${objective.title}`);
      }
    }
    assert.ok(layout.platforms.some((p) => p.parkour && Math.abs(p.h - y) < 0.05 &&
      Math.abs(p.x - x) <= p.w / 2 && Math.abs(p.z - z) <= p.d / 2), name);
    assert.ok(layout.rails.some(({ start, end }) => Math.hypot(start[0] - end[0], start[2] - end[2]) > 14), name);
    models.add(art.landmark.kind);
  }
  assert.equal(models.size, chapters.length);
});

test('o GLB autoral inclui todos os 14 intérpretes com esqueleto separado', async () => {
  const { readFile } = await import('node:fs/promises');
  const file = await readFile(new URL('../src/assets/elenco.glb', import.meta.url));
  assert.equal(file.subarray(0, 4).toString(), 'glTF');
  const description = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  assert.equal(description.meshes.length, 14);
  assert.equal(description.skins.length, 14);
  assert.ok(description.skins.every((skin) => skin.joints.length === 13));
  assert.ok(description.meshes.every((mesh) => mesh.primitives[0].attributes.WEIGHTS_0 !== undefined));
  assert.deepEqual(
    description.scenes[0].nodes.slice(0, 4).map((index) => description.nodes[index].name),
    ['chico', 'lia', 'dora', 'nox'],
  );
});

test('a cidade tem seis civis articulados, veículos de quatro rodas e faixas para o ônibus', async () => {
  const { readFile } = await import('node:fs/promises');
  const { civilianHeights } = await vite.ssrLoadModule('/src/game/living-city.js');
  const { streetSize, streetVehicles } =
    await vite.ssrLoadModule('/src/game/street-vehicles.ts');
  const file = await readFile(new URL('../src/assets/civis.glb', import.meta.url));
  const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  const heads = gltf.scenes[0].nodes.map((node) => gltf.nodes[node].name);
  assert.deepEqual(heads, Object.keys(civilianHeights));
  assert.ok(gltf.skins.every(({ joints }) => joints.length === 13));
  assert.ok(civilianHeights.adulto >= 1.7 && civilianHeights.adulta >= 1.7);
  assert.ok(civilianHeights.menino < civilianHeights.idoso && civilianHeights.menina < civilianHeights.adulta);
  assert.deepEqual([...new Set(streetVehicles.map(({ model }) => model))],
    ['car', 'taxi', 'bus', 'pickup', 'van', 'suv']);
  const bus = streetVehicles.find(({ model }) => model === 'bus');
  assert.ok(bus.size[1] > 2.7 && bus.size[2] > 5);
  assert.ok(2 * streetSize.laneOffset > bus.size[0]);
  assert.ok(streetSize.roadWidth / 2 > streetSize.laneOffset + bus.size[0] / 2);
});

function cityFootprintOverlaps(a, b, margin = 0.005) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 - margin &&
    Math.abs(a.z - b.z) < (a.d + b.d) / 2 - margin;
}

function supportsCityPoint(layout, [x, y, z]) {
  return layout.platforms.some((p) => Math.abs(y - p.h) < 0.05 &&
    Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2);
}

test('a planta liga todas as ruas em cruzamentos e deixa as faixas livres de edificações', () => {
  const { layout } = cityChapter;
  const { axesX, axesZ, streets, blocks, buildings } = layout.cityPlan;
  const alongX = streets.filter(({ axis }) => axis === 'x');
  const alongZ = streets.filter(({ axis }) => axis === 'z');
  assert.deepEqual(alongX.map(({ at }) => at).sort((a, b) => a - b), [...axesZ]);
  assert.deepEqual(alongZ.map(({ at }) => at).sort((a, b) => a - b), [...axesX]);
  for (const row of alongX) for (const column of alongZ) {
    assert.ok(row.min <= column.at && column.at <= row.max, `${column.at}, ${row.at}`);
    assert.ok(column.min <= row.at && row.at <= column.max, `${column.at}, ${row.at}`);
  }
  for (const { axis, min, max, at, width, sidewalk } of streets) {
    assert.ok(width > 5 && sidewalk >= 1.5, `${axis} ${at}`);
    const footprint = axis === 'x'
      ? { x: (min + max) / 2, z: at, w: max - min, d: width }
      : { x: at, z: (min + max) / 2, w: width, d: max - min };
    for (const block of layout.platforms) {
      if ((block.base ?? 0) >= 3.25 || block.h <= 0.24) continue;
      assert.ok(!cityFootprintOverlaps(footprint, block), `${axis} ${at} vs. ${block.x}, ${block.z}`);
    }
  }
  assert.ok(blocks.some(({ kind }) => kind === 'plaza'));
  assert.ok(blocks.some(({ kind }) => kind === 'garden'));
  const directions = { north: ['z', -1], south: ['z', 1], east: ['x', 1], west: ['x', -1] };
  const dimensions = { x: 'w', z: 'd' };
  for (const [index, building] of buildings.entries()) {
    const [normal, sign] = directions[building.front];
    const parallel = normal === 'x' ? 'z' : 'x';
    const face = building[normal] + sign * building[dimensions[normal]] / 2;
    const label = building.name ?? `${building.x}, ${building.z}`;
    assert.ok(streets.some(({ axis, at, width, sidewalk, min, max }) => axis === parallel &&
      building[parallel] >= min && building[parallel] <= max && (at - face) * sign >= width / 2 + sidewalk - 0.1), label);
    assert.ok(supportsCityPoint(layout, [building.x, building.h, building.z]), label);
    for (const previous of buildings.slice(0, index)) {
      assert.ok(!cityFootprintOverlaps(previous, building), label);
    }
  }
});

test('os circuitos de trânsito fecham na faixa e cada quadra tem um passeio contínuo', async () => {
  const { makeCityMobility, citySignalPhase, cityCrossingOpen } =
    await vite.ssrLoadModule('/src/game/city-traffic.ts');
  const { cityPlan } = cityChapter.layout;
  const { tracks, sidewalks, signals, crossings } = makeCityMobility(cityPlan);
  assert.equal(sidewalks.length, cityPlan.blocks.length);
  assert.ok(signals.length > 0);
  assert.equal(crossings.length, signals.length);
  for (const points of sidewalks) {
    assert.equal(points.length, 4);
    for (const { x, z } of points) {
      assert.ok(cityPlan.streets.filter(({ axis, at, width, sidewalk }) => {
        const offset = Math.abs((axis === 'x' ? z : x) - at);
        return offset >= width / 2 && offset <= width / 2 + sidewalk;
      }).length >= 2);
    }
  }
  for (const { path, spawnRanges } of tracks) {
    assert.ok(path.getPoint(0).distanceTo(path.getPoint(1)) < 0.001);
    assert.ok(spawnRanges.length > 0);
    for (let index = 0; index <= 100; index++) {
      const { x, z } = path.getPoint(index / 100);
      assert.ok(cityPlan.streets.some(({ axis, at, width, min, max }) => {
        const [along, across] = axis === 'x' ? [x, z] : [z, x];
        return along >= min && along <= max && Math.abs(across - at) < width / 2;
      }));
    }
  }
  assert.ok(tracks.length > 0);
  for (const { index } of signals) for (let tick = 0; tick < 40; tick += 0.25) {
    const horizontal = citySignalPhase(tick, index, 'x');
    const vertical = citySignalPhase(tick, index, 'z');
    assert.ok(horizontal === 'red' || vertical === 'red');
    if (cityCrossingOpen(tick, index)) assert.equal(horizontal + vertical, 'redred');
  }
});

test('escadas chegam a lajes sólidas e lagostas têm espaço para serem coletadas', () => {
  const { layout } = cityChapter;
  const { lobsters } = layout.cityPlan;
  assert.ok(layout.climbs.length >= 4);
  const standingSpace = ([x, y, z], radius) => !layout.platforms.some((p) =>
    (p.base ?? 0) < y + 1.5 && p.h > y + 0.12 && Math.abs(p.x - x) < p.w / 2 + radius &&
    Math.abs(p.z - z) < p.d / 2 + radius);
  for (const { foot, top, exit, label } of layout.climbs) {
    assert.deepEqual([foot[0], foot[2]], [top[0], top[2]], label);
    assert.ok(top[1] > foot[1], label);
    assert.ok(standingSpace(foot, 0), label);
    assert.ok(supportsCityPoint(layout, exit), label);
    assert.ok(standingSpace(exit, 0.3), label);
  }
  assert.ok(lobsters.length >= 4);
  assert.equal(new Set(lobsters.map(({ id }) => id)).size, lobsters.length);
  assert.ok(lobsters.filter(({ at }) => at[1] > 1).length >= 4);
  for (const { name, at } of lobsters) {
    assert.ok(at[1] === 0 || supportsCityPoint(layout, at), name);
    assert.ok(standingSpace(at, 0.3), name);
  }
});

test('o novo GLB do ChicoNerd articula botas, óculos e mochila nos próprios ossos', async () => {
  const { readFile } = await import('node:fs/promises');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const bytes = await readFile(new URL('../src/assets/chiconerd-low-poly.glb', import.meta.url));
  const glb = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const { scene } = await new GLTFLoader().parseAsync(glb, '');
  const root = scene.getObjectByName('chico');
  const mesh = root.getObjectByProperty('isSkinnedMesh', true);
  const { geometry } = mesh;
  const position = geometry.getAttribute('position');
  const weights = geometry.getAttribute('skinWeight');
  const rest = new Vector3();
  const posed = new Vector3();
  assert.equal(mesh.skeleton.bones.length, 13);
  root.updateMatrixWorld(true);
  for (let vertex = 0; vertex < position.count; vertex++) {
    const total = weights.getX(vertex) + weights.getY(vertex) + weights.getZ(vertex) + weights.getW(vertex);
    assert.ok(Math.abs(total - 1) < 1e-6);
    mesh.getVertexPosition(vertex, posed);
    assert.ok(rest.fromBufferAttribute(position, vertex).distanceTo(posed) < 1e-6);
  }

  const joint = geometry.getAttribute('skinIndex');
  const findVertex = (bone, at) => {
    const boneIndex = mesh.skeleton.bones.findIndex(({name}) => name === bone);
    for (let i = 0; i < position.count; i++)
      if (joint.getX(i) === boneIndex && at(i)) return i;
    assert.fail('Detalhe ausente no osso ' + bone);
  };
  const leftBoot = findVertex('knL', i => position.getY(i) < .04 && position.getZ(i) > .11);
  const rightBoot = findVertex('knR', i => position.getY(i) < .04 && position.getZ(i) > .11);
  const rightLens = findVertex('head', i => position.getZ(i) > .20 && position.getX(i) < -.055);
  const backpack = findVertex('torso', i => position.getZ(i) < -.19);
  root.getObjectByName('knL').rotation.x = 1.1;
  root.getObjectByName('eR').rotation.x = -.8;
  root.updateMatrixWorld(true);
  mesh.getVertexPosition(leftBoot, posed);
  assert.ok(rest.fromBufferAttribute(position, leftBoot).distanceTo(posed) > .08);
  for (const stationary of [rightBoot, rightLens]) {
    mesh.getVertexPosition(stationary, posed);
    assert.ok(rest.fromBufferAttribute(position, stationary).distanceTo(posed) < 1e-6);
  }
  root.getObjectByName('head').rotation.y = .48;
  root.updateMatrixWorld(true);
  mesh.getVertexPosition(rightLens, posed);
  assert.ok(rest.fromBufferAttribute(position, rightLens).distanceTo(posed) > .04);
  mesh.getVertexPosition(backpack, posed);
  assert.ok(rest.fromBufferAttribute(position, backpack).distanceTo(posed) < 1e-6);
});

test('entregas usam sacadas sólidas, lajes e trajetórias distintas', async () => {
  const { deliveryRoutes,trajectory,payout } = await vite.ssrLoadModule('/src/game/deliveries.js');
  const { layout } = cityChapter;
  const routes = deliveryRoutes(layout.cityPlan);
  assert.equal(routes.length,2);
  for (const route of routes) {
    assert.equal(route.stops.length,3);
    for (const {type,at:[x,y,z]} of route.stops) {
      if(type==='roof' || type==='balcony') assert.ok(supportsCityPoint(layout,[x,y-1,z]));
    }
  }
  const start=new Vector3(), end=new Vector3(0,1.22,6);
  const letter=trajectory(start,0,end,false), pizza=trajectory(start,0,end,true);
  assert.ok(pizza.duration>letter.duration);
  assert.ok(pizza.sample(new Vector3(),.5).y>letter.sample(new Vector3(),.5).y);
  for(const arc of [letter,pizza]) assert.ok(arc.sample(new Vector3(),1).distanceTo(end)<.01);
  assert.ok(trajectory(start,Math.PI,end,true).sample(new Vector3(),1).distanceTo(end)>1);
  assert.equal(payout(0,3,70).coins,0);
  assert.ok(payout(3,3,45).coins>payout(3,5,45).coins);
  assert.ok(payout(2,3,0).coins>0);
});

test('os dois plantões rejeitam impactos na parede, pagam uma vez e encerram no prazo', async () => {
  const { createDeliveries,deliveryRoutes }=await vite.ssrLoadModule('/src/game/deliveries.js');
  const plan=cityChapter.layout.cityPlan;
  const player={m:{},pos:new Vector3(),yaw:0,st:'free'};
  const payments=[],results=[],cues=[];
  let blocked=true;
  const previous=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({
    fillRect(){},strokeRect(){},fillText(){},measureText(){return {width:30};}
  })})};
  try {
    const jobs=createDeliveries({scene:new Scene(),plan,player,controls:{clear(){}},
      physics:{unobstructed:()=>!blocked},audio:{play(){},cue:name=>cues.push(name)},fx:{burst(){}},
      hud:{dialog:lines=>results.push(lines[0]),message(){}},wallet:{pay:n=>payments.push(n)}});
    function shoot([x,y,z]) {
      player.pos.set(x,y-1.22,z-2);
      jobs.launch();
      for(let i=0;i<60;i++) jobs.step(1/60);
    }
    for(const route of deliveryRoutes(plan)) {
      player.pos.fromArray(route.start);
      assert.ok(jobs.start());
      blocked=true;
      shoot(route.stops[0].at);
      blocked=false;
      for(const {at} of route.stops) shoot(at);
      assert.match(results.at(-1).text,/3 de 3 entregas • 4 lançamentos • 75%/);
      assert.ok(payments.at(-1)>0);
      player.pos.fromArray(route.start);
      assert.ok(jobs.start());
      jobs.step(route.seconds+1);
      jobs.step(1);
      assert.equal(payments.at(-1),0);
    }
    assert.equal(payments.length,4);
    assert.deepEqual(cues,['win','loss','win','loss']);
  } finally {
    if(previous===undefined) delete globalThis.document;
    else globalThis.document=previous;
  }
});

test('a malha enviada do ChicoNerd conserva a pose de referência e articula os membros separadamente', async () => {
  const { readFile } = await import('node:fs/promises');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { bindChicoNerd } = await vite.ssrLoadModule('/src/game/chiconerd-rig.js');
  const bytes = await readFile(new URL('../src/assets/chiconerd-original.glb', import.meta.url));
  const glb = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const { scene } = await new GLTFLoader().parseAsync(glb, '');
  const source = scene.getObjectByProperty('isMesh', true);
  const geometry = source.geometry;
  const root = bindChicoNerd(source);
  const mesh = root.getObjectByProperty('isSkinnedMesh', true);
  const position = geometry.getAttribute('position');
  const weights = geometry.getAttribute('skinWeight');
  const rest = new Vector3();
  const posed = new Vector3();
  assert.equal(mesh.geometry, geometry);
  assert.equal(mesh.material, source.material);
  assert.equal(mesh.skeleton.bones.length, 13);
  for (let vertex = 0; vertex < position.count; vertex++) {
    const total = weights.getX(vertex) + weights.getY(vertex) + weights.getZ(vertex) + weights.getW(vertex);
    assert.ok(Math.abs(total - 1) < 1e-6);
    mesh.getVertexPosition(vertex, posed);
    assert.ok(rest.fromBufferAttribute(position, vertex).distanceTo(posed) < 1e-6);
  }

  const cornerOf = (triangle) => geometry.index.getX(triangle * 3);
  const leftBoot = cornerOf(727);
  const rightBoot = cornerOf(643);
  const rightLens = cornerOf(946);
  const backpack = cornerOf(805);
  root.getObjectByName('knL').rotation.x = 1.1;
  root.getObjectByName('eR').rotation.x = -.8;
  root.updateMatrixWorld(true);
  mesh.getVertexPosition(leftBoot, posed);
  assert.ok(rest.fromBufferAttribute(position, leftBoot).distanceTo(posed) > .08);
  for (const stationary of [rightBoot, rightLens]) {
    mesh.getVertexPosition(stationary, posed);
    assert.ok(rest.fromBufferAttribute(position, stationary).distanceTo(posed) < 1e-6);
  }
  root.getObjectByName('head').rotation.y = .48;
  root.updateMatrixWorld(true);
  mesh.getVertexPosition(rightLens, posed);
  assert.ok(rest.fromBufferAttribute(position, rightLens).distanceTo(posed) > .04);
  mesh.getVertexPosition(backpack, posed);
  assert.ok(rest.fromBufferAttribute(position, backpack).distanceTo(posed) < 1e-6);
});

test('fuga • salto com impulso cruza a rua e pousa dentro da laje',async()=>{
  const {createPlannedCity}=await vite.ssrLoadModule('/src/game/planned-city.ts');
  const {escapeCourse}=await vite.ssrLoadModule('/src/game/escape-course.js');
  const {stops}=escapeCourse(createPlannedCity());
  const [from,to]=stops.slice(3);
  const {player,direction,controller,step}=movementFixture((body,dt,gravityScale)=>{
    if(!body.grounded)body.vel.y-=movement.gravity*gravityScale*dt;
    body.pos.addScaledVector(body.vel,dt);
  });
  player.freestyle=player.fleeing=true;
  player.pos.fromArray(from.at);
  direction[1]=1;
  step(33);
  assert.ok(player.pos.z>from.z-from.d/2);
  controller.press('jump');
  step(19);
  controller.press('dash');
  step(12);
  direction[1]=0;
  for(let frame=0;frame<90 && player.pos.y>to.h;frame++)step();
  assert.ok(player.pos.y<=to.h && Math.abs(player.pos.z-to.z)<to.d/2-player.r);
});

test('mouse • câmera livre, gancho, carga e saída da captura',async()=>{
  const {attachMouseInput}=await import('../src/game/mouse-input.js');
  for(const frames of [3,24]){
    const {player,controller,step}=movementFixture();
    const win=new EventTarget(),doc=new EventTarget(),canvas=new EventTarget();
    canvas.ownerDocument=doc;
    doc.defaultView=win;
    const emit=(target,type,props={})=>target.dispatchEvent(Object.assign(new Event(type),props));
    canvas.requestPointerLock=()=>{doc.pointerLockElement=canvas;emit(doc,'pointerlockchange')};
    doc.exitPointerLock=()=>{doc.pointerLockElement=null;emit(doc,'pointerlockchange')};
    let enabled=true,paused=false,turn=0;
    const mouse=attachMouseInput(canvas,{...controller,setMouseOrbit(){},look:x=>turn+=x},
      ()=>enabled,()=>paused=true,()=>false);
    emit(win,'click');
    assert.equal(doc.pointerLockElement,canvas);
    emit(canvas,'mousemove',{movementX:18,movementY:0});
    assert.equal(turn,18);
    emit(canvas,'mousedown',{button:2});
    step(frames);
    emit(win,'mouseup',{button:2});
    step();
    assert.equal(player.atk.id,frames===3?'launcher':'carga');
    assert.equal(doc.pointerLockElement,canvas);
    enabled=false;
    mouse.update(100);
    assert.equal(doc.pointerLockElement,null);
    assert.equal(paused,false);
    enabled=true;
    emit(win,'click');
    doc.exitPointerLock();
    assert.equal(paused,true);
  }
});
