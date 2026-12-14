import type { Platform, Rail, Ramp } from './arena-layout';
import type { Objective, Point } from './campaign';
import type { ChapterExpansion } from './chapter-expansion';
import type { EnemySpawn } from './enemy-archetypes';

type Deck = readonly [x: number, y: number, z: number, width: number, depth: number, bridge?: boolean];

function deck([x, h, z, w, d, bridge]: Deck): Platform {
  return { x, z, w, d, h, base: bridge ? h - 0.95 : 0, zone: bridge ? 3 : 4, surface: 'metal', parkour: true };
}

function ramp(start: Point, end: Point, width: number): Ramp {
  const [x, low, z] = start;
  const [endX, high, endZ] = end;
  const axis = x === endX ? 'z' : 'x';
  return {
    x: (x + endX) / 2,
    z: (z + endZ) / 2,
    w: axis === 'x' ? Math.abs(x - endX) : width,
    d: axis === 'z' ? Math.abs(z - endZ) : width,
    axis,
    reverse: axis === 'z' ? endZ > z : endX > x,
    low,
    high,
  };
}

// Both loops depart from the original station through its street-level service roads.
const eastViaduct: Deck[] = [
  [39, 3.2, 10.3, 12, 11],
  [52, 4.7, 10.3, 10, 10],
  [65, 6.25, 10.3, 11, 10],
  [80, 7.9, 10.3, 12, 12, true],
  [95, 9.5, 10.3, 12, 11],
  [109, 10.8, 10.3, 12, 12],
  [109, 11.8, 25, 11, 12, true],
  [109, 11.8, 40.5, 13, 13],
];

const eastEmbankment: Deck[] = [
  [129, 3.2, 46, 12, 12],
  [129, 4.7, 31, 12, 12],
  [129, 6.2, 16, 14, 12, true],
  [129, 7.7, 1, 12, 12],
  [129, 9.2, -13, 11, 11, true],
  [129, 10.7, -27, 12, 12],
  [129, 12.2, -42, 13, 13],
  [113, 12.2, -42, 12, 10, true],
  [97.5, 10.8, -42, 13, 12],
];

const westReservoir: Deck[] = [
  [-45, 4.2, 21.5, 10, 10],
  [-59, 5.8, 21.5, 11, 10],
  [-74, 7.35, 21.5, 12, 12, true],
  [-89, 8.9, 21.5, 12, 11],
  [-104, 10.5, 21.5, 12, 12],
  [-120, 11.8, 21.5, 14, 13],
  [-120, 11.8, 37, 12, 12, true],
  [-120, 11.8, 53, 13, 14],
];

const westEscarpment: Deck[] = [
  [-139, 3.2, 34, 11, 12],
  [-139, 4.7, 18, 12, 13],
  [-139, 6.2, 3, 14, 12, true],
  [-139, 7.7, -13, 11, 13],
  [-139, 9.2, -28, 11, 12, true],
  [-139, 10.7, -44, 13, 13],
  [-139, 12.2, -60, 14, 13],
  [-122, 12.2, -60, 13, 11, true],
  [-106, 11.6, -60, 12, 12],
  [-90.5, 10.8, -60, 13, 12],
];

const northCrossing: Deck[] = [
  [-27.5, 3.25, -63, 12, 10],
  [-13.5, 4.8, -63, 11, 11, true],
  [0, 6.35, -63, 11, 12],
  [0, 8.1, -50, 10, 11, true],
];

const recoveryDecks: Deck[] = [
  [65, 4.65, 17.8, 5.4, 5],
  [138.5, 4.65, 19, 5, 5],
  [-132.25, 6, -8, 2.5, 5],
];

