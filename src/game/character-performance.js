import { clamp, smoothstep } from '../engine/math';
import { movement } from './movement';
import { trickPoses } from './parkour-tricks';

function blendPose(pose, target, weight) {
  for (const joint in target) {
    const neutral = pose[joint] ?? 0;
    pose[joint] = neutral + (target[joint] - neutral) * weight;
  }
}

function poseDodge(pose, state) {
  const { duration } = movement.dodge;
  const side = state.dodgeSide || 0;
  const forward = state.dodgeForward || 0;
  const cross = Math.abs(side);
  const lead = side >= 0 ? 1 : -1;
  const reach = 1 - smoothstep((state.t - 0.085) / 0.13);
  const weight = smoothstep(state.t / 0.075) * (1 - smoothstep((state.t - 0.17) / (duration - 0.17)));
  const leading = -0.38 + 0.2 * cross - forward * 0.26;
  const trailing = -0.26 + forward * 0.33;
  blendPose(pose, {
    y: state.air ? 0.35 : 0.275 + 0.034 * (1 - reach),
    hx: 0.15 + forward * 0.22,
    hz: -side * (0.31 - 0.17 * (1 - reach)),
    ty: -side * 0.18,
    rt: side * 0.17,
    hd: -0.12 - forward * 0.1,
    headYaw: side * 0.16,
    lsx: -1 + side * 0.32,
    rsx: -1 - side * 0.32,
    lsz: 0.31 + side * 0.12,
    rsz: -0.31 + side * 0.12,
    lex: -1.22,
    rex: -1.22,
    llx: lead > 0 ? leading : trailing,
    rlx: lead > 0 ? trailing : leading,
    llz: cross * (lead > 0 ? 0.45 * reach + 0.13 : 0.12),
    rlz: -cross * (lead < 0 ? 0.45 * reach + 0.13 : 0.12),
    lkx: lead > 0 ? 0.5 : 0.86,
    rkx: lead > 0 ? 0.86 : 0.5,
  }, weight);
}

function poseSlide(pose, state) {
  const bank = (state.slideLean || 0) * smoothstep(state.t / 0.14);
  const set = smoothstep(state.t / 0.21);
  const rise = smoothstep((state.t - 0.46) / (movement.slide.duration - 0.46));
  const weight = smoothstep(state.t / 0.085) * (1 - rise);
  blendPose(pose, {
    y: 0.245 - 0.035 * set,
    hx: 0.14 - 0.46 * set,
    hz: -0.13 - 0.22 * bank,
    hd: -0.08 + 0.21 * set,
    ty: 0.28 - 0.15 * bank,
    rt: -0.17 + 0.16 * bank,
    lsx: -0.93 + 0.22 * set,
    rsx: 0.18 + 0.17 * set,
    lsz: 0.52,
    rsz: -0.8 - 0.13 * bank,
    lex: -1.21,
    rex: -0.53,
    llx: -0.61 - 0.48 * set,
    llz: 0.17,
    lkx: 0.53 - 0.41 * set,
    rlx: -0.57 + 0.21 * set,
    rlz: -0.23,
    rkx: 1.48,
  }, weight);
}

function poseRoll(pose, state) {
  const { cancel, duration } = movement.roll;
  const turn = smoothstep((state.t - 0.025) / (cancel - 0.025));
  const tuck = smoothstep(state.t / 0.065) * (1 - smoothstep((state.t - 0.19) / (duration - 0.19)));
  pose.rollPitch = turn * Math.PI * 2;
  blendPose(pose, {
    y: 0.325 + Math.sin(Math.PI * turn) * 0.35,
    hx: 0.59,
    hz: -0.18,
    hd: 0.48,
    lsx: -1.23,
    rsx: -1.74,
    lex: -1.65,
    rex: -1.42,
    lsz: 0.22,
    rsz: -0.38,
    llx: -1.34,
    rlx: -1.53,
    llz: 0.11,
    rlz: -0.12,
    lkx: 2.01,
    rkx: 2.14,
  }, tuck);
}

