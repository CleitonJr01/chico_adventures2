import type { ArenaLayout, Platform } from './arena-layout';
import { checkpoints, district } from './district';
import type { EnemySpawn, EnemyKind } from './enemy-archetypes';
import { civicCourse, depotCourse, expandParkour, marketCourse } from './parkour-layouts';
import type { CheckpointPoint } from './progress';
import { extendChapter } from './chapter-expansion';
import { sinalExpansion } from './sinal-expanded';
import { metroExpansion } from './metros-expanded';
import { feiraExpansion } from './feira-expanded';
import { pracaExpansion } from './praca-expanded';
import { cityGuide, createPlannedCity } from './planned-city';

export type Point = readonly [number, number, number];
export interface Guide {
  id: string;
  name: string;
  role: string;
  model: 'lia' | 'nox' | 'dora';
  point: Point;
  request: string;
  reminder: string;
  answer: string;
  reward: number;
}
export interface ChapterArt {
  sky: [string, string, string, string];
  fog: number;
  light: number;
  fill: number;
  sign: [number, number, number, number, string, string, string][];
  landmark: { kind: 'crane' | 'pumps' | 'pavilion' | 'turbine'; at: Point; accent: number };
  props: {
    kind: 'train' | 'duct' | 'stall' | 'transformer' | 'planter' | 'arch' | 'reactor';
    at: Point;
    yaw?: number;
  }[];
}
export interface Objective {
  title: string;
  hint: string;
  type: 'visit' | 'encounter' | 'boss' | 'exit';
  at: Point;
  roster?: EnemySpawn[];
  checkpoint?: CheckpointPoint;
  respawnAt?: Point;
  radius?: number;
}
export interface Chapter {
  id: string;
  name: string;
  subtitle: string;
  layout: ArenaLayout;
  objectives: Objective[];
  secret: Point;
  secretName: string;
  guide: Guide;
  art?: ChapterArt;
}

function visit(title: string, hint: string, at: Point, radius = 1.65, checkpoint?: 'antenna'): Objective {
  return { title, hint, at, radius, checkpoint, type: 'visit' };
}
function mob(kind: EnemyKind, x: number, z: number): EnemySpawn {
  return { kind, x, z };
}
function fight(title: string, hint: string, at: Point, roster: EnemySpawn[]): Objective {
  return { title, hint, at, roster, checkpoint: 'yard', type: 'encounter' };
}
function boss(title: string, hint: string, at: Point, spawn: EnemySpawn): Objective {
  return { title, hint, at, roster: [spawn], type: 'boss' };
}
function exit(title: string, at: Point, hint = 'Toque o terminal para concluir esta fase.'): Objective {
  return { title, hint, at, type: 'exit' };
}

type Block = [x: number, z: number, w: number, d: number, h: number, zone: number, base?: number];
function buildLayout(playerSpawn: Point, blocks: Block[], extras: Partial<ArenaLayout>): ArenaLayout {
  return {
    radius: 53,
    playerSpawn,
    enemySpawns: [],
    jumpPads: [],
    platforms: blocks.map(([x, z, w, d, h, zone, base]): Platform => ({
      x,
      z,
      w,
      d,
      h,
      zone,
      base,
      hidden: x === -10.5 && z === 2.6,
      surface: zone === 2 || zone === 3 || zone === 4 ? 'metal' : 'concreto',
    })),
    ...extras,
  };
}

