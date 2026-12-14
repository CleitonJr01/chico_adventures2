import type { Platform, Rail, Ramp } from './arena-layout';
import type { ChapterExpansion } from './chapter-expansion';
import type { Objective, Point } from './campaign';

type Roof = readonly [x: number, top: number, z: number, width?: number, depth?: number];

function roofs(route: readonly Roof[], zone: number): Platform[] {
  return route.map(([x, h, z, w = 8.4, d = 8.4]) => ({
    x,
    z,
    w,
    d,
    h,
    zone,
    parkour: true,
    surface: 'metal',
  }));
}

function arrive(
  title: string,
  hint: string,
  at: Point,
  checkpoint?: Objective['checkpoint'],
  respawnAt?: Point,
): Objective {
  return { type: 'visit', title, hint, at, radius: 2.8, checkpoint, respawnAt };
}

// Subestações do anel leste. O circuito da turbina chega pelo primeiro terraço.
const switchyardRoofs: Roof[] = [
  [48, 11.3, -21.5],
  [58, 11.7, -28],
  [68, 12.2, -34],
  [79, 12.8, -39],
  [91, 13.1, -45, 10, 9.8],
  [98, 12.1, -58],
  [106, 11.3, -69],
  [120, 10.7, -78, 10, 10],
];

// Do pátio da subestação, a rampa leva ao duto do anel norte. A ala do
// vertedouro desce gradualmente até a comporta que já existia perto do núcleo.
const reservoirRoofs: Roof[] = [
  [102, 3.1, -115, 8.6, 8.2],
  [92, 5.1, -117],
  [82, 7.0, -120],
  [80, 8.6, -130],
  [70, 9.4, -125],
  [59, 10.2, -124],
  [46, 11.4, -128, 10.6, 10],
  [34, 10.2, -124],
  [22, 9.3, -121],
  [10, 8.2, -122, 10, 9.6],
  [16, 8.6, -111],
  [23, 9.2, -100],
  [29, 9.7, -89],
  [36, 8.9, -81, 10, 9.6],
  [36, 7.9, -69],
  [33, 5.9, -60],
  [31, 4.1, -53.7, 7.6, 6.2],
];

// O aqueduto oeste obriga a sair do centro. As oficinas são cercadas por
// coberturas em duas alturas, com espaço embaixo para encadear combate e queda.
const aqueductRoofs: Roof[] = [
  [-44, 3.5, -25, 8.2, 8],
  [-50, 5.3, -15.8],
  [-52, 7.1, -29, 9.4, 8.8],
  [-61, 7.8, -34],
  [-73, 9.2, -41],
  [-87, 10.5, -47, 10.8, 9.2],
  [-99, 8.4, -45],
  [-111, 5.7, -43],
];

const serviceRoofs: Roof[] = [
  [-125, 3.6, -28, 8.8, 8.2],
  [-127, 5.4, -18.5],
  [-133, 7.1, -9.3],
  [-122, 8.7, -8, 10.2, 9.6],
  [-119, 9.8, 3],
  [-125, 10.9, 14],
  [-118, 12.0, 25],
  [-122, 13.1, 36, 10, 9.8],
  [-118, 14.3, 49],
  [-111, 15.3, 61],
  [-105, 16.3, 72],
  [-98, 17.1, 82, 10.8, 9.6],
  [-86, 16.2, 90],
  [-75, 15.3, 96],
  [-65, 14.5, 103],
  [-53, 13.4, 109, 10.4, 9.8],
  [-42, 12.5, 116],
  [-31, 11.7, 121],
  [-20, 11.0, 121],
  [-8, 10.3, 123, 10.2, 10],
  [-12, 9.1, 112],
  [-16, 7.9, 101],
  [-20, 6.8, 90],
  [-23, 5.9, 83],
  [-25, 5.0, 76, 9.6, 9],
];