// Supplemental façades, open secondary roof courts, and alley walls. Keep the
// return avenues at z=-27 and z=-9 and the rail run-outs free of buildings.
const buildings: readonly (readonly [number, number, number, number, number, number])[] = [
  [27, 26, 13, 11, 9, 1], [43, 29, 14, 14, 14, 0], [56, 27, 10, 14, 12, 1],
  [79, 28, 14, 13, 17, 1], [95, 28, 11, 13, 9, 4], [27, 44, 14, 15, 11, 4],
  [47, 48, 18, 14, 15, 1], [70, 50, 19, 15, 21, 0], [91, 47, 13, 17, 11, 1],
  [28, 62, 15, 12, 14, 1], [62, 70, 16, 15, 16, 1], [86, 68, 17, 15, 11, 4],
  [95, 82, 8, 10, 10, 1], [122.5, 81, 7, 10, 8.6, 0], [106, 90.5, 15, 8, 10, 4],
  [147, 53, 9, 14, 13, 5], [149, 34, 11, 13, 19, 1], [149, 8, 10, 15, 15, 5],
  [149, -10, 10, 14, 16, 0], [148, -30, 10, 15, 20, 1], [145, -48, 12, 13, 16, 5],
  [109, -62, 18, 16, 14, 1], [125, -66, 10, 17, 17, 5], [86, -65, 17, 18, 16, 0],
  [64, -63, 17, 17, 20, 1], [44, -66, 14, 17, 10, 1], [24, -67, 15, 15, 13, 5],
  [31, -43, 14, 12, 9, 4], [57, -51, 14, 8, 8, 0], [63, -12, 16, 17, 17, 1],
  [82, -14, 13, 15, 11, 0], [100, -11, 15, 15, 15, 1], [112, -25, 9, 9, 12, 4],
  [-33, 44, 14, 12, 11, 1], [-49, 46, 16, 14, 15, 0], [-70, 45, 15, 15, 10, 4],
  [-92, 40, 16, 15, 15, 1], [-105, 48, 8, 16, 10, 4], [-21, 60, 17, 14, 15, 1],
  [-42, 64, 15, 14, 17, 0], [-63, 70, 19, 17, 15, 1], [-88, 69, 18, 14, 18, 1],
  [-101, 82, 9, 12, 10, 4], [-131, 76, 7, 12, 10, 4], [-118, 91, 13, 8, 12, 1],
  [-153, 38, 8, 19, 17, 5], [-152, 15, 10, 16, 14, 0], [-155, -8, 8, 20, 16, 5],
  [-153, -32, 10, 15, 18, 1], [-149, -51, 8, 13, 13, 5], [-134, -78, 13, 15, 11, 1],
  [-114, -82, 15, 16, 18, 1], [-94, -85, 14, 13, 14, 0], [-75, -80, 16, 13, 11, 0],
  [-56, -83, 15, 15, 15, 1], [-34, -82, 16, 14, 13, 4], [-14, -83, 15, 17, 18, 1],
  [-18, -51, 12, 9, 11, 1], [-67, -44, 14, 15, 14, 0], [-84, -41, 15, 16, 18, 1],
  [-103, -37, 15, 13, 12, 4], [-123, -29, 13, 13, 16, 1], [-111, -4, 13, 16, 14, 5],
  [-96, -2, 15, 15, 16, 1], [-76, 1, 15, 12, 11, 4], [-58, 4, 11, 11, 10, 1],
];

const rails: Rail[] = [
  { start: [109, 11.94, 47.2], end: [109, 0.9, 69.4] },
  { start: [90.75, 10.94, -42], end: [65.5, 1.1, -42], sag: 0.65 },
  { start: [-120, 11.94, 60.2], end: [-120, 0.9, 73.6] },
  { start: [-83.8, 11.06, -60], end: [-58.9, 1.22, -60], sag: 0.66 },
  { start: [0, 8.24, -44.3], end: [0, 0.95, -23.6] },
];

function visit(title: string, hint: string, at: Point, checkpoint?: 'outer-1' | 'outer-2'): Objective {
  return { title, hint, at, type: 'visit', radius: 2.8, ...(checkpoint && { checkpoint, respawnAt: at }) };
}

function fight(title: string, hint: string, at: Point, respawnAt: Point, roster: EnemySpawn[]): Objective {
  return { title, hint, at, respawnAt, type: 'encounter', radius: 3.8, roster };
}