const drowned = buildLayout(
  [0, 0, 33],
  [
    [-13, 21, 6, 19, 7, 1],
    [13, 21, 6, 19, 7, 1],
    [-13, -4, 6, 25, 8, 1],
    [13, -4, 6, 25, 8, 1],
    [-16, -23, 7, 13, 10, 0],
    [16, -23, 7, 13, 10, 0],
    [-19, -39, 8, 12, 10, 1],
    [19, -39, 8, 12, 10, 1],
    [-2.5, 22, 4, 3, 1.15, 2],
    [7, 16, 4, 6, 2.7, 3],
    [7, 6, 4.6, 8, 3.4, 3],
    [6, -4, 5, 5, 3.4, 3, 2.4],
    [-7, 9, 4, 11, 2.4, 4],
    [-8, -4, 3.6, 5, 2.9, 4],
    [-8, -13, 4, 5, 1.1, 2],
    [7, -15, 3, 4, 2.8, 3],
    [-13, -33, 4, 18, 5.7, 4],
    [13, -33, 4, 18, 5.7, 4],
    [-8.8, -35, 3, 4, 1.7, 3],
    [8.8, -35, 3, 4, 1.7, 3],
    [-7, -48, 9, 3, 4.5, 5],
    [7, -48, 9, 3, 4.5, 5],
    [0, -50, 12, 2, 7, 5],
    [-7, 29, 4, 2, 2.1, 2],
    [-10.5, 2.6, 2.8, 11.15, 2.88, 4],
    [0, 14, 19, 9, 7.1, 1, 6.2],
    [0, -12, 20, 7, 10, 1, 8.8],
  ],
  {
    ramps: [{ x: -7, z: 17, w: 4, d: 7, low: 0, high: 2.4, axis: 'z' }],
    rails: [
      { start: [7, 3.5, 7], end: [-1.5, 1.1, -13] },
      { start: [-7, 2.52, 10], end: [-7, 2.52, 1] },
    ],
    jumpPads: [
      { x: 3, z: 13, power: 19 },
      { x: -8, z: -30, power: 16 },
    ],
  },
);

const rooftops = buildLayout(
  [0, 3, 34],
  [
    [0, 34, 13, 9, 3, 2],
    [-10, 26, 8, 6, 3.6, 0],
    [8, 25, 6, 6, 4.5, 3],
    [8, 14, 7, 7, 6.15, 4],
    [9, 5, 9, 8, 6, 3],
    [1, 8, 8, 9, 4, 2],
    [-9, 10, 6, 9, 4.1, 4],
    [-12, -1, 7, 7, 5.1, 3],
    [-6, -8, 5, 4, 3.4, 2],
    [10, -10, 3, 7, 4.1, 4],
    [0, -18, 7, 3, 3.7, 2],
    [-14, -11, 6, 14, 10, 1],
    [15, -13, 7, 15, 11, 1],
    [-14, 30, 5, 13, 11, 1],
    [16, 23, 5, 14, 15, 1],
    [-14, -32, 5, 22, 8.5, 4],
    [14, -32, 5, 22, 8.5, 4],
    [-8, -32, 3, 4, 2.7, 3],
    [8, -38, 4, 4, 3.3, 3],
    [-6, -48, 8, 4, 7, 5],
    [6, -48, 8, 4, 7, 5],
    [0, -50, 10, 3, 11, 5],
    [-24, -13, 9, 12, 15, 1],
    [24, -17, 8, 10, 16, 1],
  ],
  {
    rails: [
      { start: [8, 4.62, 24], end: [8, 8.65, 9] },
      { start: [8, 6.24, 4], end: [-3, 0.72, -14] },
      { start: [-10, 5.28, 0], end: [-6, 3.56, -8] },
    ],
    ramps: [
      { x: 0, z: 25, w: 4, d: 9, low: 0, high: 3, axis: 'z', reverse: true },
      { x: -9, z: 17, w: 4, d: 7, low: 0, high: 4.1, axis: 'z' },
    ],
    jumpPads: [
      { x: 4, z: 20, power: 22.3 },
      { x: -12, z: 7, power: 22 },
      { x: 4, z: -33, power: 17 },
    ],
  },
);