// Duas ruas transversais e dois blocos de prédios secundários. São atalhos
// para voltar ao alto depois de cair e conectam a praça a áreas fora do anel.
const sideRoofs: Roof[] = [
  [35, 2.4, 61],
  [46, 4.2, 63],
  [57, 5.9, 66],
  [68, 7.5, 69],
  [79, 9, 74],
  [90, 10.2, 80],
  [101, 11.4, 86],
  [110, 12.5, 93, 11, 11],
  [71, 6.1, 83],
  [61, 4.3, 88],
  [51, 2.4, 92],
  [40, 2.4, 92],
  [-43, 2.6, -67],
  [-53, 4.3, -73],
  [-62, 5.9, -80],
  [-71, 7.7, -88],
  [-81, 9.1, -96],
  [-92, 10.4, -100, 11, 10],
  [-103, 9.2, -91],
  [-112, 7.6, -81],
  [-98, 8.7, -112],
  [-85, 7, -119],
  [-73, 5.2, -123],
  [-60, 3.5, -126],
  [-58, 2.5, 11],
  [-66, 4.1, 20],
  [-75, 5.7, 29],
  [-85, 7.3, 39],
  [-95, 9, 50],
  [-101, 10.7, 58],
  [-109, 12.4, 72],
  [56, 2.3, 14],
  [65, 3.9, 22],
  [76, 5.5, 29],
  [87, 7.2, 35],
  [98, 8.8, 40],
  [109, 10.3, 46],
  [119, 11.8, 51, 10, 10],
];

const facades: Roof[] = [
  [72, 18, -13, 13, 12],
  [92, 20, -22, 13, 15],
  [107, 24, -35, 13, 13],
  [124, 20, -54, 14, 12],
  [135, 17, -73, 11, 14],
  [131, 14, -90, 10, 12],
  [110, 18, -103, 11, 9],
  [120, 22, -106, 10, 9],
  [77, 19, -109, 13, 9],
  [61, 24, -142, 12, 10],
  [33, 18, -141, 11, 10],
  [-8, 19, -135, 12, 12],
  [-16, 15, -117, 14, 13],
  [3, 18, -104, 12, 10],
  [55, 19, -93, 11, 13],
  [56, 16, -74, 12, 10],
  [59, 15, -56, 13, 10],
  [-42, 16, -45, 13, 12],
  [-59, 15, -52, 13, 13],
  [-72, 19, -25, 10, 13],
  [-90, 17, -29, 13, 11],
  [-105, 19, -64, 11, 10],
  [-134, 17, -57, 11, 12],
  [-141, 18, -25, 11, 13],
  [-140, 18, 4, 13, 12],
  [-144, 20, 26, 13, 14],
  [-139, 20, 53, 10, 14],
  [-122, 23, 77, 15, 11],
  [-106, 25, 98, 12, 10],
  [-80, 23, 117, 11, 10],
  [-62, 21, 130, 12, 9],
  [-38, 21, 135, 12, 10],
  [-12, 19, 139, 12, 12],
  [14, 17, 126, 13, 10],
  [13, 14, 99, 13, 12],
  [11, 16, 77, 12, 14],
  [24, 15, 53, 11, 12],
  [49, 17, 103, 14, 11],
  [73, 18, 111, 12, 12],
  [95, 21, 108, 12, 11],
  [117, 17, 77, 11, 13],
  [139, 22, 43, 12, 13],
  [131, 17, 20, 13, 11],
  [112, 19, 20, 11, 10],
  [83, 15, 13, 12, 9],
  [-82, 18, -76, 11, 10],
  [-53, 21, -91, 11, 11],
  [-46, 20, -112, 13, 13],
  [-48, 17, 32, 14, 12],
  [-65, 14, 39, 11, 10],
  [-61, 18, 61, 13, 13],
  [-57, 18, 87, 15, 9],
  [-40, 18, 63, 12, 13],
];

function cityBlocks(): Platform[] {
  return facades.map(([x, h, z, w = 10, d = 10], index) => ({
    x,
    z,
    w,
    d,
    h,
    zone: index % 3 === 1 ? 5 : 1,
    surface: 'concreto',
  }));
}

