import { formatTime } from '../game/progress';
import { movement } from '../game/movement';
import { offenseTiming } from '../game/offense';
import { q1 } from './dom';
import chicoIcon from '../assets/prologo/chico-icon.jpeg';
import leviIcon from '../assets/prologo/levi-icon.jpeg';
import { portraitCutout } from './portrait-cutout';

export function createHud(settings) {
  const hud = q1('#game-hud');
  const health = q1('#health-fill');
  const healthNumber = q1('#health-number');
  const rank = q1('#rank');
  const score = q1('#score');
  const meter = q1('#style-fill');
  const charges = q1('#dash-charges');
  const offenseLabel = q1('#offense-label');
  const offensePips = q1('#offense-pips');
  const pips = Array.from({ length: offenseTiming.sequenceLimit }, () => document.createElement('i'));
  offensePips.replaceChildren(...pips);
  const message = q1('#msg');
  const impact = q1('#hurtfx');
  const loading = q1('#loading');
  const errorScreen = q1('#boot-error');
  const hint = q1('#hint');
  const time = q1('#run-time');
  const routeProgress = q1('#route-progress');
  const objective = q1('#objective');
  const missionName = q1('#mission-name');
  const threats = q1('#threats');
  const fieldEffect = q1('#field-effect');
  const wanted=q1('#wanted'), stars=q1('.wanted-stars');
  const status=wanted.querySelector('strong'), escape=wanted.querySelector('i');
  const boss = q1('#boss');
  const bossPhase = q1('#boss-phase');
  const bossFill = q1('#boss-fill');
  const interact = q1('#interact-prompt');
  const interactLabel = interact.querySelector('span');
  const interactDetail = interact.querySelector('small');
  const dialog = q1('#npc-dialog');
  const buyButton = dialog.querySelector('.dialog-buy');
  const wallet = q1('#city-wallet');
  const escapeCue = q1('#escape-cue');
  const escapeInput = q1('#escape-input');
  const escapeStep = q1('#escape-step');
  const escapeAction = q1('#escape-action');
  const escapeTimer = escapeCue.querySelector('i');
  const face = dialog.querySelector('.dialog-face');
  const portraitCanvas = document.createElement('canvas');
  face.append(portraitCanvas);
  let portraitTurn = 0;
  const period = q1('#city-period');
  let conversation, turn, onDialogClose, onDialogLine;
  const waypoint = q1('#waypoint');
  let messageTimeout, flashTimeout, lastCharges, lastMaxCharges, lastRecharge, dashCooling;
  let lastOffense;

  function write(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }
  function fill(el, value) {
    const width = `${Math.round(value * 100)}%`;
    if (el.style.width !== width) el.style.width = width;
  }

  function dismissDialog() {
    if (!conversation) return;
    dialog.hidden = true;
    conversation = null;
    const close = onDialogClose;
    onDialogClose = onDialogLine = null;
    close?.();
  }

  function showLine() {
    const { speaker, role, text, expression, portrait, reward } = conversation[turn];
    dialog.hidden = false;
    dialog.toggleAttribute('data-plain', speaker !== 'ChicoNerd' && !portrait);
    dialog.toggleAttribute('data-nami', speaker === 'Nami');
    face.dataset.speaker = speaker;
    face.dataset.expression = expression ?? 'neutro';
    const version = ++portraitTurn;
    const icon = speaker === 'ChicoNerd' ? chicoIcon : speaker === 'Levi Feras' ? leviIcon : null;
    const cutout = icon ? null : portraitCutout(speaker, expression, portrait);
    portraitCanvas.hidden = true;
    face.style.backgroundImage = icon ? `url("${icon}")` : cutout ? 'none' : portrait ? `url("${portrait}")` : '';
    cutout?.then((canvas) => {
      if (portraitTurn !== version) return;
      portraitCanvas.width = canvas.width;
      portraitCanvas.height = canvas.height;
      portraitCanvas.getContext('2d').drawImage(canvas, 0, 0);
      portraitCanvas.hidden = false;
    }).catch(() => {
      if (portraitTurn === version) face.style.backgroundImage = portrait ? `url("${portrait}")` : '';
    });
    write(dialog.querySelector('strong'), speaker);
    write(dialog.querySelector('.speaker-role'), role ?? '');
    write(dialog.querySelector('p'), text);
    write(dialog.querySelector('small'), reward ?? '');
    const offer = conversation[turn].offer;
    buyButton.hidden = !offer;
    if (offer) write(buyButton, offer.label);
    write(dialog.querySelector('.dialog-next'), turn === conversation.length - 1 ? 'Fechar · Enter' : 'Continuar · Enter');
    face.getAnimations().forEach((animation) => animation.cancel());
    if (settings.motion > 0.12 && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      face.animate([{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 160 });
    onDialogLine?.(conversation[turn]);
  }

  function advanceDialog() {
    if (!conversation) return;
    if (++turn < conversation.length) showLine();
    else dismissDialog();
  }
  function buy() {
    const offer = conversation?.[turn]?.offer;
    if (!offer) return false;
    dismissDialog();
    offer.select();
    return true;
  }
  buyButton.addEventListener('click', buy);
  dialog.querySelector('.dialog-next').addEventListener('click', advanceDialog);

  return {
    progress(percent, step) {
      loading.hidden = false;
      loading.setAttribute('aria-valuenow',String(percent));
      loading.setAttribute('aria-valuetext',step);
    },
    finishLoading() {
      loading.hidden = true;
    },
    error(text) {
      loading.hidden = true;
      errorScreen.textContent = text;
      errorScreen.hidden = false;
    },
    playing(active) {
      hud.hidden = !active;
      if (!active) {
        message.textContent = '';
        waypoint.hidden = boss.hidden = interact.hidden = true;
        dismissDialog();
      }
    },
    message(text) {
      message.textContent = text;
      clearTimeout(messageTimeout);
      messageTimeout = setTimeout(() => {
        message.textContent = '';
      }, 1600);
    },
    flashDamage() {
      impact.style.opacity = settings.motion > 0.08 ? 0.75 : 0.25;
      clearTimeout(flashTimeout);
      flashTimeout = setTimeout(() => {
        impact.style.opacity = 0;
      }, 125);
    },
    interact(name, code, verb = 'Conversar com', detail = '') {
      interact.hidden = !name;
      if (!name) return;
      write(interactLabel, `${code.replace(/^Key/, '')} · ${verb} ${name}`);
      interactDetail.hidden = !detail;
      if (detail) write(interactDetail, detail);
    },
    get dialogActive() {
      return Boolean(conversation);
    },
    dialog(lines, close, onLine) {
      conversation = lines;
      turn = 0;
      onDialogClose = close;
      onDialogLine = onLine;
      showLine();
    },
    advanceDialog,
    dismissDialog,
    buy,
    wallet(balance, lobsters = 0, total = 0) {
      wallet.hidden = balance == null;
      if (balance != null) write(wallet, `${lobsters}/${total} lagostas · ${balance} fichas`);
    },
    prologue(mode) {
      if (mode) hud.dataset.prologue = mode;
      else delete hud.dataset.prologue;
    },
    escape(data) {
      escapeCue.hidden = !data;
      if (!data) return;
      const key = ({ Space: 'ESPAÇO', ShiftLeft: 'SHIFT', ControlLeft: 'CTRL', AltLeft: 'ALT' })[data.key]
        ?? data.key.replace(/^(Key|Digit|Arrow)/, '');
      write(escapeStep, data.retry && !data.index ? 'Tente de novo · 1/4' : `Fuga · ${data.index + 1}/${data.count}`);
      write(escapeAction, data.label);
      write(escapeInput, `${key}  /  ${data.pad}`);
      fill(escapeTimer, data.time);
    },
    period(label) {
      write(period, label);
    },
    waypoint(x, y, distance, elevation, direction) {
      waypoint.hidden = x === null;
      if (x === null) return;
      waypoint.toggleAttribute('data-offscreen', direction !== null);
      if (direction !== null) waypoint.style.setProperty('--waypoint-direction', `${direction}rad`);
      waypoint.style.left = `${Math.max(6, Math.min(94, (x * 0.5 + 0.5) * 100))}%`;
      waypoint.style.top = `${Math.max(14, Math.min(84, (0.5 - y * 0.5) * 100))}%`;
      const height = Math.abs(elevation) >= 3 ? ` · ${elevation > 0 ? '↑' : '↓'} ${Math.round(Math.abs(elevation))} m` : '';
      write(waypoint.lastElementChild, `${Math.ceil(distance)} m${height}`);
    },
    wanted(state,hunterBoss) {
      const count=state?.stars??0;
      wanted.hidden=!count && !state?.suspicious;
      if(wanted.hidden)return;
      if(stars.getAttribute('aria-valuenow')!==String(count)){
        stars.setAttribute('aria-valuenow',String(count));
        write(stars.lastElementChild,'★'.repeat(count));
      }
      const searching=state.searching;
      wanted.classList.toggle('searching',searching);
      if(!count){
        write(status,state.pending?'DENÚNCIA':'SUSPEITA');
        fill(escape,state.suspicionProgress);
        return;
      }
      write(status,searching?'BUSCA '+Math.ceil(state.remaining)+'s':count===5?'BESOURO':'PROCURADO');
      fill(escape,state.escapeProgress);
      if(hunterBoss?.hunter && hunterBoss.hp>0){
        boss.hidden=false;
        fill(bossFill,hunterBoss.hp/hunterBoss.mhp);
        write(bossPhase,'FASE '+hunterBoss.phase);
        write(q1('#boss-name'),hunterBoss.spec.name.toUpperCase());
      }
    },
    objective(data) {
      if (!data) return;
      write(missionName, data.chapter.toUpperCase());
      write(objective, data.title);
      write(hint, data.hint);
      hint.hidden = !settings.hints;
      time.hidden = data.seconds === null;
      if (!time.hidden) write(time, formatTime(data.seconds));
      routeProgress.hidden = data.progress === null;
      if (!routeProgress.hidden) write(routeProgress, data.progress);
      threats.hidden = data.count === null;
      if (data.count !== null) write(threats, `${data.count} ${data.count === 1 ? 'ameaça' : 'ameaças'}`);
      if (data.modifier) write(modifier, `${data.modifier.label} · ${data.modifier.description}`);
      boss.hidden = !data.boss || data.boss.hp <= 0;
      if (!boss.hidden) {
        fill(bossFill, data.boss.hp / data.boss.mhp);
        write(bossPhase, `FASE ${data.boss.phase}`);
        write(q1('#boss-name'), data.boss.spec.name.toUpperCase());
      }
    },
    update(player, style) {
      if (hud.hidden) return;
      const hp = Math.ceil(Math.max(0, player.hp));
      write(healthNumber, String(hp));
      const meterLabel = health.parentElement;
      if (meterLabel.getAttribute('aria-valuemax') !== String(player.mhp))
        meterLabel.setAttribute('aria-valuemax', String(player.mhp));
      if (meterLabel.getAttribute('aria-valuenow') !== String(hp))
        meterLabel.setAttribute('aria-valuenow', String(hp));
      fill(health, hp / player.mhp);
      const field = [player.fieldShield > 0 ? 'Placa ativa' : '', player.fieldBoost > 0 ? 'Turbina ativa' : '']
        .filter(Boolean).join(' · ');
      fieldEffect.hidden = !field;
      if (field) write(fieldEffect, field);
      write(rank, style.rank);
      rank.parentElement.toggleAttribute('data-hot', style.rank.startsWith('S'));
      fill(meter, style.fill);
      write(score, String(style.score).padStart(6, '0'));
      const offense = player.offense;
      const room = offenseTiming.sequenceLimit - offense.strikes;
      const airRoom = offenseTiming.airLimit - offense.airStrikes;
      const remaining = player.grounded ? room : Math.min(room, airRoom);
      const recovering = offense.recovery > 0;
      write(offenseLabel, recovering ? 'RECUPERAÇÃO' : !player.grounded && airRoom === 0 ? 'POUSE' : 'COMBO');
      offensePips.toggleAttribute('data-recovering', recovering);
      if (remaining !== lastOffense) {
        pips.forEach((pip, index) => pip.toggleAttribute('data-ready', index < remaining));
        offensePips.setAttribute('aria-valuenow', String(remaining));
        lastOffense = remaining;
      }
      const { capacity: max, available, recharge, cooldown } = player.dash;
      const progress = Math.floor((recharge / movement.dash.rechargeTime) * 100);
      const cooling = cooldown > 0;
      if (progress !== lastRecharge) {
        charges.style.setProperty('--dash-fill', `${progress}%`);
        lastRecharge = progress;
      }
      if (cooling !== dashCooling) {
        charges.toggleAttribute('data-cooling', cooling);
        dashCooling = cooling;
      }
      if (lastCharges === available && lastMaxCharges === max) return;
      if (lastMaxCharges !== max) {
        charges.replaceChildren(...Array.from({ length: max }, () => document.createElement('i')));
        charges.setAttribute('aria-valuemax', max);
      }
      for (const [index, el] of [...charges.children].entries()) {
        el.toggleAttribute('data-ready', index < available);
        el.toggleAttribute('data-recharging', index === available);
      }
      charges.setAttribute('aria-valuenow', available);
      lastMaxCharges = max;
      lastCharges = available;
    },
  };
}