const plaza = buildLayout(
  [0, 0, 35],
  [
    [-13, 30, 7, 13, 9, 0],
    [13, 30, 7, 13, 9, 0],
    [-17, 12, 8, 17, 12, 1],
    [16, 12, 8, 17, 12, 1],
    [-7, 20, 5, 5, 1.35, 2],
    [7, 19, 5, 6, 1.35, 2],
    [7, 7, 6, 8, 4.45, 3],
    [-8, 8, 5, 8, 4.45, 3],
    [0, 8, 9, 3, 4.45, 3, 3.28],
    [-8, 0, 5, 5, 4.45, 3, 3.25],
    [6, 0, 5, 5, 4.45, 3, 3.25],
    [-13, -9, 4.3, 16, 7, 1],
    [13, -9, 4.3, 16, 7, 1],
    [-9, -16, 4, 4, 2.1, 2],
    [9, -16, 4, 4, 2.6, 2],
    [-14, -33, 6, 22, 9, 4],
    [14, -33, 6, 22, 9, 4],
    [-8, -36, 3.5, 3, 1.9, 3],
    [8, -29, 3.5, 3, 1.9, 3],
    [-8, -47, 7, 4, 7, 5],
    [8, -47, 7, 4, 7, 5],
    [0, -50, 14, 3, 15, 5],
    [-22, 0, 6, 40, 12, 1],
    [22, 0, 6, 40, 12, 1],
    [-23, -36, 7, 12, 17, 1],
    [23, -36, 7, 12, 17, 1],
    [-6, 36, 2, 4, 2.1, 5],
    [6, 36, 2, 4, 2.1, 5],
  ],
  {
    ramps: [
      { x: 7, z: 14, w: 4, d: 7, low: 1.35, high: 4.45, axis: 'z' },
      { x: -8, z: 14, w: 4, d: 7, low: 1.35, high: 4.45, axis: 'z' },
    ],
    rails: [
      { start: [7, 4.56, 7], end: [-7, 4.56, 7] },
      { start: [-8, 4.56, 2], end: [0, 1.1, -17] },
    ],
    jumpPads: [
      { x: -3, z: 13, power: 22 },
      { x: 8, z: -32, power: 19 },
      { x: -7, z: -28, power: 19 },
    ],
  },
);

