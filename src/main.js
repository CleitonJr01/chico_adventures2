import './ui/style.css';
import './ui/settings.css';
import './ui/arena-deck.css';
import './ui/origens.css';
import './ui/urban-menu.css';
import { RetroRenderer } from './engine/retro-renderer';
import { retroDefaults } from './engine/retro-config';
import { chapterById, chapters, cityChapter } from './game/campaign';
import { readArenaCheckpoint, readCheckpoint, readCityCheckpoint, readPrologueCompleted, savePrologueCompleted } from './game/progress';
import { createAudio } from './game/audio';
import { createControls } from './game/controls';
import { fieldSupplyInfo } from './game/field-supply-layout';
import { createSettings } from './game/settings';
import { createHud } from './ui/hud';
import { createMenu } from './ui/menu';
import { createArenaPanel } from './ui/arena-panel';
import { createPhone } from './ui/phone';

const controls = createControls();
const audio = createAudio();
const settings = createSettings();
const hud = createHud(settings.values);
const arenaPanel = createArenaPanel();
const menu = createMenu({
  controls, audio, settings, applySettings, dispatch,
  onPanel(panel) {
    arena?.present(panel === 'exit-game' ? 'off' : 'tour');
    if (panel === 'exit-game') audio.suspend();
  },
});
const phone = createPhone({
  menu, audio, dispatch, motion: () => settings.values.motion,
  save: () => {
    if (!arena.save()) return null;
    audio.play('checkpoint');
    return currentMode === 'arena' ? 'Arena salva no início da onda atual.'
      : currentMode === 'city' ? 'Exploração salva no último ponto seguro.' : 'Rota salva no último ponto seguro.';
  },
});
const cityClock = { seconds: 0 };
let arena,
  renderer,
  playing = false,
  currentMode,
  inputUpListener,
  createArena,
  loadingStage = false,
  lastArenaMap = 'sinal';
let lastCRT = settings.values.crt || retroDefaults.crt;
let prologueCompleted = readPrologueCompleted();
let prologueDestination = 'city';

function stageFade() {
  if (settings.values.motion <= 0.1) return;
  const fade = document.getElementById('game-fade');
  fade.dataset.fading = '';
  setTimeout(() => { delete fade.dataset.fading; }, 460);
}

function applySettings() {
  if (!renderer) return;
  Object.assign(renderer.options, settings.values);
  const scan = document.getElementById('scan');
  scan.hidden = settings.values.crt <= 0;
  scan.style.opacity = String(settings.values.crt * 0.56);
  arena?.resize();
}

async function play(mode, requestedChapter, seed, savedArena) {
  if (!arena || playing || loadingStage) return;
  controls.clear();
  const cityMode = mode ? ['city','continue-city','prologue'].includes(mode) : arena.isCity;
  const chapter = cityMode ? cityChapter :
    chapterById(mode === 'continue-route' ? readCheckpoint()?.chapter : requestedChapter ?? arena.chapter);
  audio.ensure();
  phone.hide();
  if (chapter.id !== arena.chapter || cityMode !== arena.isCity) {
    loadingStage = true;
    menu.hide();
    hud.progress(35, 'Entrando em ' + chapter.name);
    try {
      const fresh = await buildStage(chapter);
      arena.dispose();
      arena = fresh;
    } catch (error) {
      console.error(error);
      hud.finishLoading();
      showMainMenu();
      menu.error('Falha ao carregar ' + chapter.name + '. Tente novamente.');
      return;
    } finally {
      loadingStage = false;
    }
    hud.finishLoading();
  }
  currentMode = mode === 'continue-route' ? 'route' : mode === 'continue-city' ? 'city' : mode || currentMode;
  if (mode === 'arena') lastArenaMap = chapter.id;
  playing = true;
  menu.hide();
  hud.playing(true);
  arena.play(mode, seed, savedArena);
  if (mode) stageFade();
  audio.play('start');
}

function leavePlay() {
  playing = false;
  controls.clear();
  inputUpListener?.();
  hud.playing(false);
}

function pause() {
  if (!playing || arena.cinematic) return;
  leavePlay();
  arena.pause();
  showPhone();
  audio.play('back');
}

function showPhone() {
  phone.show({ arena: currentMode === 'arena', cards: arena.activeCards, period: arena.period });
}

function showMainMenu() {
  arena.present('tour');
  menu.show(arena.records, arena.hasCheckpoint, Boolean(readArenaCheckpoint()), Boolean(readCityCheckpoint()));
}

async function returnToMainMenu() {
  if (loadingStage) return;
  if (!arena.isCity) {
    loadingStage = true;
    menu.hide();
    hud.progress(35, 'Voltando a Itabuna City');
    try {
      const fresh = await buildStage(cityChapter);
      arena.dispose();
      arena = fresh;
    } catch (error) {
      console.error(error);
      showMainMenu();
      menu.error('Falha ao carregar Itabuna City.');
      return;
    } finally {
      loadingStage = false;
      hud.finishLoading();
    }
  }
  showMainMenu();
}

