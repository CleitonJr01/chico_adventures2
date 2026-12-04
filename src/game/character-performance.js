import { clamp } from '../engine/math';

export function enrichHeroPose(pose, state, clock, rig) {
  const speed = state.spd;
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
    if (state.gesture === 'wall-jump') {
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
  if (state.mode === 'free' && !state.air && state.landing > 0) {
    const brace = clamp(state.landing / 0.19, 0, 1);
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