const baseChapters: readonly [Chapter, Chapter, Chapter, Chapter] = [
  {
    id: 'sinal',
    name: 'Distrito do Sinal',
    subtitle: 'Fundição e estação de rádio',
    layout: district,
    secret: checkpoints.secret,
    secretName: 'Fita pirata',
    guide: {
      id: 'lia-sinal',
      name: 'Lia Válvula',
      role: 'Mecânica do bairro',
      model: 'lia',
      point: [-4, 0, 18.5],
      request: 'O transmissor queimou minha última fita. Acho que deixei outra no alto do cais de carga.',
      reminder: 'Contorne a fundição pela direita. Suba a escada de carga até o terraço atrás do guindaste.',
      answer: 'Esse ruído é do rádio do meu pai. Fica com o troco. Eu cuido do resto.',
      reward: 180,
    },
    art: {
      sky: ['#130a20', '#60182d', '#a6423b', '#331220'],
      fog: 0x723040,
      light: 0xffbb91,
      fill: 0x764963,
      landmark: { kind: 'crane', at: [57.3, 0, 25], accent: 0xf1ac53 },
      sign: [
        [-9, 5, 28, 5.9, 'FUNDIÇÃO', 'ACESSO 01  /  DISTRITO DO SINAL', '#76ccba'],
        [8, 3.3, 7.12, 6.6, 'PASSARELA', 'NÍVEL 02  /  CORREDOR DE SERVIÇO', '#77cebd'],
        [-11.6, 4.1, -4.38, 5.6, 'EXPEDIÇÃO', 'PÁTIO 03  /  ACESSO SUL', '#e8b370'],
        [0, 5.25, -42.42, 8, 'RÁDIO VIVO', 'TRANSMISSÃO INTERROMPIDA', '#ffae7a'],
        [10, 4.6, 37.08, 8.7, 'CAIS DE CARGA >', 'ESCADA INDUSTRIAL / PONTE ROLANTE', '#ffbc67'],
        [52, 10.25, 3.87, 6.8, 'CONTROLE 02', 'TRILHO DE RETORNO A NORTE', '#ffd697'],
      ],
      props: [{ kind: 'transformer', at: [29.5, 0, 43.5] }],
    },
    objectives: [
      visit(
        'Entre na fundição',
        'Corra, deslize e pule para manter o embalo. A rampa do cais fica atrás dos galpões, à direita.',
        checkpoints.depot,
      ),
      visit(
        'Passe a barreira de carga',
        'Corra contra a barreira e pule para passar por cima.',
        checkpoints.barrier,
      ),
      visit(
        'Alcance o sinal na passarela',
        'Use a placa de impulso ou suba pelos contêineres.',
        checkpoints.roof,
      ),
      fight(
        'Limpe o pátio de expedição',
        'Esquive no último instante e revide. Um ataque leve durante o deslize vira uma rasteira.',
        checkpoints.yard,
        [mob('pursuer', -5.4, -12.3), mob('guard', 0, -15.2), mob('gunner', 5.7, -15.5)],
      ),
      visit('Siga até a estação de rádio', 'Atravesse o corredor de serviço.', [0, 0, -20.7], 1.8, 'antenna'),
      boss(
        'Enfrente o Operador de Rádio',
        'Salte sobre o pulso, saia da linha de tiro e ataque na recuperação.',
        checkpoints.antenna,
        mob('operator', 0, -33.3),
      ),
      exit('Reative o sinal na saída', checkpoints.exit),
    ],
  },
  {
    id: 'metro',
    name: 'Metrô Afogado',
    subtitle: 'Estação interditada e pátio subterrâneo',
    layout: expandParkour(drowned, depotCourse),
    secret: [-42, 6.2, -3.15],
    secretName: 'Bilhete sem data',
    guide: {
      id: 'dora-metro',
      name: 'Dora Lastro',
      role: 'Chefe de estação',
      model: 'dora',
      point: [-4, 0, 26],
      request: 'O último trem chegou sem passageiro. Quero ver o bilhete antes de liberar a linha.',
      reminder: 'Vá ao pátio à esquerda. Use o vagão como degrau até a passarela das bombas.',
      answer: 'Eu reconheço esse carimbo. Agora a linha é sua. Leva isto para a subida.',
      reward: 220,
    },
    art: {
      sky: ['#0b172b', '#286b6d', '#476660', '#183130'],
      fog: 0x375856,
      light: 0xb5f0c9,
      fill: 0x507f84,
      landmark: { kind: 'pumps', at: [-44.4, 0, -11], accent: 0x68e1be },
      sign: [
        [-7, 4, 30, 7, 'LINHA 03', 'ESTAÇÃO INTERDITADA', '#92e4b9'],
        [-7.6, 5.1, 9.5, 6, 'PLATAFORMA B', 'ACESSO SOBRE OS TRILHOS', '#70d7cb'],
        [0, 5, -46, 8, 'BOMBAS', 'PÁTIO SUBTERRÂNEO', '#f1b177'],
        [-13, 5.15, 30.59, 5.7, '< DEPÓSITO', 'RAMPA PARA O PÁTIO OESTE', '#89e8c9'],
        [-41, 5.69, 1.12, 8.4, 'BOMBAS 03', 'PASSARELA DE INSPEÇÃO', '#89e8c9'],
      ],
      props: [
        { kind: 'train', at: [-10.5, 0, 3] },
        { kind: 'train', at: [-29.5, 0, 12.48] },
        { kind: 'duct', at: [9.1, 0, -21] },
        { kind: 'transformer', at: [-9, 0, -43] },
        { kind: 'arch', at: [0, 0, -41] },
        { kind: 'arch', at: [0, 0, -28] },
        { kind: 'arch', at: [0, 0, -7] },
      ],
    },
    objectives: [
      visit(
        'Desça à plataforma interditada',
        'Dora está perto da entrada. A rampa à esquerda leva ao depósito e ao teto do vagão.',
        [0, 0, 27],
      ),
      visit(
        'Cruze a plataforma B',
        'Use o impulso e deslize junto ao trilho para fazer grind.',
        [7, 3.4, 6],
        2.1,
      ),
      fight(
        'Abra a passagem da manutenção',
        'Golpes pesados quebram a postura do Brutamontes. Não fique parado no trilho.',
        [0, 0, -12],
        [mob('brute', -5, -17), mob('gunner', 6, -20), mob('pursuer', 0, -18)],
      ),
      visit(
        'Acione o quadro das bombas',
        'O corredor central leva ao pátio de drenagem.',
        [0, 0, -23],
        1.8,
        'antenna',
      ),
      boss(
        'Enfrente a Toupeira de Ferro',
        'As fendas atravessam o pátio. Mude de faixa ou salte sobre o corte.',
        [0, 0, -27],
        mob('mole', 0, -38),
      ),
      exit('Libere a escada de emergência', [0, 0, -44]),
    ],
  },
  {
    id: 'feira',
    name: 'Telhados da Feira',
    subtitle: 'Becos, barracas e passagens aéreas',
    layout: expandParkour(rooftops, marketCourse),
    secret: [-41.5, 10.55, 23.8],
    secretName: 'Medalha de cobre',
    guide: {
      id: 'nox-feira',
      name: 'Nox Faísca',
      role: 'Rival de telhado',
      model: 'nox',
      point: [-3.5, 3, 33],
      request:
        'A medalha que ficou no Pavilhão da Lua é minha. Quem voltar com ela ganha meu respeito. Talvez.',
      reminder: 'Pule à esquerda a partir daqui e siga os telhados rosa. A medalha está no pavilhão.',
      answer: 'Tá. Você chegou antes do que eu chegaria. Guarda a vantagem até a Praça.',
      reward: 260,
    },
    art: {
      sky: ['#201337', '#614166', '#a3675f', '#36233d'],
      fog: 0x68505f,
      light: 0xffb888,
      fill: 0x746273,
      landmark: { kind: 'pavilion', at: [-41.5, 10.55, 23.8], accent: 0xff82ae },
      sign: [
        [-6, 6, 37, 7, 'FEIRA DA LUA', 'COMÉRCIO SUSPENSO', '#fac184'],
        [-7.6, 7.6, 15, 6, 'PASSAGEM AÉREA', 'LINHA PARA O BECO', '#67e6d2'],
        [0, 8, -45, 8, 'REGÊNCIA', 'TRANSMISSÃO PRIVADA', '#f59ea8'],
        [-9.2, 3.34, 40.93, 4.7, 'PAVILHÃO', 'ROTA DOS TELHADOS', '#ffabcf'],
      ],
      props: [
        { kind: 'stall', at: [-3, 3, 30] },
        { kind: 'stall', at: [5, 4.5, 25] },
        { kind: 'planter', at: [-10, 5.1, -2] },
        { kind: 'stall', at: [-27.6, 8.2, 39], yaw: 1.57 },
      ],
    },
    objectives: [
      visit(
        'Cruze a feira suspensa',
        'Use o salto duplo para a barraca à direita. À esquerda começa a rota dos telhados rosa.',
        [8, 4.5, 25],
        2.4,
      ),
      visit('Chegue à passarela da lua', 'O trilho alto leva direto ao telhado seguinte.', [9, 6, 5], 2.5),
      fight(
        'Atravesse o beco em disputa',
        'A Assassina se retira entre investidas. Faça parry na volta.',
        [0, 0, -14],
        [mob('assassin', -5, -18), mob('pursuer', 5, -19), mob('gunner', 0, -24)],
      ),
      visit(
        'Abra o portão da Regência',
        'As placas laterais dão altura durante o duelo.',
        [0, 0, -25],
        1.7,
        'antenna',
      ),
      boss(
        'Enfrente a Regente de Néon',
        'Abandone os círculos de queda e intercepte a investida no fim da sequência.',
        [0, 0, -28],
        mob('regent', 0, -39),
      ),
      exit('Entre no elevador da praça', [0, 0, -44]),
    ],
  },
  {
    id: 'praca',
    name: 'Praça da Manutenção',
    subtitle: 'Praça central e complexo de controle',
    layout: expandParkour(plaza, civicCourse),
    secret: [41.4, 11.55, -12.7],
    secretName: 'Chave do zelador',
    guide: {
      id: 'lia-praca',
      name: 'Lia Válvula',
      role: 'Mecânica do bairro',
      model: 'lia',
      point: [4.1, 0, 29],
      request: 'Encontrei um jeito de devolver a luz à praça. A velha chave deve estar ao lado da turbina.',
      reminder: 'Pegue a rampa azul do lado direito da entrada. Siga as passarelas mais altas até a turbina.',
      answer: 'Era essa. Agora o bairro consegue ligar as luzes sem esperar autorização.',
      reward: 320,
    },
    art: {
      sky: ['#14182d', '#415779', '#866979', '#263748'],
      fog: 0x51586f,
      light: 0xf9c8a2,
      fill: 0x7e8bbc,
      landmark: { kind: 'turbine', at: [53.5, 0, -12.4], accent: 0x89d5ff },
      sign: [
        [0, 5, 33, 8, 'PRAÇA CENTRAL', 'SETOR DE MANUTENÇÃO', '#9ee1f5'],
        [-10.5, 7.15, 10, 6, 'PASSARELA TÉCNICA', 'ACESSO AO NÚCLEO', '#abc9ff'],
        [0, 8, -46, 9, 'NÚCLEO CÍVICO', 'TERMINAL DE DISTRIBUIÇÃO', '#ffdcb1'],
        [13, 5.6, 36.57, 6, 'TURBINA >', 'RAMPA E PASSARELAS EXTERNAS', '#a9dfff'],
        [44.5, 8.9, 2.34, 8.4, 'CIRCUITO 04', 'INSPEÇÃO DO AEROGERADOR', '#a9dfff'],
      ],
      props: [
        { kind: 'planter', at: [-5, 0, 26] },
        { kind: 'planter', at: [5, 0, 23] },
        { kind: 'transformer', at: [-9, 0, -23] },
        { kind: 'transformer', at: [9, 0, -42] },
        { kind: 'reactor', at: [-10, 0, -40] },
        { kind: 'reactor', at: [10, 0, -39] },
      ],
    },
    objectives: [
      visit(
        'Investigue a praça central',
        'Lia está perto das luzes. Contorne a praça por trás, à direita, até a rampa da turbina.',
        [0, 0, 25],
      ),
      visit(
        'Alcance a passarela técnica',
        'Suba a rampa; o trilho lateral é um atalho para o núcleo.',
        [7, 4.45, 7],
        2.3,
      ),
      fight(
        'Desative a patrulha do núcleo',
        'O Elite alterna tiros e investidas. Guarde o parry para as ameaças rápidas.',
        [0, 0, -14],
        [mob('elite', 0, -20), mob('brute', -6, -18), mob('assassin', 6, -20)],
      ),
      visit(
        'Acesse o terminal de distribuição',
        'O checkpoint fica antes do último portão.',
        [0, 0, -24],
        1.8,
        'antenna',
      ),
      boss(
        'Enfrente a Zeladora do Núcleo',
        'Intercale salto e deslocamento. Na última fase, o pulso e a cruz ocupam partes diferentes da praça.',
        [0, 0, -27],
        mob('warden', 0, -38),
      ),
      exit('Restabeleça a energia do bairro', [0, 0, -46], 'Toque o terminal para encerrar a campanha.'),
    ],
  },
];

