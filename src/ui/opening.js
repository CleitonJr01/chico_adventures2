// The opening owns input only until the menu is ready.
export async function playOpening(volume) {
  const screen = document.getElementById('opening');
  const film = screen.querySelector('video');
  const listeners = new AbortController();
  const { signal } = listeners;
  film.volume = volume;
  // Extend the colours into unused space without cropping the lettering.
  const wideMargins = matchMedia('(max-aspect-ratio: 4/5), (min-aspect-ratio: 19/10)');
  const backdrop = document.createElement('canvas');
  backdrop.width = 32;
  backdrop.height = 18;
  backdrop.setAttribute('aria-hidden','true');
  const ctx = backdrop.getContext('2d');
  function extendFrame() {
    backdrop.hidden = !wideMargins.matches;
    if (!backdrop.hidden && ctx && film.readyState >= 2)
      ctx.drawImage(film,0,0,32,18);
  }
  screen.prepend(backdrop);
  extendFrame();
  wideMargins.addEventListener('change', extendFrame, { signal });
  film.addEventListener('timeupdate', extendFrame, { signal });
  let timer, frame;
  const finished = new Promise(resolve => {
    const end = () => resolve(false);
    const cancel = () => resolve(true);
    const watchdog = () => {
      clearTimeout(timer);
      timer = setTimeout(end, 7000);
    };
    watchdog();
    film.addEventListener('timeupdate', watchdog, { signal });
    film.addEventListener('ended', end, { signal });
    film.addEventListener('error', end, { signal });
    film.addEventListener('click', () => { film.muted = !film.muted; }, { signal });
    window.addEventListener('keydown', event => {
      if (event.repeat || !['Escape','Enter','Space'].includes(event.code)) return;
      event.preventDefault();
      cancel();
    }, { signal });
    function poll() {
      // Embedded pages may disallow gamepad access.
      let pads;
      try { pads = navigator.getGamepads?.(); } catch { return; }
      if (pads?.some(p => p?.buttons[9]?.pressed)) cancel();
      else if (pads) frame = requestAnimationFrame(poll);
    }
    poll();
    film.play().catch(async () => {
      if (signal.aborted) return;
      film.muted = true;
      try { await film.play(); } catch { end(); }
    });
  });
  const skipped = await finished;
  listeners.abort();
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  backdrop.remove();
  film.pause();
  screen.hidden = true;
  return skipped;
}