export const metroExpansion = {
  radius: 168,
  platforms: [
    ...eastViaduct.map(deck),
    ...eastEmbankment.map(deck),
    ...westReservoir.map(deck),
    ...westEscarpment.map(deck),
    ...northCrossing.map(deck),
    ...recoveryDecks.map(deck),
    ...buildings.map(([x, z, w, d, h, zone]) => ({ x, z, w, d, h, zone, surface: 'concreto' as const })),
  ],
  ramps: [
    ramp([23, 0, 10.3], [33, 3.2, 10.3], 5.5),
    ramp([129, 0, 65], [129, 3.2, 52], 5.8),
    ramp([-27.4, 2.65, 21.5], [-40, 4.2, 21.5], 5.8),
    ramp([-139, 0, 55], [-139, 3.2, 40], 6),
    ramp([-46, 0, -63], [-33.5, 3.25, -63], 6),
    // Recovery chutes let a missed landing be retried locally.
    ramp([65, 0, 32], [65, 4.65, 20.3], 5.1),
    ramp([154, 0, 19], [141, 4.65, 19], 4.3),
    ramp([-74, 0, 7], [-74, 5.6, 15.5], 4.8),
    ramp([-120, 0, -8], [-131, 6, -8], 4.4),
  ],
  rails,
  signs: [
    [39, 2.42, 15.83, 9.5, 'LINHA LESTE', 'DESVIO ELEVADO / TERMINAL DE CARGA', '#70d7cb'],
    [109, 10.9, 47.15, 8, 'PÁTIO ORIENTAL', 'TRILHO PARA A VIA DE CARGA', '#d4e8a0'],
    [129, 5.56, 22.19, 9.2, 'SINAL LESTE', 'ATALHO ACIMA DO ATERRO', '#70d7cb'],
    [-45, 3.35, 26.65, 8.4, 'LINHA OESTE', 'RESERVATÓRIOS EXTERNOS', '#84f0ce'],
    [-120, 10.9, 60.22, 8.4, 'BACIA 04', 'GRIND / DESCARGA DE EMERGÊNCIA', '#b3efab'],
    [-139, 5.56, 9.2, 8.4, 'SINAL DE DRENAGEM', 'DIQUE OESTE / SAÍDA NORTE', '#84f0ce'],
    [0, 7.85, -44.35, 8.5, 'LINHA DE RETORNO', 'TRILHO PARA O QUADRO DAS BOMBAS', '#b3efab'],
  ],
  beforeYard: [
    visit('Saia pela via de serviço leste', 'Desça ao nível da rua e vire à direita no vão entre os galpões. A rampa externa começa do outro lado.', [23, 0, 10.3]),
    visit('Atravesse os telhados da linha leste', 'Suba a rampa e ganhe altura saltando de depósito em depósito. Mire na faixa clara no topo.', [65, 6.25, 10.3]),
    visit('Alcance o viaduto de carga', 'Siga pelos vãos do viaduto e vire ao sul no último telhado. O corrimão desce ao pátio.', [109, 11.8, 40.5]),
    fight('Limpe o pátio oriental', 'Desça de grind. Os atiradores cobrem as laterais e a Assassina avança pelo meio.', [109, 0, 77], [109, 0, 70.7], [
      { kind: 'wisp', x: 100, z: 78 }, { kind: 'gunner', x: 117.5, z: 77 },
      { kind: 'guard', x: 105, z: 84 }, { kind: 'assassin', x: 115, z: 81 },
    ]),
    visit('Religue o sinal do aterro', 'A rampa atrás do pátio sobe a fileira de torres do lado leste. Cruze os telhados até o painel.', [129, 6.2, 16], 'outer-1'),
    visit('Contorne o paredão leste', 'Vença as passarelas elevadas rumo ao norte, no sentido contrário ao do primeiro viaduto.', [129, 12.2, -42]),
    visit('Pegue o desvio das oficinas', 'Vire à esquerda sobre o galpão. O corrimão desce para a avenida de retorno.', [97.5, 10.8, -42]),
    visit('Encontre a avenida de retorno', 'Desça do trilho, contorne pelo sul a primeira oficina e siga a avenida por fora da estação.', [26, 0, -11]),
    visit('Volte pela entrada de manutenção', 'Dê a volta pelo vão leste por onde saiu. Atravesse de volta para alcançar a sala central.', [21, 0, 10.3]),
  ],
  afterYard: [
    visit('Suba pela rampa do depósito oeste', 'Volte pelo corredor em direção à entrada e contorne a estação pelo sul. A rampa oeste começa atrás dos galpões.', [-24, 2.65, 21.5]),
    visit('Cruze os reservatórios', 'Suba a passarela e salte entre os telhados da linha oeste até o reservatório central.', [-74, 7.35, 21.5]),
    visit('Chegue à borda da bacia de descarga', 'Passe por cima das quatro caixas-d’água e vire ao sul no último reservatório.', [-120, 11.8, 53]),
    fight('Retome a bacia de descarga', 'Desça pelo corrimão. Use o movimento para separar a Elite do Brutamontes e dos atiradores.', [-117, 0, 79], [-117, 0, 73.6], [
      { kind: 'elite', x: -118, z: 84 }, { kind: 'brute', x: -121, z: 80 },
      { kind: 'gecko', x: -125, z: 83 }, { kind: 'gunner', x: -109, z: 84 },
      { kind: 'gunner', x: -126, z: 89 },
    ]),
    visit('Acione o sinal de drenagem', 'A rampa externa fica ao norte da bacia, junto ao paredão oeste. Suba pelo dique para alcançar o sinal.', [-139, 6.2, 3], 'outer-2'),
    visit('Domine o topo do dique oeste', 'Mantenha o ritmo entre as torres de drenagem. O terraço maior faz a curva ao norte.', [-139, 12.2, -60]),
    visit('Desça pelo desvio norte', 'Vire para dentro do bairro e prepare o Ctrl junto ao corrimão inclinado no último telhado.', [-90.5, 10.8, -60]),
    visit('Cruze a linha que passa sobre a estação', 'Desça do trilho. Pegue a segunda subida no fim da avenida e salte até a linha central.', [0, 6.35, -63]),
    visit('Atravesse o pórtico das bombas', 'Salte para o pórtico mais alto. O trilho na outra ponta termina ao lado do quadro das bombas.', [0, 8.1, -50]),
  ],
} satisfies ChapterExpansion;
