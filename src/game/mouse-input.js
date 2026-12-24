// Lock belongs to gameplay, never to a held attack or a menu.
export function attachMouseInput(canvas, arena, enabled, pause, otherHeavyHeld) {
  const doc = canvas.ownerDocument;
  const win = doc.defaultView;
  let captured = false, pending = false, heavy = false;
  let wasEnabled = false;
  let lastMotion = -Infinity;

  function reset() {
    heavy = false;
    captured = false;
    lastMotion = -Infinity;
    arena.setMouseOrbit(false);
    if (doc.pointerLockElement === canvas) doc.exitPointerLock();
  }

  function capture() {
    if (!enabled() || pending || doc.pointerLockElement || !canvas.requestPointerLock) return;
    pending = true;
    try {
      canvas.requestPointerLock()?.catch(() => { pending = false; });
    } catch {
      pending = false;
    }
  }

  doc.addEventListener('pointerlockerror', () => { pending = false; });
  doc.addEventListener('pointerlockchange', () => {
    pending = false;
    if (doc.pointerLockElement === canvas) {
      if (enabled()) captured = true;
      else reset();
    } else if (captured) {
      reset();
      if (enabled()) pause();
    }
  });

  // A menu click or the key closing dialogue can supply browser activation.
  win.addEventListener('click', capture);
  win.addEventListener('keydown', event => {
    if (!event.repeat && event.code !== 'Escape') capture();
  });
  canvas.addEventListener('mousedown', event => {
    if (!enabled() || (event.button !== 0 && event.button !== 2)) return;
    event.preventDefault();
    capture();
    if (event.button === 0) arena.press('atk');
    else if (!heavy) {
      heavy = true;
      arena.press('heavy');
    }
  });
  win.addEventListener('mouseup', event => {
    if (event.button !== 2 || !heavy) return;
    heavy = false;
    if (enabled() && !otherHeavyHeld()) arena.release('heavy');
  }, true);
  win.addEventListener('contextmenu', event => {
    if (enabled()) event.preventDefault();
  }, true);
  canvas.addEventListener('mousemove', event => {
    if (!enabled() || !(event.movementX || event.movementY)) return;
    lastMotion = performance.now();
    arena.setMouseOrbit(true);
    arena.look(event.movementX, event.movementY);
  });

  return {
    reset,
    get heavyHeld() { return heavy; },
    update(now) {
      const playing = enabled();
      if (playing && !wasEnabled && win.navigator.userActivation?.isActive) capture();
      if (!playing && (captured || heavy || lastMotion !== -Infinity)) reset();
      wasEnabled = playing;
      // Restore target tracking when the player stops turning the camera.
      if (lastMotion !== -Infinity && now - lastMotion > 220) {
        lastMotion = -Infinity;
        arena.setMouseOrbit(false);
      }
    },
  };
}