export const chapters: readonly Chapter[] = [
  extendChapter(baseChapters[0], sinalExpansion),
  extendChapter(baseChapters[1], metroExpansion),
  extendChapter(baseChapters[2], feiraExpansion),
  extendChapter(baseChapters[3], pracaExpansion),
];

export const cityChapter: Chapter = {
  ...chapters[0],
  name: 'Itabuna City',
  subtitle: 'Exploração urbana',
  art: undefined,
  layout: createPlannedCity(),
  objectives: [],
  secret: [0, -8, 0],
  guide: {
    ...chapters[0].guide,
    point: cityGuide,
    request: 'As duas avenidas se cruzam logo ali. Quer ver a cidade do alto? Tem uma escada de serviço na face sul da Rua da Rádio.',
    reminder: 'Procure as escadas de metal nas fachadas. Os cabos dourados ligam duas coberturas.',
    answer: 'Da próxima vez, cruza o vale das ruas pelos telhados. Muda tudo dali de cima.',
  },
};

export function chapterById(id: string | undefined) {
  return chapters.find((chapter) => chapter.id === id) ?? chapters[0];
}
export function nextChapter(id: string) {
  const index = chapters.findIndex((chapter) => chapter.id === id);
  return index >= 0 ? chapters[index + 1] : undefined;
}
