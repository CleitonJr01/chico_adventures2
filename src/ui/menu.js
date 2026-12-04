import { actions } from '../game/controls';
import { formatTime, readCampaign } from '../game/progress';
import { chapters } from '../game/campaign';
import { q1, qa } from './dom';

function keyLabel(code) {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow'))
    return { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' }[code];
  return { Space: 'ESPAÇO', ShiftLeft: 'SHIFT', ControlLeft: 'CTRL', AltLeft: 'ALT' }[code] ?? code;
}

export function createMenu({ controls, audio, settings, applySettings, dispatch }) {
  const menu = q1('#menu');
  const results = q1('#results');
  const settingsPanel = q1('#settings');
  const keyStatus = q1('#key-status');
  const keylist = q1('#keylist');
  const rows = new Map();
  const chapterSelect = q1('#chapter-select');
  let lastChapter = chapters[0].id;
  let following = null;
  let paused = false;
  let capturing = null;

  for (const [id, title] of actions) {
    const row = document.createElement('div');
    row.className = 'key-row';
    const label = document.createElement('span');
    label.textContent = title;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `Remapear ${title.toLowerCase()}`);
    button.addEventListener('click', () => {
      capturing = id;
      keyStatus.textContent = 'Pressione a tecla desejada. Esc cancela.';
      renderKeys();
    });
    row.append(label, button);
    keylist.append(row);
    rows.set(id, button);
  }

  function renderKeys() {
    for (const [id, button] of rows.entries()) {
      button.toggleAttribute('data-capturing', id === capturing);
      button.textContent = id === capturing ? '…' : keyLabel(controls.code(id));
    }
  }

  function visibleButtons() {
    const root = !results.hidden ? results : !settingsPanel.hidden ? settingsPanel : menu;
    return Array.from(root.querySelectorAll('button')).filter((button) => button.getClientRects().length > 0);
  }

  function chooseTab(tab) {
    for (const button of qa('[data-tab]')) {
      const active = button.dataset.tab === tab;
      button.setAttribute('aria-pressed', String(active));
      q1('#pane-' + button.dataset.tab).hidden = !active;
    }
    capturing = null;
    renderKeys();
  }

  function showSettings() {
    settingsPanel.hidden = false;
    q1('#menu-actions').hidden = q1('#pause-actions').hidden = true;
    for (const input of qa('[data-setting]')) {
      const value = settings.values[input.dataset.setting];
      if (input.type === 'checkbox') input.checked = value;
      else input.value = value;
    }
    q1('#music-volume').value = audio.mus;
    q1('#sound-volume').value = audio.vol;
    chooseTab('presentation');
    q1('[data-tab="presentation"]').focus();
  }

  function showActions() {
    settingsPanel.hidden = true;
    q1('#menu-actions').hidden = paused;
    q1('#pause-actions').hidden = !paused;
    const first = visibleButtons()[0];
    first?.focus();
  }

  function closeSettings() {
    showActions();
    q1(`${paused ? '#pause-actions' : '#menu-actions'} [data-action="settings"]`).focus();
  }

  function activate(action) {
    audio.ensure();
    switch (action) {
      case 'settings':
        showSettings();
        break;
      case 'close-settings':
        closeSettings();
        break;
      case 'reset-keys':
        controls.reset();
        capturing = null;
        renderKeys();
        keyStatus.textContent = 'Controles restaurados.';
        break;
      case 'route':
        lastChapter = chapterSelect.value;
        dispatch('route', lastChapter);
        break;
      case 'next':
        if (following) {
          lastChapter = following;
          dispatch('next', following);
        }
        break;
      case 'retry-chapter':
        dispatch('route', lastChapter);
        break;
      default:
        dispatch(action);
    }
  }

  for (const button of qa('[data-action]'))
    button.addEventListener('click', () => activate(button.dataset.action));
  for (const button of menu.querySelectorAll('.title-actions button')) {
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse' || document.activeElement === button) return;
      button.focus({ preventScroll: true });
      audio.play('nav');
    });
  }
  for (const button of qa('[data-tab]'))
    button.addEventListener('click', () => chooseTab(button.dataset.tab));
  for (const input of qa('[data-setting]'))
    input.addEventListener('input', () => {
      settings.values[input.dataset.setting] =
        input.type === 'checkbox' ? input.checked : Number(input.value);
      settings.save();
      applySettings();
    });
  q1('#music-volume').addEventListener('input', (e) => {
    audio.ensure();
    audio.setMus(Number(e.target.value));
  });
  q1('#sound-volume').addEventListener('input', (e) => {
    audio.ensure();
    audio.setVol(Number(e.target.value));
    audio.play('nav');
  });

  function navigate(direction) {
    const buttons = visibleButtons();
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement);
    const next = index < 0 ? (direction > 0 ? 0 : buttons.length - 1) : index + direction;
    buttons[(next + buttons.length) % buttons.length].focus();
    audio.play('nav');
  }

  function selectChapter(direction) {
    if (menu.hidden || paused || !settingsPanel.hidden) return;
    const available = Array.from(chapterSelect.options).filter((option) => !option.disabled);
    if (available.length < 2) return;
    const index = available.findIndex((option) => option.selected);
    const next = (index + direction + available.length) % available.length;
    chapterSelect.value = available[next].value;
    q1('[data-action="route"]').focus();
    audio.play('nav');
  }

  addEventListener('keydown', (event) => {
    if (menu.hidden && results.hidden) return;
    if (capturing) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      if (event.code === 'Escape') {
        capturing = null;
        keyStatus.textContent = '';
      } else {
        const result = controls.setBinding(capturing, event.code);
        if (!result.accepted) {
          keyStatus.textContent = 'Tecla reservada. Escolha outra.';
          return;
        }
        capturing = null;
        keyStatus.textContent = result.swappedLabel
          ? `Tecla trocada com ${result.swappedLabel.toLowerCase()}.`
          : 'Controle atualizado.';
      }
      renderKeys();
    } else if (event.code === 'Escape' && !settingsPanel.hidden) {
      event.preventDefault();
      closeSettings();
    } else if (event.code === 'Escape' && paused && !menu.hidden) {
      event.preventDefault();
      dispatch('resume');
    } else if (
      (['ArrowUp', 'ArrowDown'].includes(event.code) ||
        (!menu.hidden && ['KeyW', 'KeyS'].includes(event.code))) &&
      !event.altKey && !event.ctrlKey && !event.metaKey &&
      !['INPUT', 'SELECT'].includes(event.target.tagName)
    ) {
      event.preventDefault();
      navigate(event.code === 'ArrowDown' || event.code === 'KeyS' ? 1 : -1);
    }
  });
  renderKeys();

  return {
    show(isPaused, records, hasCheckpoint) {
      paused = isPaused;
      const campaign = readCampaign();
      const options = chapters.map((chapter, index) => {
        const option = document.createElement('option');
        const lock = index > 0 && !campaign[chapters[index - 1].id] && !(index === 1 && records.bestTime);
        option.value = chapter.id;
        option.disabled = !!lock;
        option.textContent = `${index + 1}. ${chapter.name}${lock ? ' · bloqueada' : ''}`;
        return option;
      });
      chapterSelect.replaceChildren(...options);
      if (options.some((option) => option.value === lastChapter && !option.disabled))
        chapterSelect.value = lastChapter;
      q1('[data-action="continue-route"]').hidden = !hasCheckpoint;
      results.hidden = true;
      menu.hidden = false;
      const best = records?.bestTime ? `Melhor rota ${formatTime(records.bestTime)}` : '';
      const arena = records?.arenaScore ? `Arena ${records.arenaScore} pts` : '';
      q1('#session-record').textContent = [best, arena, records?.extraDash ? 'Impulso extra liberado' : '']
        .filter(Boolean)
        .join('  ·  ');
      showActions();
    },
    error(text) {
      q1('#session-record').textContent = text;
    },
    hide() {
      paused = false;
      capturing = null;
      menu.hidden = results.hidden = settingsPanel.hidden = true;
    },
    result(data) {
      menu.hidden = settingsPanel.hidden = true;
      results.hidden = false;
      following = data.next ?? null;
      lastChapter = data.id;
      q1('#result-title').textContent = following ? 'Fase concluída.' : 'O bairro voltou a brilhar.';
      q1('#result-chapter').textContent = data.chapter;
      const nextButton = q1('[data-action="next"]');
      nextButton.hidden = !following;
      nextButton.textContent = following ? `Próxima fase · ${data.nextName}` : '';

      const values = [
        ['Tempo', formatTime(data.seconds)],
        ['Estilo máximo', data.rank],
        ['Pontuação', String(data.score)],
        ['Retornos', String(data.deaths)],
      ];
      q1('#result-details').replaceChildren(
        ...values.map(([label, value]) => {
          const item = document.createElement('div'),
            name = document.createElement('span'),
            stat = document.createElement('strong');
          name.textContent = label;
          stat.textContent = value;
          item.append(name, stat);
          return item;
        }),
      );
      q1('#result-note').textContent = [
        data.record ? 'Novo recorde.' : '',
        data.unlocked ? 'Impulso extra liberado para as próximas partidas.' : '',
        data.reward,
        data.found ? 'Segredo encontrado.' : '',
      ]
        .filter(Boolean)
        .join(' ');
      visibleButtons()[0]?.focus();
    },
    pad(action) {
      if (action === 'up' || action === 'down') navigate(action === 'down' ? 1 : -1);
      if (action === 'previous-chapter' || action === 'next-chapter')
        selectChapter(action === 'next-chapter' ? 1 : -1);
      if (action === 'confirm') document.activeElement?.click();
      if (action === 'back' && !settingsPanel.hidden) closeSettings();
    },
  };
}
