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

export function createMenu({ controls, audio, settings, applySettings, dispatch, onPanel }) {
  const menu = q1('#menu');
  const results = q1('#results');
  const settingsPanel = q1('#settings');
  const settingsTabs = Array.from(settingsPanel.querySelectorAll('[role="tab"]'));
  const settingInputs = Array.from(settingsPanel.querySelectorAll('[data-setting]'));
  const ranges = Array.from(settingsPanel.querySelectorAll('input[type="range"]'));
  const keyStatus = q1('#key-status');
  const keylist = q1('#keylist');
  const rows = new Map();
  const chapterSelect = q1('#chapter-select');
  const sides = [...menu.querySelectorAll('[data-side]')];
  let side;
  let lastChapter = chapters[0].id;
  let following = null;
  let arenaResult = null;
  let arenaSeed;
  let closePhoneSettings;
  let capturing = null;
  let activeTab = 'presentation';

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
      button.setAttribute('aria-description', id === capturing ? 'Aguardando nova tecla' : `Tecla atual ${button.textContent}`);
    }
  }

  function visibleButtons() {
    const root = !results.hidden ? results : !settingsPanel.hidden ? settingsPanel : side ?? menu;
    return Array.from(root.querySelectorAll('button:not(:disabled)')).filter((button) => button.getClientRects().length > 0);
  }

  function chooseTab(tab, focus = false) {
    activeTab = tab;
    for (const button of settingsTabs) {
      const active = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      q1('#pane-' + button.dataset.tab).hidden = !active;
      if (active && focus) button.focus();
    }
    capturing = null;
    keyStatus.textContent = '';
    renderKeys();
  }

  function stepTab(direction) {
    const index = settingsTabs.findIndex((button) => button.dataset.tab === activeTab);
    chooseTab(settingsTabs[(index + direction + settingsTabs.length) % settingsTabs.length].dataset.tab, true);
    audio.play('nav');
  }

  function paintRange(input) {
    const value = Number(input.value);
    const min = Number(input.min);
    const max = Number(input.max);
    const formatted = input.dataset.unit === 'factor'
      ? `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}×`
      : `${Math.round(value * 100)}%`;
    input.style.setProperty('--range-fill', `${(value - min) * 100 / (max - min)}%`);
    input.setAttribute('aria-valuetext', formatted);
    input.parentElement.querySelector('output').textContent = formatted;
  }

  function showSettings() {
    settingsPanel.hidden = false;
    q1('#menu-actions').hidden = true;
    for (const input of settingInputs) {
      const value = settings.values[input.dataset.setting];
      if (input.type === 'checkbox') input.checked = value;
      else input.value = value;
    }
    q1('#music-volume').value = audio.mus;
    q1('#sound-volume').value = audio.vol;
    ranges.forEach(paintRange);
    chooseTab(activeTab, true);
  }

  function showActions() {
    settingsPanel.hidden = true;
    for (const panel of sides) panel.hidden = true;
    side = null;
    q1('#menu-actions').hidden = false;
    const first = visibleButtons()[0];
    first?.focus();
  }

  function showSide(name) {
    side = sides.find((panel) => panel.dataset.side === name);
    if (!side) return;
    q1('#menu-actions').hidden = true;
    for (const panel of sides) panel.hidden = panel !== side;
    onPanel(name);
    visibleButtons()[0]?.focus();
  }

  function closeSide() {
    const previous = side?.dataset.side;
    showActions();
    onPanel(null);
    menu.querySelector(`[data-action="${previous}"]`)?.focus();
  }

  function closeSettings() {
    capturing = null;
    if (closePhoneSettings) {
      const close = closePhoneSettings;
      detachPhoneSettings();
      close();
      return;
    }
    showActions();
    q1('#menu-actions [data-action="settings"]').focus();
  }

  function detachPhoneSettings() {
    if (!closePhoneSettings) return;
    closePhoneSettings = null;
    capturing = null;
    settingsPanel.hidden = true;
    menu.append(settingsPanel);
  }

  function activate(action) {
    audio.ensure();
    switch (action) {
      case 'continue':
      case 'campaign':
      case 'credits':
      case 'exit-game':
        showSide(action);
        break;
      case 'side-back':
        closeSide();
        break;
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
        if (arenaResult) dispatch('retry-arena', arenaResult);
        else dispatch('route', lastChapter);
        break;
      case 'retry-seed':
        if (arenaResult) dispatch('retry-arena', arenaResult, arenaSeed);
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
  for (const button of settingsTabs)
    button.addEventListener('click', () => chooseTab(button.dataset.tab));
  for (const input of ranges) input.addEventListener('input', () => paintRange(input));
  for (const input of settingInputs)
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
    const buttons = settingsPanel.hidden
      ? visibleButtons()
      : Array.from(settingsPanel.querySelectorAll('button:not([tabindex="-1"]), input, summary'))
        .filter((element) => element.getClientRects().length > 0);
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement);
    const next = index < 0 ? (direction > 0 ? 0 : buttons.length - 1) : index + direction;
    buttons[(next + buttons.length) % buttons.length].focus();
    audio.play('nav');
  }

  function adjustSetting(direction) {
    const focused = document.activeElement;
    if (focused?.matches('input[type="range"]')) {
      focused[direction > 0 ? 'stepUp' : 'stepDown']();
      focused.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (focused?.matches('input[type="checkbox"]')) {
      if (focused.checked !== (direction > 0)) focused.click();
    } else stepTab(direction);
  }

  function selectChapter(direction) {
    if (menu.hidden || !settingsPanel.hidden || side?.dataset.side !== 'campaign') return;
    const available = Array.from(chapterSelect.options).filter((option) => !option.disabled);
    if (available.length < 2) return;
    const index = available.findIndex((option) => option.selected);
    const next = (index + direction + available.length) % available.length;
    chapterSelect.value = available[next].value;
    q1('[data-action="route"]').focus();
    audio.play('nav');
  }

  addEventListener('keydown', (event) => {
    if (menu.hidden && results.hidden && settingsPanel.hidden) return;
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
    } else if (event.code === 'Escape' && side && !menu.hidden) {
      event.preventDefault();
      closeSide();
    } else if (!settingsPanel.hidden && event.target.matches('[role="tab"]') &&
      ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End'].includes(event.code)
    ) {
      event.preventDefault();
      if (event.code === 'Home' || event.code === 'End') {
        chooseTab(settingsTabs[event.code === 'Home' ? 0 : settingsTabs.length - 1].dataset.tab, true);
      } else stepTab(event.code === 'ArrowDown' || event.code === 'ArrowRight' ? 1 : -1);
    } else if (
      (['ArrowUp', 'ArrowDown'].includes(event.code) ||
        (!menu.hidden && ['KeyW', 'KeyS'].includes(event.code))) &&
      !event.altKey && !event.ctrlKey && !event.metaKey &&
      (event.code.startsWith('Key') && !settingsPanel.hidden || !['INPUT', 'SELECT'].includes(event.target.tagName))
    ) {
      event.preventDefault();
      navigate(event.code === 'ArrowDown' || event.code === 'KeyS' ? 1 : -1);
    }
  });
  renderKeys();

  return {
    show(records, hasCheckpoint, hasArenaSave, hasCitySave) {
      detachPhoneSettings();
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
      q1('[data-action="continue-arena"]').hidden = !hasArenaSave;
      q1('[data-action="continue-city"]').hidden = !hasCitySave;
      q1('[data-action="continue"]').hidden = !(hasCheckpoint || hasArenaSave || hasCitySave);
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
      detachPhoneSettings();
      capturing = null;
      for (const panel of sides) panel.hidden = true;
      side = null;
      menu.hidden = results.hidden = settingsPanel.hidden = true;
    },
    phoneSettings(slot, onClose) {
      closePhoneSettings = onClose;
      slot.append(settingsPanel);
      showSettings();
    },
    detachPhoneSettings,
    result(data) {
      menu.hidden = settingsPanel.hidden = true;
      results.hidden = false;
      following = data.next ?? null;
      arenaResult = data.mode === 'arena' ? data.id : null;
      arenaSeed = data.seed;
      if (!arenaResult) lastChapter = data.id;
      q1('#result-title').textContent = arenaResult
        ? (data.cleared ? 'Arena vencida.' : 'Fim da partida.')
        : (following ? 'Fase concluída.' : 'O bairro voltou a brilhar.');
      q1('#result-chapter').textContent = data.chapter;
      const nextButton = q1('[data-action="next"]');
      nextButton.hidden = !following;
      nextButton.textContent = following ? `Próxima fase · ${data.nextName}` : '';
      q1('[data-action="retry-chapter"]').textContent = arenaResult ? 'Jogar outra partida' : 'Correr novamente';
      q1('[data-action="retry-seed"]').hidden = !arenaResult || !Number.isInteger(arenaSeed);

      const values = [
        ['Tempo', formatTime(data.seconds)],
        ['Estilo máximo', data.rank],
        ['Pontuação', String(data.score)],
        arenaResult ? ['Ondas vencidas', `${data.waves}/${data.totalWaves}`] : ['Retornos', String(data.deaths)],
      ];
      if (arenaResult && Number.isInteger(arenaSeed)) values.push(['Semente', String(arenaSeed)]);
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
      if (capturing) {
        if (action === 'back') {
          capturing = null;
          keyStatus.textContent = '';
          renderKeys();
        }
        return;
      }
      if (action === 'up' || action === 'down') navigate(action === 'down' ? 1 : -1);
      if (action === 'previous-chapter' || action === 'next-chapter') {
        const direction = action === 'next-chapter' ? 1 : -1;
        if (settingsPanel.hidden) selectChapter(direction);
        else adjustSetting(direction);
      }
      if (action === 'confirm') {
        const tab = document.activeElement?.dataset.tab;
        if (tab && !settingsPanel.hidden) {
          if (tab !== activeTab) chooseTab(tab, true);
          else q1(`#pane-${tab}`).querySelector('input, button, summary')?.focus();
        } else document.activeElement?.click();
      }
      if (action === 'back' && !settingsPanel.hidden) closeSettings();
      else if (action === 'back' && side && !menu.hidden) closeSide();
    },
  };
}
