import type { ArenaLayout, Rail, Ramp } from './arena-layout';

type Structure = readonly [
  x: number,
  z: number,
  width: number,
  depth: number,
  top: number,
  zone: number,
  base?: number,
  hidden?: boolean,
];
type Course = {
  radius: number;
  structures: readonly Structure[];
  ramps: readonly Ramp[];
  rails: readonly Rail[];
};

export function expandParkour(
  layout: ArenaLayout,
  { radius, structures, ramps, rails }: Course,
): ArenaLayout {
  return {
    ...layout,
    radius,
    platforms: [
      ...layout.platforms,
      ...structures.map(([x, z, w, d, h, zone, base, hidden]) => ({
        x,
        z,
        w,
        d,
        h,
        zone,
        base,
        hidden,
        parkour: !hidden,
        surface: 'metal' as const,
      })),
    ],
    ramps: [...(layout.ramps ?? []), ...ramps],
    rails: [...(layout.rails ?? []), ...rails],
  };
}

export const foundryCourse: Course = {
  radius: 92,
  structures: [
    // Escada de carga. Parte do cais e termina no alto da ponte rolante.
    [31, 34, 6, 6, 1.8, 2],
    [37, 29, 5.4, 5.8, 3.5, 2],
    [43, 24, 5.4, 5.8, 5.2, 2],
    [49, 19.2, 5.4, 6, 7.05, 3],
    [53, 10.1, 8, 9, 9.2, 3, 3.1],
    [52, -1.7, 10, 11, 11.2, 6, 8.7],
    [46, -26, 8, 6.4, 1.1, 2],
    [57.3, 16.2, 1.15, 1.15, 15.9, 6, 0, true],
    [57.3, 33.8, 1.15, 1.15, 15.9, 6, 0, true],
    // Corredor paralelo para repetir corridas de parede e ganhar altura.
    [43.5, -42, 2, 23, 14, 5],
    [36.5, -42, 2, 23, 14, 5],
    [40, -54, 9, 3, 12.8, 5, 10.9],
    [30, -48, 6, 6, 2.2, 2],
    [25, -52, 5, 6, 3.8, 2],
  ],
  ramps: [{ x: 31, z: 42, w: 5, d: 10, low: 0, high: 1.8, axis: 'z' }],
  rails: [
    { start: [52, 11.32, -7.45], end: [46, 1.22, -25.4] },
    { start: [40, 12.93, -55.73], end: [29.8, 0.45, -63.5] },
  ],
};

export const depotCourse: Course = {
  radius: 90,
  structures: [
    // Pátio oeste, do cais para o teto do vagão e para as plataformas de drenagem.
    [-24, 21.5, 6.8, 7.5, 2.65, 3],
    [-29.5, 12.1, 2.85, 11.15, 2.88, 4, 0, true],
    [-34, 4.8, 7.2, 7.2, 4.4, 3],
    [-41, -3.15, 9, 8.4, 6.2, 3, 5.05],
    [-33, -31.5, 8, 8, 2.7, 3],
    [-39, -37.7, 6.8, 5, 4.25, 2],
    [-40, -45.7, 8, 8.4, 5.8, 3, 4.8],
    [-44.4, -11, 5.6, 3.8, 6.8, 4, 0, true],
    [-54, -22, 2.2, 24, 11, 5],
    [-47.3, -22, 2.2, 24, 11, 5],
  ],
  ramps: [
    { x: -24, z: 30.25, w: 4.8, d: 10, low: 0, high: 2.65, axis: 'z' },
    { x: -33, z: -22.5, w: 4.8, d: 10, low: 0, high: 2.7, axis: 'z' },
  ],
  rails: [
    { start: [-40, 6.32, -7.55], end: [-33, 2.82, -31.9] },
    { start: [-36.25, 5.92, -49.7], end: [-23, 0.5, -53.0] },
  ],
};

export const marketCourse: Course = {
  radius: 94,
  structures: [
    // A feira continua pelo alto. Cada telhado dá espaço para ganhar corrida.
    [-9.2, 37.7, 4.2, 6.3, 4.25, 3],
    [-15.7, 42.4, 6, 6.4, 5.45, 3],
    [-23.0, 44.2, 7.5, 6.2, 6.85, 4],
    [-30.5, 39.4, 7.1, 8.1, 8.2, 4],
    [-36.7, 31.45, 6.7, 7.4, 9.5, 3],
    [-41.5, 23.8, 10, 7.4, 10.55, 3, 9.03],
    [-45, 14, 8, 8.8, 11.8, 4],
    [-42.5, 3.7, 9.2, 8.6, 13.0, 4],
    [-36, -4.4, 7.5, 7.1, 14.15, 3, 12.7],
    [-45.75, 25.3, 0.35, 0.35, 14.35, 6, 10.55, true],
    [-37.25, 25.3, 0.35, 0.35, 14.35, 6, 10.55, true],
    [-45.75, 22.6, 0.35, 0.35, 14.35, 6, 10.55, true],
    [-37.25, 22.6, 0.35, 0.35, 14.35, 6, 10.55, true],
  ],
  ramps: [{ x: -9.2, z: 45, w: 4, d: 8.3, low: 0, high: 4.25, axis: 'z' }],
  rails: [
    { start: [-42, 10.67, 19.88], end: [-12, 5.22, 0.1] },
    { start: [-36, 14.27, -8.2], end: [-30, 0.5, -27.6] },
  ],
};

export const civicCourse: Course = {
  radius: 96,
  structures: [
    // Circuito técnico, com um corredor de manutenção paralelo às passarelas.
    [25, 27, 7.3, 8, 2.6, 2],
    [32.2, 20.8, 6.3, 6.8, 4.35, 3],
    [37.3, 13.5, 6.5, 7.1, 6.15, 3],
    [44.45, 7.4, 7.2, 8.8, 8.05, 3, 6.75],
    [44.5, -2, 9.6, 8.5, 9.75, 3, 8.55],
    [40, -12.5, 9.6, 9.0, 11.55, 6, 10.1],
    [33, -40, 8, 8, 4.8, 3],
    [27.8, -49.3, 6.8, 7.8, 2.6, 2],
    [53.5, -12.4, 5.4, 4, 11.5, 4, 0, true],
    [33.2, -4, 1.8, 26, 12.3, 5],
    [27.1, -4, 1.8, 26, 12.3, 5],
  ],
  ramps: [
    { x: 25, z: 36.5, w: 5.2, d: 11, low: 0, high: 2.6, axis: 'z' },
    { x: 28, z: -55.2, w: 4.4, d: 4.4, low: 0, high: 2.6, axis: 'z', reverse: true },
  ],
  rails: [
    { start: [40, 11.67, -17.22], end: [33, 4.92, -39.5] },
    { start: [44.2, 10.2, 2.45], end: [32.2, 4.81, 22.0] },
  ],
};
