import foundryAmbience from '../assets/sound/ambi-fundicao.ogg?url';
import metroAmbience from '../assets/sound/ambi-metro.ogg?url';
import marketAmbience from '../assets/sound/ambi-feira.ogg?url';
import plazaAmbience from '../assets/sound/ambi-praca.ogg?url';

const scoreFiles = import.meta.glob('../assets/sound/score/*.ogg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const scoreUrl = (name) => scoreFiles[`../assets/sound/score/${name}.ogg`];
const soundscapes = {
  sinal: foundryAmbience,
  metro: metroAmbience,
  feira: marketAmbience,
  praca: plazaAmbience,
};
const clips = { win: 'vitoria', loss: 'queda', secret: 'segredo' };
const arenaTracks = {
  sinal: ['sinal', 'rua'],
  metro: ['metro', 'subestacao'],
  feira: ['feira', 'rua'],
  praca: ['praca', 'subestacao'],
};
const streetBosses = ['chefes', 'sirene'];
const undergroundBosses = ['sirene', 'chefes'];
const bossTracks = (stage) => stage === 'metro' || stage === 'praca' ? undergroundBosses : streetBosses;
const cacheSize = 8;

export function createSoundtrack(context, output, ambienceOutput, cueOutput = output) {
  let current = 'menu';
  let arenaMap = 'sinal';
  let action = 0;
  let style = 0;
  let motion = 0;
  let started = false;
  let focused = true;
  let nextCheck = 0;
  let requested;
  let running;
  const decoded = new Map();
  const roomGains = new Map();
  const rotation = new Map();
  const positions = new Map();

  function buffer(url) {
    const cached = decoded.get(url);
    if (cached) {
      decoded.delete(url);
      decoded.set(url, cached);
      return cached;
    }
    const entry = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error('Falha ao buscar áudio: ' + response.status);
        return response.arrayBuffer();
      })
      .then((data) => context.decodeAudioData(data))
      .catch((error) => {
        if (decoded.get(url) === entry) decoded.delete(url);
        throw error;
      });
    decoded.set(url, entry);
    if (decoded.size > cacheSize) decoded.delete(decoded.keys().next().value);
    return entry;
  }

  function loop(clip, bus, origin, duration = clip.duration, offset = 0) {
    const player = context.createBufferSource();
    const gain = context.createGain();
    player.buffer = clip;
    player.loop = true;
    player.loopEnd = duration;
    gain.gain.value = 0;
    player.connect(gain);
    gain.connect(bus);
    player.onended = () => {
      player.disconnect();
      gain.disconnect();
    };
    player.start(origin, offset);
    return { player, gain };
  }

  function setLevel(lane, level, origin, fade) {
    if (!lane || lane.level === level) return;
    lane.level = level;
    lane.gain.gain.cancelScheduledValues(origin);
    lane.gain.gain.setTargetAtTime(level, origin, fade);
  }

  function mixAmbience() {
    const room = current === 'arena' ? arenaMap : current;
    const gain = !focused || action === 2 ? 0.36 : action === 1 ? 0.56 : 0.78;
    for (const [name, channel] of roomGains) {
      setLevel(channel, name === room ? gain : 0, context.currentTime, 0.55);
    }
  }

  function layerGain() {
    if (current === 'menu' || !focused) return 0;
    const combat = action === 2 ? 0.5 : action === 1 ? 0.31 : 0;
    return Math.min(0.67, combat + style * 0.045 + motion * 0.22);
  }

  function playlist() {
    const stage = current === 'arena' ? arenaMap : current;
    if (action === 2) {
      return { group: `boss:${stage}`, tracks: bossTracks(stage) };
    }
    if (current === 'arena') return { group: `arena:${stage}`, tracks: arenaTracks[stage] };
    return { group: stage, tracks: [stage] };
  }

  async function prepare(name) {
    const intensity = scoreUrl(name + '-energia');
    return Promise.all([
      buffer(scoreUrl(name)),
      intensity ? buffer(intensity).catch(() => undefined) : undefined,
    ]);
  }

  function mixMusic(origin) {
    if (!running) return;
    setLevel(running.lanes[0], focused ? 0.94 : 0.54, origin, 0.28);
    setLevel(running.lanes[1], layerGain(), origin, 0.32);
  }

  function switchMusic(change, tracks) {
    const origin = context.currentTime + 0.03;
    const available = tracks.filter(Boolean);
    const duration = Math.min(...available.map((clip) => clip.duration));
    if (running) {
      const elapsed = Math.max(0, origin - running.origin);
      positions.set(running.key, (running.offset + elapsed) % running.duration);
      for (const lane of running.lanes) {
        setLevel(lane, 0, origin, 0.22);
        lane.player.stop(origin + 1.18);
      }
    }
    const offset = (positions.get(change.key) ?? 0) % duration;
    const lanes = available.map((clip) => loop(clip, output, origin, duration, offset));
    running = { ...change, lanes, origin, duration, offset, primed: false };
    mixMusic(origin);
  }

  function playlistSlot(group, tracks, now) {
    const slot = rotation.get(group) ?? 0;
    if (!focused || tracks.length < 2 || running?.group !== group || running.slot !== slot) return slot;
    const left = running.duration - running.offset - (now - running.origin);
    const next = (slot + 1) % tracks.length;
    if (left <= 7 && !running.primed) {
      running.primed = true;
      prepare(tracks[next]).catch(() => {});
    }
    if (left > 0.7) return slot;
    positions.delete(`${group}/${tracks[next]}`);
    rotation.set(group, next);
    return next;
  }

  function update() {
    if (!started) return;
    const now = context.currentTime;
    nextCheck = now + 0.35;
    mixAmbience();
    mixMusic(now);
    const { group, tracks } = playlist();
    const slot = playlistSlot(group, tracks, now);
    const name = tracks[slot];
    const key = `${group}/${name}`;
    if (key === requested?.key) return;
    const change = { key, group, slot };
    requested = change;
    if (running?.key === key) return;
    prepare(name)
      .then((tracks) => {
        if (requested === change) switchMusic(change, tracks);
      })
      .catch((error) => {
        if (requested === change) requested = undefined;
        console.warn('Trilha indisponível em ' + name, error);
      });
  }

  function start() {
    if (started) return;
    started = true;
    update();
    preloadBoss();
    for (const [name, url] of Object.entries(soundscapes)) {
      buffer(url)
        .then((clip) => {
          roomGains.set(name, loop(clip, ambienceOutput, context.currentTime));
          mixAmbience();
        })
        .catch((error) => console.warn('Ambiência indisponível em ' + name, error));
    }
  }

  function preloadBoss() {
    if (!started || current === 'menu') return;
    const stage = current === 'arena' ? arenaMap : current;
    const slot = rotation.get(`boss:${stage}`) ?? 0;
    prepare(bossTracks(stage)[slot]).catch(() => {});
  }

  return {
    start,
    mode(value, map) {
      current = value;
      if (value === 'arena') arenaMap = Object.hasOwn(arenaTracks, map) ? map : 'sinal';
      action = style = motion = 0;
      focused = true;
      update();
      preloadBoss();
    },
    focus(value) {
      if (focused === value) return;
      focused = value;
      update();
    },
    react(intensity, grade = 0, moving = 0) {
      if (action === intensity && style === grade && motion === moving && context.currentTime < nextCheck) return;
      action = intensity;
      style = grade;
      motion = moving;
      update();
    },
    cue(name) {
      if (!clips[name]) return;
      buffer(scoreUrl(clips[name])).then((clip) => {
        if (context.state !== 'running') return;
        const source = context.createBufferSource();
        const amp = context.createGain();
        source.buffer = clip;
        amp.gain.value = 0.79;
        source.connect(amp);
        amp.connect(cueOutput);
        source.onended = () => {
          source.disconnect();
          amp.disconnect();
        };
        source.start();
      }).catch(() => {});
    },
  };
}
