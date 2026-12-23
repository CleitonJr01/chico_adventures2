const scoreFiles = import.meta.glob('../assets/sound/score/*.ogg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const scoreUrl = (name) => scoreFiles[`../assets/sound/score/${name}.ogg`];
const clips = { win: 'vitoria', loss: 'queda', secret: 'segredo' };
const streetBosses = ['chefes', 'sirene'];
const cacheSize = 6;
const bars = { menu: 24, sinal: 48, chefes: 32, sirene: 32 };

export function createSoundtrack(context, output, cueOutput = output) {
  let current = 'menu';
  let action = 0;
  let style = 0;
  let motion = 0;
  let started = false;
  let focused = true;
  let nextCheck = 0;
  let requested;
  let running;
  const decoded = new Map();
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

  function layerGain() {
    if (current === 'menu' || !focused) return 0;
    const combat = action === 2 ? 0.78 : action === 1 ? 0.54 : 0;
    return Math.min(1, combat + style * 0.065 + motion * 0.33);
  }

  function playlist() {
    const stage = current;
    if (action === 2) {
      return { group: `boss:${stage}`, tracks: streetBosses };
    }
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
    let origin = context.currentTime + 0.03;
    // Enter a boss theme on the next beat. A rotation between bosses uses the bar line.
    if (running && change.group.startsWith('boss:')) {
      const beat = running.duration / (4 * bars[running.name]);
      const grid = change.group === running.group ? beat * 4 : beat;
      const position = running.offset + origin - running.origin;
      origin += Math.ceil(position / grid) * grid - position;
    }
    const available = tracks.filter(Boolean);
    const duration = Math.min(...available.map((clip) => clip.duration));
    if (running) {
      const elapsed = Math.max(0, origin - running.origin);
      positions.set(running.key, (running.offset + elapsed) % running.duration);
      for (const lane of running.lanes) {
        lane.gain.gain.cancelScheduledValues(context.currentTime);
        lane.level = undefined;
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
    mixMusic(Math.max(now, running?.origin ?? now));
    const { group, tracks } = playlist();
    const slot = playlistSlot(group, tracks, now);
    const name = tracks[slot];
    if (!scoreUrl(name)) return;
    const key = `${group}/${name}`;
    if (key === requested?.key) return;
    const change = { key, group, slot, name };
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
  }

  function preloadBoss() {
    if (!started || current === 'menu') return;
    const stage = current;
    const slot = rotation.get(`boss:${stage}`) ?? 0;
    if (!scoreUrl(streetBosses[slot])) return;
    prepare(streetBosses[slot]).catch(() => {});
  }

  return {
    start,
    stop() {
      started = false;
      requested = undefined;
      if (!running) return;
      const elapsed = Math.max(0, context.currentTime - running.origin);
      positions.set(running.key, (running.offset + elapsed) % running.duration);
      for (const lane of running.lanes) lane.player.stop();
      running = undefined;
    },
    mode(value) {
      current = value;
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