function openArenaMap(fromPause) {
  if (loadingStage || arenaPanel.active) return;
  menu.hide();
  phone.hide();
  arenaPanel.map(
    chapters,
    (id) => play('arena', id),
    () => fromPause ? showPhone() : showMainMenu(),
    fromPause ? arena.chapter : lastArenaMap,
  );
}

function dispatch(action, chapter, seed) {
  if (action === 'arena' || action === 'arena-map') openArenaMap(action === 'arena-map');
  else if (action === 'prologue' || (!prologueCompleted && (action === 'city' || (action === 'route' && chapter === 'sinal')))) {
    prologueDestination = action === 'route' ? 'route' : 'city';
    play('prologue');
  } else if (action === 'city' || action === 'continue-city') play(action);
  else if (action === 'continue-arena') {
    const saved = readArenaCheckpoint();
    if (saved) play('arena', saved.chapter, saved.seed, saved);
  }
  else if (action === 'route' || action === 'continue-route' || action === 'retry-arena')
    play(action === 'retry-arena' ? 'arena' : action, chapter, seed);
  else if (action === 'next') play('route', chapter);
  else if (action === 'resume') play();
  else if (action === 'restart') play(currentMode, arena.chapter);
  else if (action === 'menu') {
    phone.hide();
    phone.stopRadio();
    audio.mode('menu');
    returnToMainMenu();
  }
}

function toggleEffect(code) {
  const values = settings.values;
  if (code === 'F2') {
    if (values.crt > 0) {
      lastCRT = values.crt;
      values.crt = 0;
    } else values.crt = lastCRT;
    hud.message(values.crt ? 'CRT LIGADO' : 'CRT DESLIGADO');
  } else if (code === 'F3') {
    values.pixels = !values.pixels;
    hud.message(values.pixels ? 'RESOLUÇÃO RETRÔ' : 'RESOLUÇÃO NATIVA');
  } else {
    values.palette = !values.palette;
    hud.message(values.palette ? 'PALETA REDUZIDA' : 'PALETA COMPLETA');
  }
  settings.save();
  applySettings();
}

function attachInput() {
  const keys = new Set();
  const canvas = renderer.canvas;
  let mouseOrbit = false;
  let orbitCaptured = false;
  document.getElementById('escape-input').addEventListener('click', () => arena.advanceEscape());

  function stopMouseOrbit() {
    if (mouseOrbit) arena.setMouseOrbit(false);
    mouseOrbit = orbitCaptured = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }

  function syncPointerLock() {
    if (document.pointerLockElement === canvas) {
      if (mouseOrbit) orbitCaptured = true;
      else document.exitPointerLock();
    } else if (orbitCaptured) stopMouseOrbit();
  }

  inputUpListener = () => {
    keys.clear();
    stopMouseOrbit();
  };
  addEventListener('keydown', (event) => {
    if (!playing || event.defaultPrevented || event.repeat) return;
    if (hud.dialogActive) {
      if (event.code === 'Tab' || (['Enter','Space'].includes(event.code) && event.target.matches?.('#npc-dialog button'))) return;
      if (event.code === 'Escape') hud.dismissDialog();
      else if (event.code === controls.code('interact')) { if (!hud.buy()) hud.advanceDialog(); }
      else if (event.code === 'Enter') hud.advanceDialog();
      event.preventDefault();
      return;
    }
    if (event.code === 'Escape') {
      event.preventDefault();
      pause();
      return;
    }
    if (['F2', 'F3', 'F4'].includes(event.code)) {
      event.preventDefault();
      toggleEffect(event.code);
      return;
    }
    const action = controls.press(event.code);
    if (action) {
      keys.add(action);
      event.preventDefault();
      arena.press(action);
      if (hud.dialogActive) inputUpListener();
    }
  });
  addEventListener('keyup', (event) => {
    const action = controls.release(event.code);
    keys.delete(action);
    if (playing && action) arena.release(action);
  });
  addEventListener('blur', () => {
    if (playing) pause();
    controls.clear();
    keys.clear();
  });
  addEventListener('resize', () => arena?.resize());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  canvas.addEventListener('mousedown', (event) => {
    if (!playing || hud.dialogActive || arena.cinematic || (event.button !== 0 && event.button !== 2)) return;
    event.preventDefault();
    if (event.button === 0) {
      arena.press('atk');
      return;
    }
    if (mouseOrbit) return;
    mouseOrbit = true;
    arena.setMouseOrbit(true);
    try {
      canvas.requestPointerLock()?.then(syncPointerLock, () => {});
    } catch {
      // Uncaptured mouse movement still works while dragging in the viewport.
    }
  });
  addEventListener('mouseup', (event) => {
    if (event.button === 2 && mouseOrbit) stopMouseOrbit();
  }, true);
  addEventListener('contextmenu', (event) => {
    if (playing) event.preventDefault();
  }, true);
  document.addEventListener('pointerlockchange', syncPointerLock);
  addEventListener('mousemove', (event) => {
    if (!mouseOrbit) return;
    if (!(event.buttons & 2) || (orbitCaptured && document.pointerLockElement !== canvas) || !playing || hud.dialogActive || arena.cinematic)
      stopMouseOrbit();
    else arena.look(event.movementX, event.movementY);
  });

  const buttons = {
    0: 'jump',
    1: 'dodge',
    2: 'atk',
    3: 'heavy',
    4: 'lock',
    5: 'dash',
    6: 'parry',
    11: 'interact',
    7: 'slide',
    8: 'swap',
    10: 'trick',
    12: 'cycle-item',
    13: 'item',
  };
  const active = new Set();
  let lastPadTime = 0;
  const filter = (value) =>
    Math.abs(value) > 0.19 ? Math.sign(value) * ((Math.abs(value) - 0.19) / 0.81) : 0;
  function samplePad(now) {
    const dt = Math.min(34, now - lastPadTime);
    lastPadTime = now;
    const pad = Array.from(navigator.getGamepads?.() ?? []).find((device) => device?.mapping === 'standard');
    audio.setGamepad(pad, settings.values.vibration);
    if (!pad) {
      for (const [index, action] of Object.entries(buttons)) {
        if (playing && active.has(Number(index)) && !keys.has(action))
          arena.release(action);
      }
      active.clear();
      controls.gamepad(0, 0);
    } else {
      const next = new Set(pad.buttons.flatMap((button, index) => (button.pressed ? [index] : [])));
      const pushed = (index) => next.has(index) && !active.has(index);
      if (playing) {
        if (hud.dialogActive) {
          if (pushed(1) || pushed(9)) hud.dismissDialog();
          else if (pushed(2)) hud.buy();
          else if (pushed(0) || pushed(11)) hud.advanceDialog();
        } else if (pushed(9)) pause();
        else {
          controls.gamepad(filter(pad.axes[0] ?? 0), -filter(pad.axes[1] ?? 0));
          arena.look(filter(pad.axes[2] ?? 0) * dt * 1.15, filter(pad.axes[3] ?? 0) * dt * 0.85);
          for (const [index, action] of Object.entries(buttons)) {
            const i = Number(index);
            if (pushed(i)) {
              arena.press(action);
              if (hud.dialogActive) {
                inputUpListener();
                break;
              }
            }
            else if (active.has(i) && !next.has(i) && !keys.has(action))
              arena.release(action);
          }
        }
      } else {
        const panel = arenaPanel.active ? arenaPanel : phone.active ? phone : menu;
        if (pushed(12)) panel.pad('up');
        if (pushed(13)) panel.pad('down');
        if (pushed(14)) panel.pad(panel === menu ? 'previous-chapter' : 'left');
        if (pushed(15)) panel.pad(panel === menu ? 'next-chapter' : 'right');
        if (pushed(0)) panel.pad('confirm');
        if (pushed(1)) panel.pad('back');
        if (pushed(9) && panel === phone) dispatch('resume');
      }
      active.clear();
      for (const i of next) active.add(i);
    }
    requestAnimationFrame(samplePad);
  }
  requestAnimationFrame(samplePad);
}

