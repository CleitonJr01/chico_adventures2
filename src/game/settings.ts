import { retroDefaults } from '../engine/retro-config';

const KEY = 'chico.settings.v2';
const LEGACY_KEY = 'chico.settings.v1';

export function createSettings() {
  const values = {
    ...retroDefaults,
    sensitivity: 1,
    motion: 0.65,
    shake: 0.65,
    recenter: false,
    vibration: true,
    chicoNerd: false,
    population: 1,
    hints: true,
    adaptive: true,
  };
  try {
    const current = localStorage.getItem(KEY);
    const saved = JSON.parse(current ?? localStorage.getItem(LEGACY_KEY) ?? '{}') ?? {};
    const previousHD = saved.pixelArtVersion === undefined && saved.rays === true &&
      saved.crt === 0 && saved.pixels === false && saved.palette === false;
    if (previousHD || (saved.rays === undefined && saved.pixels === true &&
        ((saved.crt === 1 && saved.palette === true) ||
         (current === null && saved.crt === 0.28 && saved.palette === false)))) {
      // The previous default was persisted whenever any other option changed.
      Object.assign(saved, retroDefaults);
    }
    for (const key of ['crt', 'sensitivity', 'motion', 'shake', 'population'] as const) {
      const value = saved[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        const [low, high] = key === 'sensitivity' ? [0.4, 2.4] : [0, 1];
        values[key] = Math.max(low, Math.min(high, value));
      }
    }
    for (const key of ['rays', 'pixels', 'palette', 'hints', 'adaptive', 'recenter', 'vibration', 'chicoNerd'] as const) {
      if (typeof saved[key] === 'boolean') values[key] = saved[key];
    }
  } catch {
    /* Os padrões também funcionam sem armazenamento local. */
  }
  return {
    values,
    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify({...values,pixelArtVersion:1}));
      } catch {
        /* Preferências da sessão. */
      }
    },
  };
}
