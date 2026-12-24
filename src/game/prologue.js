import { createRooftopEscape } from './rooftop-escape';
import { Vector3 } from 'three';
import { clamp, smoothstep } from '../engine/math';
import { animRig } from './rig';
import { createPrologueSet, duelStart, house, leviPortrait, leviStart, namiImage } from './prologue-scene';

const chico = (expression, text, shot) => ({ speaker: 'ChicoNerd', expression, text, shot });
const nami = (text, shot, role = '') => ({ speaker: 'Nami', role, portrait: namiImage, text, shot });
const levi = (text, shot) => ({ speaker: 'Levi Feras', portrait: leviPortrait, text, shot });

const opening = [
  chico('feliz', 'Saí dos meus reviews de filme pornô pra um encontro. Ainda tô esperando o chat acordar e descobrir.', 'bed'),
  nami('Já falei com o Levi. O casamento acabou. Ele exigiu um motivo e ouviu que o piu-piu dele é pequeno. Alguém gravou.', 'bed'),
  chico('assustado', 'Levi Feras? O da máfia? Nami, até meu porteiro fez figurinha desse áudio.', 'bed'),
  levi('CHICO! Me tiraram do grupo da família. Agora eu vou te tirar da sua casa.', 'door'),
  chico('surpreso', 'Caramba! Você podia pelo menos bater antes de quebrar!', 'door'),
];
const closing = [
  levi('Você fica com a última palavra. Eu fico com o controle do alarme. Tenta sair antes que a casa venha abaixo.', 'flee'),
  nami('Pela janela, Chico! Me ajuda com a trava que eu abro caminho.', 'flee'),
];
const shots = {
  bed: { eye: [-2.15, 2.98, -.27], target: [-3.24, .84, -2.78], drift: [-.25, .02, -.28], fov: 50 },
  door: { eye: [-.43, 2.06, 4.13], target: [1.12, 1.06, -2.4], drift: [.35, .12, -.16], fov: 55 },
};
const prompts = [
  { action: 'interact', pad: 'R3', label: 'Solte a trava da janela', at: [1.2, 0, 1.58] },
  { action: 'jump', pad: 'A', label: 'Pule por cima da estante', at: [3.92, .49, 1.58] },
  { action: 'atk', pad: 'X', label: 'Quebre o batente travado', at: [5.35, .72, 1.58] },
  { action: 'dash', pad: 'RB', label: 'Atravesse a janela com a Nami', at: [8.25, 0, 1.58] },
];
const length = 2.05;

