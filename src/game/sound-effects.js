import bankUrl from '../assets/sound/effects.ogg?url';
import engineUrl from '../assets/sound/motor.ogg?url';
import windUrl from '../assets/sound/wind.ogg?url';
import clips from '../assets/sound/effects.json';
import { clamp } from '../engine/math';

const names = {
  streetTraffic: 'street_traffic', streetTalk: 'street_talk', breakGuard: 'break_guard',
  wallJump: 'wall_jump', wallRun: 'wall_run', wallGrab: 'wall_grab',
};

function select(name, data, volume) {
  switch (name) {
    case 'swing': {
      const attack = data?.attack;
      const kind = attack?.slam ? 'slam' : attack?.launch ? 'launch' : attack?.spin ? 'spin' : 'swing';
      return [kind, data?.step % 2 ? 0.94 : 1.06];
    }
    case 'hit':
      return [data?.big ? 'heavy' : 'hit', 1 + clamp(data?.combo ?? 0, 0, 12) * .009];
    case 'land': {
      const power = clamp(data ?? .5, 0, 1);
      return ['land', 1.15 - power * .32, .38 + power * .78];
    }
    case 'step':
      return [data?.surface === 'metal' ? 'metal' : 'step', 1, .6 + .55 * (data?.intensity ?? .5)];
    case 'rail': {
      const speed = clamp(((data?.speed ?? 16) - 10) / 17, 0, 1);
      return ['rail', (data?.cable ? 1.13 : .84) + .26 * speed, .76 + .32 * speed];
    }
    case 'slide': return [data ? 'roll' : 'slide'];
    case 'dash': return ['dash', data ? 1.22 : 1];
    case 'rank': return ['rank', 2 ** (clamp(data ?? 1, 1, 5) / 12)];
    case 'vol': return ['vol', .7 + volume * .7];
    default: return [names[name] ?? name];
  }
}

export function createSoundEffects(ctx, output) {
  const last = new Map();
  const load = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Falha ao carregar ' + url);
    return ctx.decodeAudioData(await response.arrayBuffer());
  };
  const warn = error => console.warn('Efeito indisponível', error);
  let bank;
  const queue = [];
  load(bankUrl).then(buffer => {
    bank = buffer;
    for (const event of queue) {
      const deadline = ['start', 'ok', 'ready'].includes(event.args[0]) ? 1 : .18;
      if (ctx.currentTime - event.time < deadline) play(...event.args);
    }
    queue.length = 0;
  }).catch(warn);

  function play(name, data, spatial, volume) {
    if (!bank) {
      if (queue.length === 8) queue.shift();
      queue.push({ time: ctx.currentTime, args: [name, data, spatial, volume] });
      return;
    }
    const [id, rate = 1, level = 1] = select(name, data, volume);
    const variants = clips[id];
    if (!Array.isArray(variants)) return;
    const previous = last.get(id);
    let index = Math.floor(Math.random() * (variants.length - (previous === undefined ? 0 : 1)));
    if (previous !== undefined && index >= previous && variants.length > 1) index++;
    last.set(id, index);
    const [start, length] = variants[index];
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = bank;
    source.playbackRate.value = rate;
    gain.gain.value = level * (spatial?.v ?? 1);
    source.connect(gain);
    const pan = spatial?.pan && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = clamp(spatial.pan, -1, 1);
      gain.connect(pan).connect(output);
    } else gain.connect(output);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      pan?.disconnect();
    };
    // Bank offsets are in the original 48 kHz timeline, even on 44.1 kHz devices.
    source.start(ctx.currentTime, start / 48000, length / 48000);
  }

  function continuous(url, fade) {
    const player = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    player.loop = true;
    player.connect(gain).connect(output);
    load(url).then(buffer => {
      player.buffer = buffer;
      player.start();
    }).catch(warn);
    let lastLevel, lastRate;
    return (level, rate) => {
      if (level !== lastLevel) gain.gain.setTargetAtTime(level, ctx.currentTime, fade);
      if (rate !== lastRate) player.playbackRate.setTargetAtTime(rate, ctx.currentTime, fade);
      lastLevel = level;
      lastRate = rate;
    };
  }

  const motor = continuous(engineUrl, .09);
  const air = continuous(windUrl, .22);
  return {
    play,
    engine(speed) {
      const rpm = clamp(speed / 26, 0, 1);
      motor(speed < 0 ? 0 : .36 + rpm * .55, .8 + 1.94 * rpm);
    },
    wind(speed) {
      const force = clamp((speed - 7) / 20, 0, 1);
      air(force ** 2, .78 + force * .63);
    },
  };
}