const ramps: Ramp[] = [
  { x: 102, z: -105, w: 5.2, d: 12, low: 0, high: 3.1, axis: 'z' },
  { x: -33, z: -25, w: 14, d: 5, low: 0, high: 3.5, axis: 'x' },
  { x: -125, z: -38.1, w: 5.2, d: 12, low: 0, high: 3.6, axis: 'z', reverse: true },
  { x: 35, z: 70.5, w: 5, d: 11, low: 0, high: 2.4, axis: 'z' },
  { x: -43, z: -57.5, w: 4.8, d: 11, low: 0, high: 2.6, axis: 'z' },
  { x: -58, z: 1.4, w: 4.8, d: 11, low: 0, high: 2.5, axis: 'z', reverse: true },
  { x: 56, z: 4.8, w: 4.6, d: 10, low: 0, high: 2.3, axis: 'z', reverse: true },
];

const rails: Rail[] = [
  { start: [95.7, 13.3, -42.7], end: [124.3, 10.9, -76.5], sag: 0.52 },
  { start: [45.5, 11.61, -133.26], end: [10.4, 8.38, -126.45] },
  { start: [-91.8, 10.68, -50.1], end: [-116.4, 0.5, -52.9] },
  { start: [-94.2, 17.97, 78.1], end: [-62.1, 15.34, 100.65], sag: 0.58 },
  { start: [-3.7, 10.49, 119], end: [-19, 6.96, 91.2] },
  { start: [105.1, 12.69, 95], end: [81.1, 7.5, 97] },
];

const platforms = [
  ...roofs(switchyardRoofs, 3),
  ...roofs(reservoirRoofs, 6),
  ...roofs(aqueductRoofs, 4),
  ...roofs(serviceRoofs, 3),
  ...roofs(sideRoofs, 2),
  ...cityBlocks(),
];