export function createPrologue({ layout, guideTo, fx, scene, camera, player, placePlayer, controls, physics, enemies, hud, audio, settings, onScene, onComplete }) {
  const set = createPrologueSet(scene, physics);
  const chase = createRooftopEscape({scene,set,layout,guideTo,fx,camera,player,placePlayer,enemies,hud,controls,audio,settings,onScene,onComplete});
  const hero = player.m;
  const aim = new Vector3(), base = new Vector3(), goal = new Vector3(), drift = new Vector3();
  const escapePosition = new Vector3();
  const lastLevi = new Vector3(), lastHero = new Vector3(), windowStart = new Vector3(0, 0, 2.1);
  let opponent, phase = null, shot, time = 0, entrance = -1, prompt = 0, left = length, failed = false;

  function cut(line) {
    shot = line.shot;
    time = 0;
  }

  function resetFight() {
    controls.clear();
    hero.g.rotation.set(0, Math.PI, 0);
    hero.head.rotation.z = 0;
    placePlayer(duelStart);
    enemies.setRoster([leviStart]);
    opponent = enemies.boss;
    phase = 'fight';
    set.door(.9);
    set.poseCompanion(-3.2, 0, -2.05, -.22, 0);
    hud.prologue('fight');
  }

  function restartEscape() {
    prompt = 0;
    left = length;
    phase = 'escape';
    time = 0;
    escapePosition.copy(windowStart);
    set.activate(true);
    set.door(.9);
    hud.prologue('scene');
  }

  function press(action) {
    if (phase !== 'escape' || prompts[prompt].action !== action) return;
    prompt++;
    audio.play(prompt === prompts.length ? 'checkpoint' : 'nav');
    left = length;
    if (prompt < prompts.length) return;
    hud.escape(null);
    phase = 'blast';
    time = 0;
    failed = false;
    audio.play('shock');
  }

  function drawFight() {
    const key = (action) => controls.code(action).replace(/^(Key|Digit)/, '');
    let hint = `${key('fwd')}${key('left')}${key('back')}${key('right')} · Aproxime-se   /   ${key('lock')} · Fixar alvo`;
    if (opponent.pattern && opponent.t < opponent.wind)
      hint = opponent.pattern === 'wave' ? `${key('jump')} · Salte sobre a onda   /   A no controle`
        : opponent.pattern === 'jab' ? `Dois golpes! Desvie para o lado com ${key('dodge')}`
        : opponent.pattern === 'hook' ? `Gancho! Apare com ${key('parry')} ou recue`
        : opponent.pattern === 'dash' ? `Investida e onda! Esquive com ${key('dodge')} e pule`
        : opponent.pattern === 'volley' ? `Três tiros! Esquive para o lado com ${key('dodge')}`
        : `${key('dodge')} · Esquive   /   ${key('parry')} · Apare no impacto`;
    else if (opponent.vulnerable > 0)
      hint = `Agora! ${key('atk')} ou clique esquerdo · Golpe rápido   /   ${key('heavy')} ou clique direito · Golpe forte`;
    hud.objective({ chapter:`Prólogo • Fase ${opponent.phase}/3`, title:'Enfrente Levi Feras', hint, count:null, progress:null, seconds:null, boss:opponent });
    const sway = Math.sin(time * 3.7) * .4;
    set.poseCompanion(-3.72 + sway, 0, -2.04 + Math.sin(time * 3.7 + 1) * .19, -.28 + sway * .43, time, .5);
  }

  function pose(actor, dt, spd = 0, air = false, mode = 'free') {
    animRig(actor, { mode, spd, air, vy:air ? -3 : 0, tw:1 }, dt);
  }

  function stageOpening(dt) {
    const model = opponent.m;
    hero.g.visible = true;
    if (shot === 'bed') {
      hero.g.position.copy(base.set(-3.92, .96, -1.8).add(house));
      hero.g.rotation.set(-Math.PI / 2 + .035, 0, -.07);
      pose(hero,dt);
      hero.head.rotation.z = -.18 + Math.sin(time * 2.2) * .041;
      hero.eL.rotation.x = -.46;
      set.poseCompanion(-2.83, .95, -1.73, .02, time, .09, -Math.PI / 2 + .04);
      model.g.visible = false;
      set.door(-1);
    } else {
      if (entrance < 0) { entrance = 0; audio.play('shock'); }
      entrance = Math.min(1.3, entrance + dt);
      const walk = smoothstep(clamp(entrance / .96,0,1));
      hero.g.position.copy(base.set(-3.68 + walk * 3.26, .96 * (1 - walk), -1.4 + walk * 3.25).add(house));
      hero.g.rotation.set(-Math.PI / 2 * (1 - walk), 1.4 - walk * 2.92, 0);
      pose(hero,dt, Math.sin(walk * Math.PI) * 7);
      set.poseCompanion(-2.85 - walk * .76, .95 * (1 - walk), -1.73 + walk * .27, .15 + walk * .78, time, walk * .6, -Math.PI / 2 * (1 - walk));
      model.g.visible = true;
      model.g.position.copy(base.set(2.38 - walk * 2.15, 0, -4.87 + walk * 3.59).add(house));
      model.g.rotation.y = -.65 + walk * .38;
      pose(model,dt, Math.sin(walk * Math.PI) * 6);
      set.door(entrance);
    }
    const { eye, target, drift: travel, fov } = shots[shot];
    drift.fromArray(travel).multiplyScalar(smoothstep(clamp(time / 4, 0, 1)) * settings.motion);
    camera.position.fromArray(eye).add(house).add(drift);
    camera.fov = fov;
    camera.lookAt(aim.fromArray(target).add(house));
  }

  function stageEscape(dt) {
    const model = opponent.m;
    const running = phase === 'closing';
    const exploding = phase === 'blast';
    const run = smoothstep(clamp(time / 1.4, 0, 1));
    hero.g.visible = true;
    hero.g.rotation.set(0, 1.48, 0);
    if (running) {
      hero.g.position.copy(lastHero).lerp(goal.copy(house).add(windowStart),run);
      model.g.position.copy(lastLevi).lerp(goal.set(2.4, 0, -6.8).add(house), run);
      model.g.rotation.set(0, 2.87, 0);
      model.g.visible = time < 1.4;
      pose(model,dt,7);
      pose(hero,dt,4.2 * (1 - run));
      set.poseCompanion(-3.5 + run * 3.2, 0, -1.7 + run * 3.42, .53 + run, time, .73);
      set.fire(.2 + run * .6,time);
    } else {
      model.g.visible = false;
      const index = exploding ? (failed ? prompt : prompts.length) : prompt;
      base.copy(index === 0 ? windowStart : goal.fromArray(prompts[index - 1].at));
      if (!exploding && index < prompts.length) {
        aim.fromArray(prompts[index].at);
        base.lerp(aim, Math.min(.34, (length - left) * .3));
      }
      escapePosition.lerp(base, 1 - Math.exp(-12 * dt));
      hero.g.position.copy(escapePosition).add(house);
      pose(hero,dt,exploding && !failed ? 8 : 4.5, base.y > .28);
      set.poseCompanion(escapePosition.x - (exploding && !failed ? .76 : .59), Math.max(0,escapePosition.y - .07), escapePosition.z - .42, .12, time + prompt, 1);
      if (exploding) set.explode(time);
      else set.fire(.6 + prompt * .24, time);
    }
    const outside = exploding && !failed;
    camera.position.set(outside ? 11.9 : .98 + Math.min(prompt,3) * .81, outside ? 3.2 : 2.45, outside ? 6.4 : 4.12).add(house);
    camera.fov = outside ? 57 : 59;
    const focus = running ? 1 : clamp(base.x,0,8) * .72;
    camera.lookAt(aim.set(focus, outside ? 1.36 : 1.15, 0).add(house));
  }

  return {
    get active() { return phase !== null; },
    get cinematic() { return phase !== null && phase !== 'fight' && !chase.running; },
    get running() { return chase.running; },
    get escape() { return phase === 'escape'; },
    press,
    advancePrompt() { if (phase === 'escape') press(prompts[prompt].action); },
    start() {
      prompt = 0;
      failed = false;
      set.activate(true);
      resetFight();
      phase = 'establish';
      time = 0;
      entrance = -1;
      onScene();
      hud.prologue('scene');
    },
    stop() {
      chase.stop();
      phase = null;
      set.activate(false);
      hero.g.rotation.x = hero.g.rotation.z = 0;
      hero.head.rotation.z = 0;
      enemies.setRoster([]);
      hud.prologue(null);
      hud.escape(null);
    },
    step(defeated,dt) {
      if (chase.active) return chase.step(defeated,dt);
      if (phase === 'establish' && time > .85) {
        phase = 'opening';
        hud.dialog(opening, resetFight, cut);
      }
      if (phase === 'escape') {
        left -= dt;
        if (left <= 0) {
          phase = 'blast';
          time = 0;
          failed = true;
          hud.escape(null);
          audio.play('shock');
        }
      } else if (phase === 'blast' && time > (failed ? .86 : .80)) {
        if (failed) restartEscape();
        else { phase='chase'; chase.start(); }
      }
      if (phase !== 'fight') return false;
      if (defeated || Math.abs(player.pos.x - house.x) > 6.1 || Math.abs(player.pos.z - house.z) > 5.25) {
        resetFight();
        hud.message('DE NOVO · FIQUE DENTRO DA CASA');
        return false;
      }
      if (opponent.hp > 0) return true;
      lastHero.copy(player.pos);
      lastLevi.copy(opponent.pos);
      onScene();
      phase = 'closing';
      time = 0;
      hud.prologue('scene');
      audio.play('alarm');
      hud.dialog(closing, restartEscape, cut);
      return false;
    },
    draw(dt,now) {
      if (chase.active) return chase.draw(dt,now);
      time += dt;
      if (phase === 'fight') { drawFight(); return; }
      if (phase === 'establish') {
        hero.g.visible = false;
        opponent.m.g.visible = false;
        camera.position.copy(house).add(drift.set(10.8 - time * .9, 6.92 - time * .6, 10.65));
        camera.lookAt(aim.copy(house).add(drift.set(0, 1.7, -.22)));
        camera.fov = 54;
      } else if (phase === 'opening') stageOpening(dt);
      else stageEscape(dt);
      if (phase === 'escape') {
        const cue = prompts[prompt];
        hud.escape({ label:cue.label, key:controls.code(cue.action), pad:cue.pad, index:prompt, count:prompts.length,
          time:left / length, retry:failed });
      }
      camera.updateProjectionMatrix();
    },
  };
}