const aerialPoses = {
  wings: {
    hx: -0.18, hd: 0.08, ty: 0.12,
    lsx: -0.08, rsx: 0.08, lsz: 1.38, rsz: -1.38, lex: -0.28, rex: -0.23,
    llx: -0.58, rlx: -0.32, llz: 0.21, rlz: -0.26, lkx: 1.1, rkx: 0.94,
  },
  dive: {
    hx: 1.08, hd: -0.52, ty: -0.32, rt: 0.18,
    lsx: -2.12, rsx: 0.68, lsz: 0.34, rsz: -0.4, lex: -0.19, rex: -0.84,
    llx: 0.62, rlx: 0.84, llz: 0.1, rlz: -0.15, lkx: 0.8, rkx: 1.24,
  },
  scissors: {
    hx: -0.52, hd: 0.32, ty: 0.49, rt: -0.41, hz: -0.26,
    lsx: 0.46, rsx: -1.28, lsz: 0.44, rsz: -0.62, lex: -0.42, rex: -0.58,
    llx: -1.42, rlx: 0.58, llz: 0.25, rlz: -0.28, lkx: 0.27, rkx: 0.83,
  },
  cross: {
    hx: 0.32, hd: -0.14, headYaw: 0.28, hz: -0.63, ty: -0.53, rt: 0.57,
    lsx: -1.82, rsx: 0.46, lsz: -0.36, rsz: -1.05, lex: -0.48, rex: -0.71,
    llx: -1.06, rlx: -0.44, llz: 0.38, rlz: -0.46, lkx: 1.52, rkx: 1.06,
  },
};

const mirroredCross = {
  hx: 0.32, hd: -0.14, headYaw: -0.28, hz: 0.63, ty: 0.53, rt: -0.57,
  lsx: 0.46, rsx: -1.82, lsz: 1.05, rsz: 0.36, lex: -0.71, rex: -0.48,
  llx: -0.44, rlx: -1.06, llz: 0.46, rlz: -0.38, lkx: 1.06, rkx: 1.52,
};

function poseAirTrick(pose, trick, chained) {
  const t = trick.elapsed / trickPoses[trick.kind].duration;
  const preparation = smoothstep(t / 0.19) * (1 - smoothstep((t - 0.19) / 0.27));
  const extension = smoothstep((t - 0.09) / 0.32) * (1 - smoothstep((t - 0.67) / 0.33));
  pose.hx += 0.25 * preparation;
  pose.lkx += 0.36 * preparation;
  pose.rkx += 0.36 * preparation;
  pose.lex -= 0.22 * preparation;
  pose.rex -= 0.22 * preparation;
  const target = trick.kind === 'cross' && trick.side < 0 ? mirroredCross : aerialPoses[trick.kind];
  blendPose(pose, target, extension);
  if(trick.kind==='dive'||trick.kind==='scissors'){
    pose.rollPitch=(trick.kind==='dive'?1:-1)*Math.PI*2*smoothstep(t);
    const tuck=smoothstep(t/.28)*(1-smoothstep((t-.56)/.36));
    pose.llx+=(-1.78-pose.llx)*tuck;pose.rlx+=(-1.59-pose.rlx)*tuck;
    pose.lkx+=(2.06-pose.lkx)*tuck;pose.rkx+=(1.87-pose.rkx)*tuck;
    pose.hx+=.42*tuck;pose.hd+=.26*tuck;
    pose.lsx-=.76*tuck;pose.rsx-=.76*tuck;
  }
  if (chained) {
    const side = trick.side || 1;
    pose.rt += side * .6 * extension;
    pose.hz -= side * .24 * extension;
    pose.lsz += .45 * extension;
    pose.rsz -= .45 * extension;
    pose.llz += .34 * extension;
    pose.rlz -= .34 * extension;
    pose.rkx += .38 * extension;
  }
}