function buildStage(chapter) {
  return createArena({
    chapter,
    controls,
    audio,
    hud,
    renderer,
    cityClock,
    settings: settings.values,
    onPrologueScene() {
      controls.clear();
      inputUpListener?.();
    },
    async onPrologueComplete(lines) {
      prologueCompleted = true;
      savePrologueCompleted();
      controls.clear();
      inputUpListener?.();
      leavePlay();
      arena.pause();
      await play(prologueDestination, 'sinal');
      if (playing) {
        if (currentMode === 'city' && !readCityCheckpoint()) arena.save();
        arena.prologueCall(lines);
      }
    },
    onResult(result) {
      leavePlay();
      menu.result(result);
    },
    onReward(reward) {
      playing = false;
      controls.clear();
      inputUpListener?.();
      function confirm(id) {
        if (!arena.chooseReward(id)) {
          arenaPanel.reward(reward, confirm);
          return;
        }
        playing = true;
      }
      arenaPanel.reward(reward, confirm);
    },
    onItems(items, selected) {
      const name = fieldSupplyInfo[items[selected]]?.name;
      const label = name ? `${name} · ${selected + 1}/${items.length}` : null;
      const key = (action) => controls.code(action).replace(/^(Key|Digit)/, '');
      arenaPanel.item(label, key('item'), items.length > 1 ? key('cycle-item') : null);
    },
  });
}

async function boot() {
  hud.progress(15, 'Preparando o renderizador');
  try {
    renderer = new RetroRenderer();
  } catch (error) {
    console.error(error);
    hud.error('O jogo precisa de um navegador com WebGL 2 e aceleração gráfica.');
    return;
  }
  renderer.canvas.setAttribute('aria-label', 'Chico Origens em 3D');
  document.body.prepend(renderer.canvas);
  applySettings();

  try {
    hud.progress(35, 'Carregando ChicoNerd e a cidade');
    ({ createArena } = await import('./game/arena'));
    arena = await buildStage(cityChapter);
    audio.mode('menu');
    attachInput();
    hud.finishLoading();
    showMainMenu();
  } catch (error) {
    console.error(error);
    hud.error('Falha ao carregar o distrito. Recarregue a página para tentar novamente.');
  }
}

boot();
