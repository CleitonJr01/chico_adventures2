import { q1 } from './dom';

const cardArt = import.meta.glob('../assets/menu/cards/*.webp', { eager: true, query: '?url', import: 'default' });
const numberKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
const padNumberKeys = ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4'];
const panelKeys = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyW: 'up',
  KeyS: 'down',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  Space: 'confirm',
  Escape: 'back',
};

function tile({ id, name, description, category }, index, mode) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'arena-choice';

  const key = document.createElement('kbd');
  key.className = 'arena-choice-key';
  key.textContent = String(index + 1);
  key.setAttribute('aria-hidden', 'true');
  button.setAttribute('aria-keyshortcuts', String(index + 1));

  const title = document.createElement('strong');
  title.textContent = name;
  const detail = document.createElement('span');
  detail.className = 'arena-choice-detail';
  detail.textContent = description ?? '';

  const copy = document.createElement('span');
  copy.className = 'arena-choice-copy';
  copy.append(title, detail);

  if (mode === 'reward' && category) {
    button.dataset.category = category.toLocaleLowerCase('pt-BR');
    const type = document.createElement('span');
    type.className = 'arena-choice-type';
    type.textContent = category;
    const art = document.createElement('span');
    art.className = 'arena-choice-art';
    art.setAttribute('aria-hidden', 'true');
    const url = cardArt[`../assets/menu/cards/${id}.webp`];
    if (url) {
      const image = document.createElement('img');
      image.src = url;
      image.alt = '';
      image.decoding = 'async';
      image.draggable = false;
      art.append(image);
    }
    button.append(type, art);
  } else {
    button.dataset.location = id;
  }
  button.append(key, copy);
  return button;
}

export function createArenaPanel() {
  const panel = q1('#arena-panel');
  const progress = q1('#arena-panel-progress');
  const title = q1('#arena-panel-title');
  const help = q1('#arena-panel-help');
  const choices = q1('#arena-panel-choices');
  const back = q1('#arena-panel-back');
  const extra = q1('#arena-panel-extra');
  const itemHud = q1('#arena-item');
  const itemLabel = q1('#arena-item-label');
  const itemKey = q1('#arena-item-use');
  const itemCycle = q1('#arena-item-cycle');
  let closeMap = null;

  function hide() {
    closeMap = null;
    if (panel.open) panel.close();
    choices.replaceChildren();
  }

  function show({ mode, options, headline, subtitle, label, selected = 0, onChoose, onCancel }) {
    panel.dataset.mode = mode;
    progress.textContent = label;
    title.textContent = headline;
    help.textContent = subtitle;
    extra.hidden = back.hidden = mode !== 'map';
    closeMap = onCancel ?? null;
    const tiles = options.map((option, index) => {
      const button = tile(option, index, mode);
      button.addEventListener('click', () => {
        if (!panel.open || !choices.contains(button)) return;
        hide();
        onChoose(option.id);
      });
      return button;
    });
    choices.replaceChildren(...tiles);
    if (!panel.open) panel.showModal();
    (tiles[selected] ?? tiles[0] ?? back).focus();
  }

  function cancel() {
    if (!panel.open || panel.dataset.mode !== 'map') return;
    const callback = closeMap;
    hide();
    callback?.();
  }

  function focusStep(direction) {
    const buttons = Array.from(choices.children);
    if (!back.hidden) buttons.push(back);
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement);
    const next = index < 0 ? (direction > 0 ? 0 : buttons.length - 1) : index + direction;
    buttons[(next + buttons.length) % buttons.length].focus();
  }

  function pad(action) {
    if (!panel.open) return;
    if (action === 'up' || action === 'down') {
      const columns = getComputedStyle(choices).gridTemplateColumns.split(' ').length;
      focusStep((action === 'up' ? -1 : 1) * (panel.dataset.mode === 'map' ? columns : 1));
    } else if (action === 'left' || action === 'right') focusStep(action === 'left' ? -1 : 1);
    else if (action === 'confirm' && panel.contains(document.activeElement)) document.activeElement.click();
    else if (action === 'back') cancel();
  }

  back.addEventListener('click', cancel);
  panel.addEventListener('cancel', (event) => {
    event.preventDefault();
    cancel();
  });
  addEventListener('keydown', (event) => {
    if (!panel.open) return;
    event.stopImmediatePropagation();
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const shortcut = Math.max(numberKeys.indexOf(event.code), padNumberKeys.indexOf(event.code));
    const action = panelKeys[event.code];
    if (shortcut < 0 && !action && event.code !== 'Tab') return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'Tab') focusStep(event.shiftKey ? -1 : 1);
    else if (shortcut >= 0) choices.children[shortcut]?.click();
    else pad(action);
  }, { capture: true });

  return {
    get active() {
      return panel.open;
    },
    get isReward() {
      return panel.open && panel.dataset.mode === 'reward';
    },
    map(chapters, onChoose, onCancel, currentId) {
      show({
        mode: 'map',
        options: chapters.map(({ id, name, subtitle }) => ({ id, name, description: subtitle })),
        headline: 'Escolha o mapa',
        subtitle: 'Cada partida sorteia a rota, as criaturas e os suprimentos. Uma vida até o chefe.',
        label: 'Arena livre',
        selected: chapters.findIndex(({ id }) => id === currentId),
        onChoose,
        onCancel,
      });
    },
    reward({ wave, totalWaves, choices: options }, onChoose) {
      show({
        mode: 'reward',
        options,
        headline: 'Escolha uma carta',
        subtitle: 'A próxima onda começa ao escolher.',
        label: `Onda ${wave} de ${totalWaves} concluída`,
        onChoose,
      });
    },
    hide,
    pad,
    item(label, key = 'G', cycle = null) {
      itemHud.hidden = !label;
      const text = label ?? '';
      if (itemLabel.textContent !== text) itemLabel.textContent = text;
      const shortcut = `${key} · ↓`;
      if (itemKey.textContent !== shortcut) {
        itemKey.textContent = shortcut;
        itemKey.setAttribute('aria-label', `Usar com ${key} ou direcional para baixo`);
      }
      itemCycle.hidden = !cycle;
      const next = cycle ? `${cycle} · ↑` : '';
      if (itemCycle.textContent !== next) {
        itemCycle.textContent = next;
        if (cycle) itemCycle.setAttribute('aria-label', `Trocar com ${cycle} ou direcional para cima`);
      }
    },
  };
}
