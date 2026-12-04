import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let vite,
  createStyle,
  createControls,
  actions,
  readRecords,
  saveRecords,
  formatTime,
  readCheckpoint,
  saveCheckpoint;
let district, checkpoints, archetypes, attacks, chapters, nextChapter, bossPatterns;
let createSettings, dash, movement;
let offense;
let arenaRoster, parkourItems;
before(async () => {
  vite = await createServer({
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  ({ createStyle } = await vite.ssrLoadModule('/src/game/style.ts'));
  ({ createControls, actions } = await vite.ssrLoadModule('/src/game/controls.ts'));
  ({ readRecords, saveRecords, formatTime, readCheckpoint, saveCheckpoint } =
    await vite.ssrLoadModule('/src/game/progress.ts'));
  ({ district, checkpoints } = await vite.ssrLoadModule('/src/game/district.ts'));
  ({ archetypes, bossPatterns } = await vite.ssrLoadModule('/src/game/enemy-archetypes.ts'));
  ({ chapters, nextChapter } = await vite.ssrLoadModule('/src/game/campaign.ts'));
  ({ createSettings } = await vite.ssrLoadModule('/src/game/settings.ts'));
  ({ movement } = await vite.ssrLoadModule('/src/game/movement.ts'));
  dash = await vite.ssrLoadModule('/src/game/dash.ts');
  offense = await vite.ssrLoadModule('/src/game/offense.ts');
  ({ arenaRoster } = await vite.ssrLoadModule('/src/game/arena-spawns.ts'));
  ({ parkourItems } = await vite.ssrLoadModule('/src/game/parkour-items.ts'));
  attacks = await vite.ssrLoadModule('/src/game/attacks.ts');
});
after(() => vite?.close());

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

test('o padrão visual antigo é atualizado, com opção de manter preferências retrô personalizadas', () => {
  localStorage.removeItem('chico.settings.v2');
  localStorage.setItem('chico.settings.v1', JSON.stringify({ crt: 0.28, pixels: true, palette: false, hints: false }));
  const settings = createSettings();
  assert.equal(settings.values.crt, 1);
  assert.equal(settings.values.palette, true);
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
  assert.equal(Object.keys(archetypes).length, 13);
  assert.ok(archetypes.pursuer.speed > archetypes.guard.speed);
  assert.ok(archetypes.gunner.range > archetypes.pursuer.range);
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

test('golpes têm identificadores únicos e janelas coerentes', () => {
  const moves = [
    ...attacks.groundAttacks,
    ...attacks.airAttacks,
    attacks.launchAttack,
    attacks.slamAttack,
    attacks.rushAttack,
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
