import { formatTime } from '../game/progress';
import { movement } from '../game/movement';
import { offenseTiming } from '../game/offense';
import { q1 } from './dom';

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
  const bar = q1('#lfill');
  const currentStep = q1('#lstep');
  const errorScreen = q1('#boot-error');
  const hint = q1('#hint');
  const time = q1('#run-time');
  const routeProgress = q1('#route-progress');
  const objective = q1('#objective');
  const missionName = q1('#mission-name');
  const threats = q1('#threats');
  const boss = q1('#boss');
  const bossPhase = q1('#boss-phase');
  const bossFill = q1('#boss-fill');
  const interact = q1('#interact-prompt');
  const dialog = q1('#npc-dialog');
  let dialogTimer;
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

  return {
    progress(percent, step) {
      loading.hidden = false;
      bar.style.width = `${percent}%`;
      currentStep.textContent = step;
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
        waypoint.hidden = boss.hidden = interact.hidden = dialog.hidden = true;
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
    interact(name, code, verb = 'Conversar com') {
      interact.hidden = !name;
      if (name) write(interact, `${code.replace(/^Key/, '')} · ${verb} ${name}`);
    },
    dialog(name, role, text, reward = '') {
      dialog.hidden = false;
      write(dialog.querySelector('strong'), `${name} · ${role}`);
      write(dialog.querySelector('p'), text);
      write(dialog.querySelector('small'), reward);
      clearTimeout(dialogTimer);
      dialogTimer = setTimeout(() => {
        dialog.hidden = true;
      }, 5200);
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
    objective(data) {
      if (!data) return;
      write(missionName, data.chapter.toUpperCase());
      write(objective, data.title);
      write(hint, data.hint);
      hint.hidden = !settings.hints;
      write(time, formatTime(data.seconds));
      routeProgress.hidden = data.progress === null;
      if (!routeProgress.hidden) write(routeProgress, data.progress);
      threats.hidden = data.count === null;
      if (data.count !== null) write(threats, `${data.count} ${data.count === 1 ? 'ameaça' : 'ameaças'}`);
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
      if (meterLabel.getAttribute('aria-valuenow') !== String(hp))
        meterLabel.setAttribute('aria-valuenow', String(hp));
      fill(health, hp / player.mhp);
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
