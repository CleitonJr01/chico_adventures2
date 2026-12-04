import { movement } from './movement';

const { charges, cooldown, rechargeTime } = movement.dash;

export function createDash(extra = 0) {
  const capacity = charges + extra;
  return { capacity, available: capacity, cooldown: 0, recharge: 0 };
}

type Dash = ReturnType<typeof createDash>;

export function canDash(dash: Dash) {
  return dash.available > 0 && dash.cooldown <= 0;
}

export function spendDash(dash: Dash) {
  if (!canDash(dash)) return false;
  dash.available--;
  dash.recharge = 0;
  dash.cooldown = cooldown;
  return true;
}

export function restoreDash(dash: Dash) {
  dash.available = Math.min(dash.available + 1, dash.capacity);
  dash.recharge = 0;
}

export function advanceDash(dash: Dash, dt: number, onFoot: boolean) {
  dash.cooldown = Math.max(0, dash.cooldown - dt);
  if (!onFoot || dash.available === dash.capacity) return;
  dash.recharge += dt;
  while (dash.recharge + Number.EPSILON >= rechargeTime && dash.available < dash.capacity) {
    dash.recharge = Math.max(0, dash.recharge - rechargeTime);
    dash.available++;
  }
  if (dash.available === dash.capacity) dash.recharge = 0;
}
