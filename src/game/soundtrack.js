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

export function createSoundtrack(context, output, ambienceOutput) {
  let current = 'menu';
  let action = 0;
  let style = 0;
  let motion = 0;
  let started = false;
  let requested;
  let running;
  const decoded = new Map();
  const roomGains = new Map();

  function buffer(url) {
    if (!decoded.has(url)) {
      decoded.set(
        url,
        fetch(url)
          .then((response) => {
            if (!response.ok) throw new Error('Falha ao buscar áudio: ' + response.status);
            return response.arrayBuffer();
          })
          .then((data) => context.decodeAudioData(data))
          .catch((error) => {
            decoded.delete(url);
            throw error;
          }),
      );
    }
    return decoded.get(url);
  }

  function loop(clip, bus, origin, duration = clip.duration) {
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
    player.start(origin);
    return { player, gain };
  }

  function mixAmbience() {
    const room = current === 'arena' ? 'sinal' : current;
    const gain = action === 2 ? 0.36 : action === 1 ? 0.56 : 0.78;
    for (const [name, channel] of roomGains) {
      channel.gain.setTargetAtTime(name === room ? gain : 0, context.currentTime, 0.55);
    }
  }

  function layerGain() {
    if (current === 'menu') return 0;
    const fighting = action > 0;
    return Math.min(0.88, (fighting ? 0.49 + style * 0.1 : 0) + (motion ? 0.35 : 0));
  }

  async function prepare(name) {
    const intensity = scoreUrl(name + '-energia');
    return Promise.all([
      buffer(scoreUrl(name)),
      intensity ? buffer(intensity).catch(() => undefined) : undefined,
    ]);
  }

  function switchMusic(name, tracks) {
    const origin = context.currentTime + 0.03;
    const duration = Math.min(...tracks.filter(Boolean).map((clip) => clip.duration));
    if (running) {
      for (const lane of running.lanes) {
        lane.gain.gain.setTargetAtTime(0, origin, 0.14);
        lane.player.stop(origin + 0.78);
      }
    }
    const lanes = tracks.filter(Boolean).map((clip) => loop(clip, output, origin, duration));
    running = { name, lanes };
    lanes[0].gain.gain.setTargetAtTime(0.94, origin, 0.16);
    lanes[1]?.gain.gain.setTargetAtTime(layerGain(), origin, 0.24);
  }

  function update() {
    if (!started) return;
    mixAmbience();
    const name = action === 2 ? 'chefes' : current === 'arena' ? 'sinal' : current;
    if (running?.name === name) {
      running.lanes[1]?.gain.gain.setTargetAtTime(layerGain(), context.currentTime, 0.24);
    }
    if (name === requested?.name) return;
    const change = { name };
    requested = change;
    if (running?.name === name) return;
    prepare(name)
      .then((tracks) => {
        if (requested === change) switchMusic(name, tracks);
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
    // Keep the first stage and boss response ready when the player confirms the menu.
    if (current === 'menu') prepare('sinal').catch(() => {});
    prepare('chefes').catch(() => {});
    for (const [name, url] of Object.entries(soundscapes)) {
      buffer(url)
        .then((clip) => {
          roomGains.set(name, loop(clip, ambienceOutput, context.currentTime).gain);
          mixAmbience();
        })
        .catch((error) => console.warn('Ambiência indisponível em ' + name, error));
    }
  }

  return {
    start,
    mode(value) {
      current = value;
      action = style = motion = 0;
      update();
    },
    react(intensity, grade = 0, moving = 0) {
      if (action === intensity && style === grade && motion === moving) return;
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
        amp.connect(output);
        source.onended = () => {
          source.disconnect();
          amp.disconnect();
        };
        source.start();
      }).catch(() => {});
    },
  };
}