export const pracaExpansion = {
  radius: 168,
  platforms,
  ramps,
  rails,
  signs: [
    [49, 13.2, -18.1, 7.6, 'ANEL LESTE', 'SUBESTAÇÕES E BARRAGENS', '#aadcff'],
    [93, 15.15, -41.15, 8.2, 'LINHA DE ALTA', 'CORRIMÃO PARA A BACIA', '#a9dfff'],
    [113.7, 4.3, -110.1, 7.8, 'PÁTIO DAS BOMBAS', 'SUBA PELA RAMPA A OESTE', '#a9dfff'],
    [46, 13.8, -123.3, 7.5, 'ADUTORA NORTE', 'SIGA PELAS COBERTURAS', '#a9dfff'],
    [35, 11.4, -77, 8, 'VERTEDOURO', 'DESCIDA PARA O NÚCLEO', '#a9dfff'],
    [-44.7, 5.9, -21.8, 7.1, 'AQUEDUTO OESTE', 'OFICINAS PELO ALTO', '#ffd3a0'],
    [-87, 12.7, -42.9, 7.8, 'OFICINAS DO ANEL', 'CORRIMÃO ATÉ O PÁTIO', '#ffd3a0'],
    [-125, 5.8, -25.05, 7.5, 'BAIRRO DE SERVIÇO', 'COBERTURAS DO SUL', '#ffd3a0'],
    [-98, 19.55, 86.5, 7.8, 'CAIXA DE DISTRIBUIÇÃO', 'SUL: SIGA AS MARCAS NO TELHADO', '#ffd3a0'],
    [-8, 12.65, 127.4, 7.5, 'RONDA DO SUL', 'VOLTAR PARA A PRAÇA', '#ffd3a0'],
    [53, 6.65, 92.8, 7.7, 'HORTAS TÉCNICAS', 'VIELAS DE MANUTENÇÃO', '#a2dcba'],
    [-61.5, 8.6, -76.2, 7.7, 'ARQUIVO DE SETOR', 'TERRAÇOS DO NOROESTE', '#a9dfff'],
  ],
  beforeYard: [
    arrive(
      'Suba aos terraços da turbina',
      'Volte pela saída sul, contorne as fachadas pelo lado leste e suba a rampa externa. Siga as marcas nos terraços até a turbina.',
      [40, 11.55, -12.5],
    ),
    arrive(
      'Atravesse a linha de alta tensão',
      'Pule do terraço da turbina para os prédios do anel leste. Use a borda pintada para alinhar o salto.',
      [91, 13.1, -45],
    ),
    arrive(
      'Alcance a comporta leste',
      'O trilho à direita encurta o caminho para a comporta. Os telhados mais baixos fazem o mesmo percurso.',
      [120, 10.7, -78],
      'outer-1',
      [118.7, 10.7, -76.5],
    ),
    {
      title: 'Elimine a patrulha das bombas',
      hint: 'Desça ao pátio. Use a esquiva na investida e devolva os tiros quando abrir espaço.',
      type: 'encounter',
      at: [114, 0, -96],
      respawnAt: [115, 0, -91],
      roster: [
        { kind: 'elite', x: 113, z: -98 },
        { kind: 'gunner', x: 121, z: -97 },
        { kind: 'beetle', x: 118, z: -100 },
        { kind: 'assassin', x: 109, z: -96 },
      ],
    },
    arrive(
      'Suba ao reservatório norte',
      'Procure a rampa para noroeste, suba aos telhados de serviço e acompanhe o desnível até o reservatório.',
      [80, 8.6, -130],
    ),
    arrive(
      'Passe pelo duto suspenso',
      'Siga pelo alto. O desnível entre as coberturas fica maior à medida que se aproxima do duto.',
      [46, 11.4, -128],
    ),
    arrive(
      'Atravesse o corredor da adutora',
      'Deslize no trilho da borda norte ou salte pelas coberturas à esquerda para chegar ao último terraço da adutora.',
      [10, 8.2, -122],
    ),
    arrive(
      'Siga as marcas do vertedouro',
      'Vire rumo à praça e suba pelas coberturas do vertedouro. Use salto duplo nas aberturas mais largas.',
      [36, 8.9, -81],
    ),
    arrive(
      'Desça pela comporta do núcleo',
      'Desça pelas três plataformas de serviço. Da comporta, entre novamente pela lateral do complexo.',
      [27.8, 2.6, -49.3],
    ),
  ],
  afterYard: [
    arrive(
      'Alcance o aqueduto oeste',
      'Saia por trás da ala oeste. A rampa entre a praça e as oficinas dá início às escadas do aqueduto.',
      [-52, 7.1, -29],
    ),
    arrive(
      'Cruze os telhados das oficinas',
      'Acelere em cada cobertura antes de saltar. A faixa dourada leva à entrada do pátio.',
      [-87, 10.5, -47],
      'outer-2',
      [-85.3, 10.5, -45.2],
    ),
    {
      title: 'Limpe o pátio das oficinas',
      hint: 'Desça pelo trilho. Use o espaço aberto para separar o Brutamontes dos dois atiradores.',
      type: 'encounter',
      at: [-119, 0, -50],
      respawnAt: [-116, 0, -48],
      roster: [
        { kind: 'brute', x: -123, z: -53 },
        { kind: 'gecko', x: -113, z: -54 },
        { kind: 'gunner', x: -128, z: -45 },
        { kind: 'gunner', x: -118, z: -56 },
        { kind: 'assassin', x: -115, z: -48 },
      ],
    },
    arrive(
      'Suba ao bairro de serviço',
      'Deixe o pátio pela sua ponta sul. A subida larga leva às passarelas das oficinas altas.',
      [-122, 8.7, -8],
    ),
    arrive(
      'Avance pelos terraços da ronda',
      'Cruze os terraços alinhados. Alterne corrida e salto para vencer as aberturas diagonais.',
      [-122, 13.1, 36],
    ),
    arrive(
      'Chegue à caixa de distribuição',
      'Ganhe altura passando de cobertura em cobertura. A caixa fica no topo do prédio mais alto da curva.',
      [-98, 17.1, 82],
    ),
    arrive(
      'Atravesse a curva das coberturas',
      'Desça pelo corrimão ou siga pela borda dos telhados. Recupere o dash em terreno firme antes de saltar novamente.',
      [-53, 13.4, 109],
    ),
    arrive(
      'Complete a ronda sul',
      'Continue pelo alto até a placa na última cobertura. Tome impulso nos trechos mais largos.',
      [-8, 10.3, 123],
    ),
    arrive(
      'Volte pelo viaduto da praça',
      'Vire para a praça e desça pelos degraus do viaduto. O caminho de volta ao terminal fica na rua central.',
      [-25, 5.0, 76],
    ),
  ],
} satisfies ChapterExpansion;