export function enrichHeroPose(pose, state, clock, rig) {
  const speed = state.spd;
  if(state.mode==='atk'&&state.at){
    const a=state.at,t=state.t;
    const wind=smoothstep(t/(a.hs*.7))*(1-smoothstep((t-a.hs*.7)/(a.hs*.33)));
    const hit=smoothstep((t-a.hs*.56)/(a.hs*.52))*(1-smoothstep((t-a.he)/(a.dur-a.he)));
    if(a.finish){
      // Compress before the uppercut, then open the chest through impact.
      pose.y-=.087*wind;pose.hx+=.42*wind-.37*hit;
      pose.ty+=.74*wind-.71*hit;pose.rkx+=.81*wind;
      pose.rsx+=(-2.37-pose.rsx)*hit;pose.rex+=(-.19-pose.rex)*hit;
      pose.lsx+=.64*hit;pose.hd-=.28*hit;
    }else if(a.id==='furacao'){
      pose.ty+=.58*wind;pose.rsz-=1.21*hit;pose.lsz+=.83*hit;
      pose.llx-=.76*hit;pose.lkx+=.82*hit;
    }else if(a.id==='cometa'){
      pose.hx-=.52*hit;pose.hz+=.51*hit;pose.lsz+=.95*hit;
      pose.rlx+=(-1.73-pose.rlx)*hit;pose.rkx+=(.07-pose.rkx)*hit;
    }
  }
  if (state.mode === 'dodge') return poseDodge(pose, state);
  if (state.mode === 'slide') return poseSlide(pose, state);
  if (state.mode === 'roll') return poseRoll(pose, state);
  const quiet = state.mode === 'free' && !state.air && speed < 1.15;
  const run = state.mode === 'free' && !state.air && speed > 8.8;
  if (quiet) {
    const watch = Math.pow(Math.max(0, Math.sin(clock * 0.7 + 0.8)), 12);
    const glove = Math.pow(Math.max(0, Math.sin(clock * 0.51 + 2)), 14);
    pose.hd += Math.sin(clock * 0.93) * 0.105 + watch * 0.18;
    pose.ty += Math.sin(clock * 1.5) * 0.025 + watch * 0.16;
    pose.hz += Math.sin(clock * 0.57) * 0.035;
    pose.lsx -= glove * 0.48;
    pose.lex -= glove * 0.75;
    pose.lsz += glove * 0.23;
  }
  if (run) {
    const sprint = clamp((speed - 9) / 5, 0, 1);
    const stride = Math.sin(rig.ph);
    pose.hx += 0.27 * sprint;
    pose.hd -= 0.14 * sprint;
    pose.y += 0.024 * sprint * (1 - Math.abs(stride));
    pose.lsx += stride * 0.23 * sprint;
    pose.rsx -= stride * 0.23 * sprint;
    pose.ty += stride * 0.11 * sprint;
  }
  if (state.mode === 'free' && !state.air && state.brake > 2.5) {
    const brake = clamp(state.brake / 14, 0, 1);
    pose.hx -= 0.34 * brake;
    pose.y -= 0.059 * brake;
    pose.lsx -= 0.46 * brake;
    pose.rsx -= 0.48 * brake;
    pose.lkx += 0.23 * brake;
  }
  if (state.mode === 'free' && state.air && state.takeoff > 0) {
    const strong = clamp(state.takeoff / 0.28, 0, 1);
    if(state.gesture==='swing'){
      pose.lsx-=2.8*strong;pose.rsx-=2.33*strong;pose.hx-=.34*strong;
      pose.llx-=.88*strong;pose.rkx+=.81*strong;
    }else if(state.gesture==='spring'){
      pose.lsz+=1.29*strong;pose.rsz-=1.29*strong;pose.hd-=.27*strong;
      pose.llx-=.55*strong;pose.rlx-=.55*strong;pose.lkx+=.9*strong;pose.rkx+=.9*strong;
    }else if (state.gesture === 'wall-jump') {
      pose.ty += 0.62 * strong;
      pose.hz -= rig.side * 0.33 * strong;
      pose.lsx -= 1.0 * strong;
      pose.lsz += 0.6 * strong;
      pose.llx -= 0.37 * strong;
      pose.rkx += 0.42 * strong;
    } else if (state.gesture === 'double') {
      pose.ty += 0.77 * strong;
      pose.llx -= 0.56 * strong;
      pose.lkx += 0.27 * strong;
      pose.rsx -= 0.54 * strong;
    } else {
      pose.hx -= 0.18 * strong;
      pose.lsx -= 0.7 * strong;
      pose.rsx -= 0.58 * strong;
      pose.rlx -= 0.27 * strong;
    }
  }
  if (state.mode === 'free' && state.air && state.trick) poseAirTrick(pose, state.trick, state.chainedTrick);
  if (state.mode === 'free' && !state.air && state.landing > 0) {
    const brace = smoothstep(state.landing / 0.19) * (1 - .32 * clamp(speed / 16, 0, 1));
    pose.y -= 0.07 * brace;
    pose.hx += 0.36 * brace;
    pose.llx -= 0.32 * brace;
    pose.rlx -= 0.28 * brace;
    pose.lkx += 0.43 * brace;
    pose.rkx += 0.4 * brace;
  }
  if (state.mode === 'wall') {
    const pulse = Math.sin(rig.ph * 1.15);
    pose.hz += rig.side * 0.13;
    pose.hd += 0.08 * rig.side;
    pose.ty += pulse * 0.2;
    pose.lsx -= 0.27 * pulse;
    pose.rsx += 0.27 * pulse;
  }
}
