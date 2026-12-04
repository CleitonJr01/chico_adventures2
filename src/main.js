import './ui/style.css';
import { RetroRenderer } from './engine/retro-renderer';
import { retroDefaults } from './engine/retro-config';
import { chapterById } from './game/campaign';
import { readCheckpoint } from './game/progress';
import { createAudio } from './game/audio';
import { createControls } from './game/controls';
import { createSettings } from './game/settings';
import { createHud } from './ui/hud';
import { createMenu } from './ui/menu';

const controls = createControls();
const audio = createAudio();
const settings = createSettings();
const hud = createHud(settings.values);
const menu = createMenu({ controls, audio, settings, applySettings, dispatch });
let arena,
  renderer,
  playing = false,
  hadPointerLock = false,
  currentMode,
  inputUpListener,
  createArena,
  loadingStage = false;
let lastCRT = settings.values.crt || retroDefaults.crt;

function lockMouse() {
  try {
    renderer.canvas.requestPointerLock()?.catch(() => {});
  } catch {
    /* As setas permitem usar a câmera sem captura do mouse. */
  }
}

function applySettings() {
  if (!renderer) return;
  Object.assign(renderer.options, settings.values);
  const scan = document.getElementById('scan');
  scan.hidden = settings.values.crt <= 0;
  scan.style.opacity = String(settings.values.crt * 0.56);
  arena?.resize();
}

async function play(mode, mouse = true, requestedChapter) {
  if (!arena || playing || loadingStage) return;
  controls.clear();
  const chapter = chapterById(
    mode === 'arena'
      ? 'sinal'
      : mode === 'continue-route'
        ? readCheckpoint()?.chapter
        : (requestedChapter ?? arena.chapter),
  );
  audio.ensure();
  if (mouse) lockMouse();
  if (chapter.id !== arena.chapter) {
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
      if (document.pointerLockElement === renderer.canvas) document.exitPointerLock();
      menu.show(false, arena.records, arena.hasCheckpoint);
      menu.error('Falha ao carregar ' + chapter.name + '. Tente novamente.');
      return;
    } finally {
      loadingStage = false;
    }
    hud.finishLoading();
  }
  currentMode = mode === 'continue-route' ? 'route' : mode || currentMode;
  playing = true;
  menu.hide();
  hud.playing(true);
  arena.play(mode);
  audio.play('start');
}

function leavePlay() {
  playing = false;
  controls.clear();
  inputUpListener?.();
  hud.playing(false);
  if (document.pointerLockElement === renderer.canvas) document.exitPointerLock();
}

function pause() {
  if (!playing) return;
  leavePlay();
  arena.pause();
  menu.show(true, arena.records, arena.hasCheckpoint);
  audio.play('back');
}

let fromPad = false;
function dispatch(action, chapter) {
  if (action === 'route' || action === 'arena' || action === 'continue-route')
    play(action, !fromPad, chapter);
  else if (action === 'next') play('route', !fromPad, chapter);
  else if (action === 'resume') play(undefined, !fromPad);
  else if (action === 'restart') play(currentMode, !fromPad, arena.chapter);
  else if (action === 'menu') {
    audio.mode('menu');
    menu.show(false, arena.records, arena.hasCheckpoint);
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
  let mouseHeavy = false;
  inputUpListener = () => {
    keys.clear();
    mouseHeavy = false;
  };
  addEventListener('keydown', (event) => {
    if (!playing || event.defaultPrevented || event.repeat) return;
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
    }
  });
  addEventListener('keyup', (event) => {
    const action = controls.release(event.code);
    keys.delete(action);
    if (playing && action && (action !== 'heavy' || !mouseHeavy)) arena.release(action);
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

  renderer.canvas.addEventListener('mousedown', (event) => {
    if (!playing || (event.button !== 0 && event.button !== 2)) return;
    event.preventDefault();
    if (event.button === 2) {
      mouseHeavy = true;
      if (!keys.has('heavy')) arena.press('heavy');
    } else {
      if (!hadPointerLock) lockMouse();
      arena.press('atk');
    }
  });
  addEventListener('mouseup', (event) => {
    if (!mouseHeavy || event.button !== 2) return;
    mouseHeavy = false;
    if (playing && !keys.has('heavy')) arena.release('heavy');
  }, true);
  addEventListener('contextmenu', (event) => {
    if (playing) event.preventDefault();
  }, true);
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === renderer.canvas;
    if (hadPointerLock && !locked && playing) pause();
    hadPointerLock = locked;
  });
  addEventListener('mousemove', (event) => {
    if (playing && hadPointerLock) arena.look(event.movementX, event.movementY);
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
  };
  const active = new Set();
  let lastPadTime = 0;
  const filter = (value) =>
    Math.abs(value) > 0.19 ? Math.sign(value) * ((Math.abs(value) - 0.19) / 0.81) : 0;
  function samplePad(now) {
    const dt = Math.min(34, now - lastPadTime);
    lastPadTime = now;
    const pad = Array.from(navigator.getGamepads?.() ?? []).find((device) => device?.mapping === 'standard');
    if (!pad) {
      for (const [index, action] of Object.entries(buttons)) {
        if (playing && active.has(Number(index)) && !keys.has(action) && (action !== 'heavy' || !mouseHeavy))
          arena.release(action);
      }
      active.clear();
      controls.gamepad(0, 0);
    } else {
      const next = new Set(pad.buttons.flatMap((button, index) => (button.pressed ? [index] : [])));
      const pushed = (index) => next.has(index) && !active.has(index);
      if (playing) {
        if (pushed(9)) pause();
        else {
          controls.gamepad(filter(pad.axes[0] ?? 0), -filter(pad.axes[1] ?? 0));
          arena.look(filter(pad.axes[2] ?? 0) * dt * 1.15, filter(pad.axes[3] ?? 0) * dt * 0.85);
          for (const [index, action] of Object.entries(buttons)) {
            const i = Number(index);
            if (pushed(i)) arena.press(action);
            else if (active.has(i) && !next.has(i) && !keys.has(action) && (action !== 'heavy' || !mouseHeavy))
              arena.release(action);
          }
        }
      } else {
        fromPad = true;
        if (pushed(12)) menu.pad('up');
        if (pushed(13)) menu.pad('down');
        if (pushed(14)) menu.pad('previous-chapter');
        if (pushed(15)) menu.pad('next-chapter');
        if (pushed(0)) menu.pad('confirm');
        if (pushed(1)) menu.pad('back');
        fromPad = false;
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
    settings: settings.values,
    onResult(result) {
      leavePlay();
      menu.result(result);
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
  renderer.canvas.setAttribute('aria-label', 'Distrito do Sinal em 3D');
  document.body.prepend(renderer.canvas);
  applySettings();

  try {
    hud.progress(35, 'Carregando o Chico e a física');
    ({ createArena } = await import('./game/arena'));
    arena = await buildStage(chapterById('sinal'));
    audio.mode('menu');
    attachInput();
    hud.finishLoading();
    menu.show(false, arena.records, arena.hasCheckpoint);
  } catch (error) {
    console.error(error);
    hud.error('Falha ao carregar o distrito. Recarregue a página para tentar novamente.');
  }
}

boot();
