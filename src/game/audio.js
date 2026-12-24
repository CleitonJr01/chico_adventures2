import { createSoundEffects } from './sound-effects';
import { clamp } from '../engine/math';
import { createSoundtrack } from './soundtrack';

export function createAudio() {
  let ctx = null,
    master = null,
    effects,
    vol = 0.7,
    mgain = null,
    mus = 0.6;
  let soundtrack, scoreBus, backing, musicDuck, radioSource, radioBus, activePad,
    radioActive = false, radioPaused = false,
    currentMusic = ['menu'],
    musicFocused = true, vibration = true;
  let chicoNerd = false, changeStation;
  const lastT = {};
  try {
    const v = parseFloat(localStorage.getItem('arena_vol'));
    if (v >= 0 && v <= 1) vol = v;
  } catch (_) {}
  try {
    const m = parseFloat(localStorage.getItem('arena_mus'));
    if (m >= 0 && m <= 1) mus = m;
  } catch (_) {}
  const gm = (v) => v * v * 1.1,
    g2 = (v) => v * v * 0.9; // curva perceptual: o meio do controle não fica "alto demais"
  const GAP = {
    hit: 28,
    step: 80,
    wallRun: 55,
    wallJump: 75,
    rail: 55,
    land: 120,
    shock: 200,
    hurt: 150,
    warn: 60,
    lunge: 60,
    nav: 30,
    jump: 40,
    dodge: 60,
  };
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        ctx = new AC();
      } catch (_) {
        return false;
      }
      master = ctx.createGain();
      master.gain.value = g2(vol);
      const cp = ctx.createDynamicsCompressor();
      cp.threshold.value = -16;
      cp.knee.value = 12;
      cp.ratio.value = 5;
      master.connect(cp);
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -4;
      limiter.knee.value = 3;
      limiter.ratio.value = 16;
      limiter.attack.value = .002;
      limiter.release.value = .14;
      limiter.connect(ctx.destination);
      cp.connect(limiter);
      mgain = ctx.createGain();
      mgain.gain.value = gm(mus);
      mgain.connect(limiter);
      scoreBus = ctx.createGain();
      musicDuck = ctx.createGain();
      musicDuck.connect(mgain);
      scoreBus.connect(musicDuck);
      radioBus = ctx.createGain();
      radioBus.gain.value = 0;
      radioBus.connect(musicDuck);
      backing = ctx.createGain();
      backing.connect(scoreBus);
      soundtrack = createSoundtrack(ctx, backing, scoreBus);
      soundtrack.mode(...currentMusic);
      soundtrack.focus(musicFocused);
      syncMusic();
      if (chicoNerd) changeStation(true);
      else soundtrack.start();
      effects = createSoundEffects(ctx, master);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }
  // A paused radio is silence, not a request to start the soundtrack.
  function syncMusic() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const scoreOn = !chicoNerd && musicFocused && !radioActive && !radioPaused;
    for (const [bus, enabled, fade] of [[scoreBus, scoreOn, .18], [radioBus, radioActive, .012]]) {
      const gain = bus.gain;
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(enabled ? current : 0, now);
      if (enabled) gain.linearRampToValueAtTime(1, now + fade);
    }
  }
  // Keep the radio switch and the player's volume independent of short dips.
  function duck(level, hold, bus = musicDuck) {
    const gain = bus.gain;
    const now = ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(level, now, .012);
    gain.setTargetAtTime(1, now + hold, .18);
  }
  function play(n, a, o) {
    if (!ctx || vol <= 0) return;
    const now = performance.now(),
      gap = GAP[n] || 0;
    if (gap && now - (lastT[n] ?? -Infinity) < gap) return;
    lastT[n] = now;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (n === 'parry' || n === 'finish' || n === 'warn' || n === 'crash' || (n === 'hit' && a?.big)) {
      duck(.68, .14);
    }
    effects.play(n, a, o, vol);
  }
  function setVol(v) {
    vol = clamp(Math.round(v * 10) / 10, 0, 1);
    if (master) master.gain.setTargetAtTime(g2(vol), ctx.currentTime, 0.015);
    try {
      localStorage.setItem('arena_vol', String(vol));
    } catch (_) {}
  }
  function setMus(v) {
    mus = clamp(Math.round(v * 10) / 10, 0, 1);
    if (mgain) mgain.gain.setTargetAtTime(gm(mus), ctx.currentTime, 0.02);
    try {
      localStorage.setItem('arena_mus', String(mus));
    } catch (_) {}
  }
  window.addEventListener('pointerdown', ensure, { once: true });
  window.addEventListener('keydown', ensure, { once: true });
  return {
    ensure,
    play,
    setVol,
    setMus,
    engine(speed,kind,braking) {
      effects?.engine(speed,kind,braking);
    },
    wind(speed) {
      effects?.wind(speed);
    },
    setGamepad(pad, enabled) {
      vibration = enabled;
      activePad = pad?.index;
    },
    haptic(kind) {
      if (!vibration || activePad === undefined) return;
      const actuator = navigator.getGamepads?.()[activePad]?.vibrationActuator;
      if (!actuator?.playEffect) return;
      const strength = kind === 'land' ? .30 : kind === 'wall' ? .19 : .13;
      actuator.playEffect('dual-rumble', {duration:kind === 'land' ? 92 : 56,
        weakMagnitude:strength, strongMagnitude:strength*.45, startDelay:0}).catch(() => {});
    },
    suspend() {
      if (ctx?.state === 'running') ctx.suspend().catch(() => {});
    },
    mode(next, map) {
      currentMusic = [next, map];
      musicFocused = true;
      syncMusic();
      soundtrack?.mode(next, map);
    },
    focusMusic(focused) {
      musicFocused = focused;
      syncMusic();
      soundtrack?.focus(focused);
    },
    registerStation(select) {
      changeStation = select;
    },
    setChicoNerd(enabled) {
      if (chicoNerd === enabled) return;
      chicoNerd = enabled;
      if (!ctx) return;
      if (enabled) soundtrack.stop();
      changeStation(enabled);
      if (!enabled) soundtrack.start();
      syncMusic();
    },
    connectRadio(player) {
      if (!ensure()) return false;
      if (!radioSource) {
        radioSource = ctx.createMediaElementSource(player);
        radioSource.connect(radioBus);
      }
      return true;
    },
    radioPlaying(value, paused = false) {
      if (radioActive === value && radioPaused === paused) return;
      radioActive = value;
      radioPaused = paused;
      syncMusic();
    },
    intensity(value, grade = 0, moving = 0) {
      soundtrack?.react(value, grade, moving);
    },
    cue(name) {
      if (chicoNerd || radioActive || radioPaused || !musicFocused) return;
      if (backing) duck(.45, .85, backing);
      soundtrack?.cue(name);
    },
    get vol() {
      return vol;
    },
    get mus() {
      return mus;
    },
  };
}
