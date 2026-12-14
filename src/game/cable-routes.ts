import type { Rail } from './arena-layout';

// Entradas na borda dos telhados baixos, perto do primeiro encontro de cada arena.
export const cableRoutes: Record<string, readonly Rail[]> = {
  sinal: [
    { start: [-8.4, 4.03, 8.6], end: [6, 1.83, 14], sag: 0.45 },
    { start: [-5.15, 8.53, 35], end: [5.15, 8.53, 35], sag: 0.68 },
  ],
  metro: [{ start: [-6.35, 2.68, 28.8], end: [6.08, 3.25, 17.9], sag: 0.66 }],
  feira: [{ start: [4.65, 4.12, 31.6], end: [7.9, 5.67, 26.25], sag: 0.42 }],
  praca: [{ start: [-5.72, 2.65, 35.4], end: [5.72, 2.65, 35.4], sag: 0.66 }],
};
