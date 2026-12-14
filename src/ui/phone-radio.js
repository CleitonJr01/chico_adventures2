import { q1 } from './dom';
import tape01 from '../assets/sound/radio/fita-01.ogg?url';
import tape02 from '../assets/sound/radio/macaco-do-renato.ogg?url';
import tape03 from '../assets/sound/radio/fita-03.ogg?url';
import tape04 from '../assets/sound/radio/fita-04.ogg?url';

const stationTracks = [
  { name: 'Fita 01', src: tape01 },
  { name: 'Macaco do Renato (Versão JP Jack)', src: tape02 },
  { name: 'Fita 03', src: tape03 },
  { name: 'Fita 04', src: tape04 },
];

function library() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('chico.origens.radio', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('music');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Biblioteca ocupada'));
  });
}

export function createPhoneRadio(audio, status) {
  const player = q1('#radio-player');
  const fileInput = q1('#radio-files');
  const list = q1('#radio-playlist');
  const title = q1('#radio-track');
  const previous = q1('#radio-previous');
  const toggle = q1('#radio-toggle');
  const next = q1('#radio-next');
  const files = [...stationTracks];
  let active = -1;
  let url;
  let database;
  const label = (file) => file.src ? file.name : file.name.replace(/\.[^.]+$/, '');
  const isSupported = (file) => file.type.startsWith('audio/') ||
    /\.(aac|flac|m4a|mp3|oga|ogg|opus|wav)$/i.test(file.name);
  const contains = (file) => files.some(({ name, lastModified, size }) =>
    name === file.name && lastModified === file.lastModified && size === file.size);
  const db = () => database ??= library();

  function updatePlayer() {
    const playing = !player.paused && !player.ended && !player.error;
    audio.radioPlaying(playing);
    toggle.textContent = playing ? 'Ⅱ' : '▶';
    toggle.setAttribute('aria-label', playing ? 'Pausar' : 'Reproduzir');
    title.textContent = active >= 0 ? label(files[active]) : 'Nenhuma faixa selecionada';
    toggle.disabled = !files.length;
    next.disabled = previous.disabled = files.length < 2;
    for (const [index, button] of [...list.children].entries()) {
      if (active === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }

  function showTracks() {
    list.replaceChildren(...files.map((file, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label(file);
      button.addEventListener('click', () => select(index));
      return button;
    }));
    updatePlayer();
  }

  function play() {
    try {
      if (!audio.connectRadio(player)) {
        status('O navegador não conseguiu iniciar o áudio.');
        return;
      }
      player.play().catch((error) => {
        if (error.name !== 'AbortError') status('Esta faixa não pôde ser reproduzida.');
      });
    } catch {
      status('O navegador não conseguiu iniciar o áudio.');
    }
  }

  function select(index, playNow = true) {
    if (!files.length) return;
    const target = (index + files.length) % files.length;
    if (active !== target) {
      if (url) URL.revokeObjectURL(url);
      active = target;
      const track = files[active];
      url = track.src ? undefined : URL.createObjectURL(track);
      player.src = track.src ?? url;
    }
    if (playNow) play();
    updatePlayer();
  }

  async function load() {
    const store = (await db()).transaction('music', 'readonly').objectStore('music');
    const saved = await new Promise((resolve, reject) => {
      const request = store.get('files');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    for (const file of saved ?? []) {
      if (file instanceof File && isSupported(file) && !contains(file)) files.push(file);
    }
    showTracks();
    if (active < 0 && files.length) select(0, false);
  }
  showTracks();
  select(0, false);
  const ready = load().catch(() => {});

  fileInput.addEventListener('change', async () => {
    const selected = [...fileInput.files];
    fileInput.value = '';
    await ready;
    let count = 0;
    for (const file of selected) {
      if (!isSupported(file) || contains(file)) continue;
      files.push(file);
      count++;
    }
    showTracks();
    if (active < 0 && files.length) select(0, false);
    if (!count) {
      status('Nenhuma faixa nova reconhecida.');
      return;
    }
    try {
      const tx = (await db()).transaction('music', 'readwrite');
      tx.objectStore('music').put(files.filter((file) => file instanceof File), 'files');
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
      });
      status(count === 1 ? 'Faixa adicionada.' : `${count} faixas adicionadas.`);
    } catch {
      status('Faixas disponíveis nesta sessão.');
    }
  });

  previous.addEventListener('click', () => select(active - 1));
  next.addEventListener('click', () => select(active + 1));
  toggle.addEventListener('click', () => {
    if (active < 0) select(0);
    else if (player.paused) play();
    else player.pause();
  });
  for (const event of ['playing', 'pause', 'emptied']) player.addEventListener(event, updatePlayer);
  player.addEventListener('ended', () => {
    if (files.length > 1) select(active + 1);
    else updatePlayer();
  });
  player.addEventListener('error', () => {
    updatePlayer();
    if (active >= 0) status('Esta faixa não pôde ser carregada.');
  });
  return { stop() { player.pause(); audio.radioPlaying(false); } };
}
