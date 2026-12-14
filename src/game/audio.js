import { clamp } from '../engine/math';
import { createSoundtrack } from './soundtrack';

export function createAudio() {
  let ctx = null,
    master = null,
    nbuf = null,
    OUT = null,
    vol = 0.7,
    mgain = null,
    mus = 0.6;
  let soundtrack, scoreBus, radioSource, windGain, windFilter, activePad,
    currentMusic = ['menu'],
    musicFocused = true, vibration = true;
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
      cp.connect(ctx.destination);
      mgain = ctx.createGain();
      mgain.gain.value = gm(mus);
      mgain.connect(ctx.destination);
      scoreBus = ctx.createGain();
      scoreBus.connect(mgain);
      soundtrack = createSoundtrack(ctx, scoreBus, master, mgain);
      soundtrack.mode(...currentMusic);
      soundtrack.focus(musicFocused);
      soundtrack.start();
      nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = nbuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const wind = ctx.createBufferSource();
      wind.buffer = nbuf;
      wind.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 450;
      windFilter.Q.value = .64;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      wind.connect(windFilter).connect(windGain).connect(master);
      wind.start();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }
  const env = (g, t, v, d) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  };
  function tone(f, f2, d, type, v, at) {
    const t = ctx.currentTime + (at || 0),
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
    env(g, t, v, d);
    o.connect(g);
    g.connect(OUT || master);
    o.start(t);
    o.stop(t + d + 0.03);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  function noise(type, f, f2, d, v, q, at) {
    const t = ctx.currentTime + (at || 0),
      s = ctx.createBufferSource(),
      fl = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = nbuf;
    fl.type = type;
    fl.Q.value = q || 1;
    fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + d);
    env(g, t, v, d);
    s.connect(fl);
    fl.connect(g);
    g.connect(OUT || master);
    s.start(t, Math.random() * 0.45);
    s.stop(t + d + 0.03);
    s.onended = () => {
      s.disconnect();
      fl.disconnect();
      g.disconnect();
    };
  }
  const B = {
    streetTraffic() {
      noise('bandpass', 185, 78, .58, .034, .75);
      tone(79, 51, .44, 'triangle', .021);
    },
    streetTalk() {
      noise('bandpass', 460, 680, .17, .018, 1.8);
      noise('bandpass', 586, 422, .21, .024, 2.1, .18);
      noise('bandpass', 475, 550, .13, .011, 1.8, .41);
    },
    parry() {
      tone(780, 2380, 0.16, 'triangle', 0.14);
      tone(420, 180, 0.24, 'sine', 0.22);
      noise('highpass', 3700, 1700, 0.14, 0.12, 1);
    },
    charge() {
      tone(69, 310, 0.31, 'triangle', 0.1);
      noise('bandpass', 260, 670, 0.3, 0.077, 1.8);
    },
    rail() {
      noise('bandpass', 2150, 1320, 0.12, 0.063, 2.8);
      tone(326, 302, 0.08, 'triangle', 0.02);
    },

    slide(rolling) {
      noise('bandpass', 840, 290, rolling ? 0.14 : 0.26, 0.089, 0.87);
      tone(rolling ? 122 : 91, 53, 0.13, 'triangle', rolling ? 0.12 : 0.063);
    },
    block() {
      tone(560, 275, 0.1, 'triangle', 0.13);
      noise('bandpass', 2200, 1030, 0.11, 0.1, 2.4);
    },
    breakGuard() {
      noise('bandpass', 3800, 460, 0.22, 0.15, 1.6);
      tone(385, 102, 0.23, 'sawtooth', 0.09);
      tone(640, 320, 0.12, 'triangle', 0.06, 0.03);
    },
    alarm() {
      tone(178, 231, 0.45, 'triangle', 0.118);
      tone(650, 395, 0.22, 'sine', 0.066, 0.15);
    },
    rank(level) {
      tone(424 + level * 76, 0, 0.17, 'triangle', 0.075);
      tone(635 + level * 102, 0, 0.22, 'sine', 0.06, 0.08);
    },
    checkpoint() {
      [330, 440, 554, 659].forEach((hz, i) => tone(hz, 0, 0.32, 'triangle', 0.085, i * 0.081));
    },
    finish() {
      tone(103, 36, 0.36, 'sine', 0.2);
      noise('lowpass', 2800, 240, 0.33, 0.17, 0.9);
      [330, 440, 554].forEach((hz, i) => tone(hz, 0, 0.35, 'triangle', 0.071, 0.13 + i * 0.07));
    },
    /* combate */
    swing({ attack: a, step: s }) {
      const up = s % 2 === 0;
      if (a.slam) {
        tone(700, 110, 0.34, 'sawtooth', 0.13);
        noise('highpass', 3200, 500, 0.3, 0.1, 0.7);
        return;
      }
      if (a.launch) {
        noise('bandpass', 500, 3800, 0.22, 0.2, 1.2);
        tone(220, 760, 0.2, 'square', 0.07);
        return;
      }
      if (a.spin) {
        noise('bandpass', 1200, 260, 0.34, 0.22, 0.9);
        tone(180, 70, 0.3, 'sawtooth', 0.08);
        return;
      }
      const b = 900 + s * 220;
      noise('bandpass', up ? b * 0.7 : b * 2.2, up ? b * 2.4 : b * 0.6, 0.12, 0.17, 1.1);
      tone(up ? 260 : 360, up ? 520 : 200, 0.09, 'triangle', 0.05);
    },
    hit({ big, combo }) {
      const r = 0.9 + Math.random() * 0.2,
        c = 1 + Math.min(combo, 12) * 0.03;
      noise('lowpass', big ? 3000 : 2400, big ? 200 : 260, big ? 0.18 : 0.1, big ? 0.3 : 0.22, 0.8);
      tone((big ? 150 : 230) * r, (big ? 38 : 70) * r, big ? 0.2 : 0.1, 'square', big ? 0.24 : 0.16);
      tone(1500 * r * c, 800 * r, 0.035, 'square', 0.07);
      if (big) {
        noise('bandpass', 1100, 500, 0.12, 0.16, 1.5);
        tone(90, 35, 0.25, 'sine', 0.25);
      }
    },
    kill() {
      [660, 520, 390, 260].forEach((f, i) => tone(f, f * 0.7, 0.09, 'square', 0.08, i * 0.065));
      noise('lowpass', 2000, 120, 0.4, 0.22, 0.7, 0.02);
      tone(110, 30, 0.4, 'sawtooth', 0.12, 0.04);
    },
    shock() {
      tone(140, 28, 0.5, 'sine', 0.36);
      noise('lowpass', 1400, 90, 0.45, 0.3, 0.7);
      noise('highpass', 2500, 1200, 0.06, 0.18, 0.7);
    },
    hurt() {
      tone(430, 90, 0.28, 'sawtooth', 0.2);
      tone(190, 60, 0.2, 'square', 0.1, 0.05);
      noise('bandpass', 900, 300, 0.2, 0.2, 0.9);
    },
    warn() {
      tone(1000, 0, 0.06, 'square', 0.08);
      tone(1250, 0, 0.06, 'square', 0.08, 0.08);
    },
    lunge() {
      noise('bandpass', 600, 2000, 0.18, 0.13, 1);
      tone(120, 270, 0.17, 'sawtooth', 0.07);
    },
    pdodge() {
      [880, 1320, 1760].forEach((f, i) => tone(f, 0, i < 2 ? 0.07 : 0.16, 'square', 0.08, i * 0.06));
      noise('highpass', 3000, 6000, 0.18, 0.05, 0.7, 0.1);
    },
    counter() {
      tone(330, 990, 0.2, 'square', 0.09);
      tone(660, 1980, 0.18, 'triangle', 0.06, 0.04);
    },
    respawn() {
      [440, 330, 220, 165].forEach((f, i) => tone(f, f * 0.97, 0.1, 'square', 0.09, i * 0.11));
    },
    lock() {
      tone(900, 1400, 0.05, 'square', 0.07);
      tone(1400, 0, 0.05, 'square', 0.06, 0.055);
    },
    unlock() {
      tone(1100, 600, 0.07, 'square', 0.06);
    },
    /* movimento e cenário */
    jump() {
      tone(280, 580, 0.11, 'square', 0.08);
      noise('bandpass', 900, 1600, 0.05, 0.03, 1);
    },
    djump() {
      tone(450, 950, 0.11, 'square', 0.08);
      tone(680, 1400, 0.09, 'triangle', 0.06, 0.06);
    },
    dash(h) {
      noise('highpass', 500, 4200, 0.2, 0.15, 0.7);
      tone(170, 1000, 0.17, 'sawtooth', 0.06);
      if (h) tone(1200, 2600, 0.07, 'square', 0.06, 0.05);
    },
    dodge() {
      noise('bandpass', 1250, 620, 0.106, 0.095, 1.1);
      tone(190, 105, 0.075, 'sine', 0.05);
    },
    land(p) {
      noise('lowpass', 900, 110, 0.1 + 0.12 * p, 0.1 + 0.22 * p, 0.8);
      tone(120, 42, 0.12 + 0.1 * p, 'sine', 0.13 + 0.22 * p);
    },
    step({ intensity: p, surface }) {
      const f = (surface === 'metal' ? 1050 : 500) + Math.random() * 350;
      if (surface === 'metal') tone(349, 252, 0.07, 'triangle', 0.04 + 0.035 * p);
      noise('lowpass', f, 200, 0.045, 0.03 + 0.04 * p, 0.7);
      tone(95 + Math.random() * 25, 55, 0.05, 'sine', 0.035 + 0.03 * p);
    },
    wallGrab() {
      noise('bandpass', 2600, 1100, 0.12, 0.13, 3);
      tone(190, 95, 0.09, 'square', 0.07);
    },
    wallRun() {
      noise('bandpass', 1500 + Math.random() * 700, 1200, 0.055, 0.05, 2.2);
    },
    wallJump() {
      tone(300, 900, 0.13, 'square', 0.09);
      noise('highpass', 1500, 4200, 0.1, 0.08, 0.7);
    },
    mantle() {
      noise('lowpass', 650, 150, 0.1, 0.14, 0.8);
      noise('bandpass', 900, 2300, 0.18, 0.06, 1.4, 0.02);
      tone(130, 58, 0.12, 'sine', 0.16, 0.27);
    },
    /* interface */
    nav() {
      tone(660, 0, 0.04, 'square', 0.09);
    },
    ok() {
      tone(520, 0, 0.05, 'square', 0.09);
      tone(780, 0, 0.09, 'square', 0.09, 0.05);
    },
    back() {
      tone(520, 330, 0.09, 'square', 0.09);
    },
    vol() {
      tone(280 + vol * 700, 0, 0.07, 'square', 0.12);
    },
    start() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.1, 'square', 0.09, i * 0.07));
    },
    ready() {
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.1, 'square', 0.09, i * 0.06));
    },
  };
  function play(n, a, o) {
    if (!ctx || vol <= 0 || !B[n]) return;
    const now = performance.now(),
      gap = GAP[n] || 0;
    if (gap && now - (lastT[n] || 0) < gap) return;
    lastT[n] = now;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    let bus = null; // som posicional: volume por distância + pan esquerda/direita
    if (o) {
      bus = ctx.createGain();
      bus.gain.value = o.v === undefined ? 1 : o.v;
      let tail = bus;
      if (ctx.createStereoPanner && o.pan) {
        const p = ctx.createStereoPanner();
        p.pan.value = o.pan;
        bus.connect(p);
        tail = p;
      }
      tail.connect(master);
      setTimeout(() => {
        bus.disconnect();
        if (tail !== bus) tail.disconnect();
      }, 1100);
    }
    OUT = bus;
    try {
      B[n](a);
    } catch (e) {
      console.warn('sfx', n, e);
    }
    OUT = null;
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
    wind(speed) {
      if (!windGain) return;
      const intensity = clamp((speed - 7) / 20, 0, 1);
      windGain.gain.setTargetAtTime(intensity * intensity * .115, ctx.currentTime, .24);
      windFilter.frequency.setTargetAtTime(315 + intensity * 650, ctx.currentTime, .28);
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
      soundtrack?.mode(next, map);
    },
    focusMusic(focused) {
      musicFocused = focused;
      soundtrack?.focus(focused);
    },
    connectRadio(player) {
      if (!ensure()) return false;
      if (!radioSource) {
        radioSource = ctx.createMediaElementSource(player);
        radioSource.connect(mgain);
      }
      return true;
    },
    radioPlaying(value) {
      if (scoreBus) scoreBus.gain.setTargetAtTime(value ? 0 : 1, ctx.currentTime, 0.13);
    },
    intensity(value, grade = 0, moving = 0) {
      soundtrack?.react(value, grade, moving);
    },
    cue(name) {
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
