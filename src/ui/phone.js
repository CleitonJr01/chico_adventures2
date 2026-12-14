import { q1 } from './dom';
import { createPhoneRadio } from './phone-radio';

const titles = { home: 'Celular', radio: 'Rádio', options: 'Opções', confirm: 'Confirmar' };

export function createPhone({ menu, audio, dispatch, save, motion }) {
  const root = q1('#chico-phone');
  const heading = q1('#phone-title');
  const backButton = q1('#phone-back');
  const close = q1('#phone-close');
  const body = root.querySelector('.phone-body');
  const feedback = q1('#phone-feedback');
  const panels = [...root.querySelectorAll('[data-phone-panel]')];
  const mapButton = root.querySelector('[data-phone="maps"]');
  const cardInfo = q1('#phone-cards');
  let open = false;
  let current = 'home';
  let pending;
  let exitTimer;
  const report = (message) => { feedback.textContent = message; };
  const radio = createPhoneRadio(audio, (message) => { if (current === 'radio') report(message); });

  function changePanel(panel, focus) {
    if (current === 'options') menu.detachPhoneSettings();
    current = panel;
    for (const section of panels) section.hidden = section.dataset.phonePanel !== panel;
    heading.textContent = titles[panel];
    backButton.hidden = panel === 'home';
    body.scrollTop = 0;
    report('');
    if (panel === 'options') menu.phoneSettings(root.querySelector('[data-phone-panel="options"]'), () => changePanel('home', 'options'));
    else if (focus) root.querySelector(`[data-phone="${focus}"]`)?.focus();
    else if (panel === 'home') root.querySelector('[data-phone="save"]').focus();
    else backButton.focus();
  }

  function back() {
    if (current === 'home') dispatch('resume');
    else changePanel('home', current === 'confirm' ? pending : current);
  }

  function confirm(action) {
    pending = action;
    const leave = action === 'leave';
    q1('#phone-question').textContent = leave
      ? 'Voltar ao menu principal? O progresso desde o último salvamento será perdido.'
      : 'Reiniciar esta partida? O progresso atual será perdido.';
    q1('#phone-confirm').textContent = leave ? 'Sair da partida' : 'Reiniciar partida';
    changePanel('confirm', 'cancel');
  }

  root.addEventListener('click', (event) => {
    const action = event.target.closest('[data-phone]')?.dataset.phone;
    switch (action) {
      case 'save':
        report(save() || 'Não foi possível salvar a partida.');
        break;
      case 'options':
      case 'radio': changePanel(action); break;
      case 'leave':
      case 'restart': confirm(action); break;
      case 'cancel': back(); break;
      case 'confirm': dispatch(pending === 'leave' ? 'menu' : 'restart'); break;
      case 'maps': dispatch('arena-map'); break;
    }
  });
  backButton.addEventListener('click', back);
  close.addEventListener('click', () => dispatch('resume'));

  function moveFocus(direction) {
    const items = [...root.querySelectorAll('button:not(:disabled), input, summary')]
      .filter((item) => item.getClientRects().length > 0 && item.tabIndex !== -1);
    const index = items.indexOf(document.activeElement);
    items[(index + direction + items.length) % items.length]?.focus();
  }

  addEventListener('keydown', (event) => {
    if (!open || event.defaultPrevented) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      back();
    } else if (current !== 'options' && ['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(event.code) &&
      !event.target.matches('input')) {
      event.preventDefault();
      moveFocus(['ArrowDown','ArrowRight'].includes(event.code) ? 1 : -1);
    }
  });

  return {
    get active() { return open; },
    show({ arena, cards, period }) {
      clearTimeout(exitTimer);
      open = true;
      root.hidden = root.inert = false;
      root.style.transitionDuration = motion() > 0.12 ? '' : '0s';
      root.getBoundingClientRect();
      root.dataset.raised = '';
      q1('#phone-period').textContent = period;
      mapButton.hidden = !arena;
      cardInfo.hidden = !cards.length;
      cardInfo.open = false;
      cardInfo.querySelector('p').textContent = cards.map(({name, count}) =>
        count > 1 ? `${name} ×${count}` : name).join(' · ');
      changePanel('home');
    },
    hide() {
      if (!open) return;
      open = false;
      root.inert = true;
      delete root.dataset.raised;
      menu.detachPhoneSettings();
      clearTimeout(exitTimer);
      exitTimer = setTimeout(() => { root.hidden = true; }, 260);
    },
    stopRadio: radio.stop,
    pad(action) {
      if (current === 'options') {
        menu.pad(action === 'left' ? 'previous-chapter' : action === 'right' ? 'next-chapter' : action);
      } else if (action === 'back') back();
      else if (action === 'confirm') document.activeElement?.click();
      else moveFocus(action === 'right' || action === 'down' ? 1 : -1);
    },
  };
}
