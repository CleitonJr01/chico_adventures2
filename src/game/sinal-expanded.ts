import type { Platform } from './arena-layout';
import type { Objective, Point } from './campaign';
import type { ChapterExpansion } from './chapter-expansion';
import { district } from './district';

const platforms: Platform[] = [];

function roof(at: Point, w = 9, d = 9, zone = 3) {
  const [x, h, z] = at;
  platforms.push({ x, z, w, d, h, zone, parkour: true, surface: 'metal' });
}

function connect(from: Point, to: Point) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    dz = to[2] - from[2];
  const steps = Math.ceil(Math.max(Math.hypot(dx, dz) / 10.8, Math.abs(dy) / 1.98));
  const span = Math.max(3.4, Math.min(8, (Math.max(Math.abs(dx), Math.abs(dz)) / steps - 4.75) * 2));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    roof([from[0] + dx * t, from[1] + dy * t, from[2] + dz * t], span, span, i % 3 === 0 ? 2 : 4);
  }
}
function row(...stops: Point[]) {
  stops.forEach((point, index) => {
    roof(point);
    if (index > 0) connect(stops[index - 1], point);
  });
}

const eastRamp = [63, 1.8, -24] as const;
const stamping = [77, 4, -24] as const;
const laminators = [103, 9, -35] as const;
const silos = [116, 14, -58] as const;
const railYard = [112, 10, -83] as const;
const interchange = [106, 0, -105] as const;
const returnRamp = [88, 2.4, -104] as const;
const cooling = [67, 8.3, -104] as const;
const intercom = [29, 7, -84] as const;

row(eastRamp, stamping, laminators, silos);
roof(railYard);
row([123, 11.6, -70], [124, 10.7, -82]);
connect(silos, [123, 11.6, -70]);
connect([124, 10.7, -82], railYard);
row(returnRamp, cooling, [46, 9.5, -109], intercom);

const westStart = [-35, 1.8, -20] as const;
const chimneys = [-65, 7.8, -31] as const;
const furnaces = [-98, 14, -46] as const;
const footbridge = [-125, 10, -19] as const;
const repairYard = [-117, 0, 10] as const;
const repairRamp = [-112, 2.4, 28] as const;
const field = [-98, 7, 48] as const;
const hoppers = [-68, 13, 76] as const;
const freight = [-30, 9, 91] as const;
const arches = [-36, 3.2, 59] as const;

row(westStart, chimneys, furnaces);
roof(footbridge);
row([-113, 12.3, -50], [-128, 11, -36]);
connect(furnaces, [-113, 12.3, -50]);
connect([-128, 11, -36], footbridge);
row(repairRamp, field, hoppers, freight, arches);

// The service streets remain open between clusters, while their roofs give optional lines.
for (const [x, z, w, d, h] of [
  [44, 57, 13, 17, 11], [64, 50, 14, 21, 18], [83, 64, 15, 14, 13], [101, 48, 14, 19, 19],
  [117, 24, 14, 15, 13], [134, 7, 13, 18, 22], [130, -22, 14, 12, 16],
  [132, -49, 12, 15, 17], [103, -59, 11, 12, 10], [83, -54, 14, 22, 13], [62, -59, 15, 19, 17],
  [54, -77, 14, 12, 14], [72, -84, 14, 12, 16], [129, -75, 10, 11, 12],
  [116, -118, 12, 14, 20], [91, -120, 15, 12, 14], [63, -129, 14, 14, 18], [35, -121, 12, 13, 20],
  [7, -114, 14, 19, 13], [-15, -106, 13, 16, 19], [-39, -98, 15, 19, 14],
  [-62, -96, 12, 21, 22], [-86, -84, 13, 14, 13], [-112, -74, 15, 17, 21],
  [-134, -57, 12, 17, 14], [-142, -29, 12, 16, 19], [-141, -3, 12, 18, 14],
  [-140, 23, 15, 13, 21], [-130, 47, 13, 17, 17], [-109, 72, 13, 18, 13],
  [-88, 99, 14, 14, 19], [-65, 109, 14, 13, 13], [-40, 119, 14, 14, 19], [-14, 117, 14, 16, 14],
  [16, 112, 16, 14, 19], [41, 107, 15, 19, 14], [67, 101, 15, 15, 19],
  [10, 63, 12, 12, 9], [13, 84, 15, 15, 14], [-4, 91, 13, 11, 10],
  [-62, 39, 12, 16, 21], [-82, 18, 13, 19, 18], [-102, -3, 13, 16, 18],
  [-73, -56, 13, 12, 14], [-49, -56, 11, 16, 17], [-37, 33, 9, 13, 11],
] as const) {
  if ([...district.platforms, ...platforms].some((p) =>
    Math.abs(p.x - x) < (p.w + w) / 2 + 2.1 && Math.abs(p.z - z) < (p.d + d) / 2 + 2.1)) continue;
  platforms.push({ x, z, w, d, h, zone: h >= 17 ? 1 : 0, surface: 'concreto' });
}

// Low docks and service roofs let the surrounding buildings be climbed from their streets.
for (const [x, z, direction] of [
  [64, 50, 1], [101, 48, -1], [117, 24, 1], [83, -54, 1], [-86, -84, -1],
  [-140, 23, -1], [-109, 72, 1], [-40, 119, -1], [41, 107, 1], [-82, 18, 1],
] as const) {
  const building = platforms.find((platform) => platform.x === x && platform.z === z);
  if (!building) continue;
  let height = building.h - 1.55;
  for (let step = 1; height > 0.6; step++, height -= 1.55) {
    const offset = building.w / 2 + 1.7 + (step - 1) * 2.7;
    const landing: Point = [x + direction * offset, height, z];
    if (Math.hypot(landing[0], landing[2]) > 151 ||
        platforms.some((p) => Math.abs(p.x - landing[0]) < p.w / 2 + 1 &&
          Math.abs(p.z - landing[2]) < p.d / 2 + 1)) break;
    roof(landing, 3.4, 5.3, 2);
  }
}

const visit = (title: string, hint: string, at: Point, checkpoint?: Objective['checkpoint']): Objective =>
  ({ title, hint, at, type: 'visit', radius: 3, ...(checkpoint && { checkpoint, respawnAt: at }) });

export const sinalExpansion = {
  radius: 160,
  platforms,
  ramps: [
    { x: 54.25, z: -24, w: 8.7, d: 4.5, low: 0, high: 1.8, axis: 'x', reverse: true },
    { x: 96.5, z: -104, w: 8.2, d: 5, low: 0, high: 2.4, axis: 'x' },
    { x: -26.6, z: -20, w: 8, d: 4.4, low: 0, high: 1.8, axis: 'x' },
    { x: -112, z: 19.5, w: 4.6, d: 8.2, low: 0, high: 2.4, axis: 'z', reverse: true },
  ],
  rails: [
    { start: [116, 14.12, -62.65], end: [112, 10.12, -81], sag: 0.46 },
    { start: [-102.65, 14.12, -43], end: [-123, 10.12, -22], sag: 0.75 },
    { start: [-67, 13.12, 80.65], end: [-62, 0.4, 102] },
    { start: [28, 7.12, -79.35], end: [19, 0.4, -58] },
  ],
  signs: [
    [31, 2.5, 37.04, 6, 'CAIS 01', 'ESCADA PARA A PONTE ROLANTE', '#ffbc67'],
    [76, 3.35, -17.94, 9, 'ESTAMPARIA', 'ABC DOS TELHADOS / LINHA LESTE', '#ffbc67'],
    [116, 13.1, -51.94, 8, 'SILOS', 'TRILHO NORTE PARA O ENTRONCAMENTO', '#ffbc67'],
    [67, 7.4, -97.94, 9, 'TORRES DE ÁGUA', 'PASSARELA DO INTERCOMUNICADOR', '#ffbc67'],
    [-64, 7.2, -24.94, 9, 'CHAMINÉS', 'TELHADOS DOS FORNOS', '#ffc489'],
    [-126, 9.2, -12.94, 9, 'PASSADIÇO', 'PÁTIO DA OFICINA À FRENTE', '#ffc489'],
    [-68, 11.95, 82.06, 9, 'SILO SUL', 'LINHA DE CARGA AO DEPÓSITO', '#ffc489'],
    [-36, 2.2, 65.06, 9, 'ARCOS DE SERVIÇO', 'RETORNO À FUNDIÇÃO', '#ffc489'],
  ],
  beforeYard: [
    visit('Encontre a escada do cais', 'Desça da passarela. Contorne os galpões pelo sul até a rampa do cais.', [31, 1.8, 34]),
    visit('Atravesse a ponte rolante', 'Suba os contêineres em sequência e alcance o terraço sob o guindaste.', [52, 11.2, -1.7]),
    visit('Desça pela linha de carga', 'Pegue o corrimão na beirada norte. Segure a direção e acione o grind.', [46, 1.1, -26]),
    visit('Suba à estamparia leste', 'A rampa a leste reconecta a rua aos telhados. Siga a sequência de degraus.', stamping, 'outer-1'),
    visit('Passe pelos laminadores', 'As faixas âmbar marcam as bordas de salto. Pouse antes de preparar o próximo.', laminators),
    visit('Ganhe altura nos silos', 'Continue pelos telhados. No silo alto, o trilho para o norte cruza a avenida.', silos),
    visit('Alcance a cobertura ferroviária', 'Entre no trilho com Ctrl ou use os telhados estreitos do lado direito.', railYard),
    {
      title: 'Rompa o cerco ferroviário',
      hint: 'Desça ao pátio. Tire o atirador do flanco antes que o Brutamontes feche a distância.',
      type: 'encounter',
      at: interchange,
      respawnAt: [107, 0, -100],
      radius: 4,
      roster: [
        { kind: 'gunner', x: 113, z: -109 }, { kind: 'brute', x: 104, z: -109 },
        { kind: 'gecko', x: 111, z: -103 }, { kind: 'beetle', x: 101, z: -106 },
      ],
    },
    visit('Suba às torres de água', 'A leste das torres, a rampa de manutenção começa no piso do pátio.', cooling),
    visit('Religue o intercomunicador norte', 'Atravesse as coberturas para oeste. O corrimão final desce perto da rádio.', intercom),
  ],
  afterYard: [
    visit('Passe pelo acesso oeste', 'Pegue a travessa atrás da expedição e suba pela rampa de serviço.', westStart),
    visit('Suba às chaminés', 'Encadeie os saltos pelos galpões em direção ao bairro das fornalhas.', chimneys),
    visit('Cruze o alto das fornalhas', 'Faça o último salto com a corrida embalada. Há um trilho diagonal no topo.', furnaces),
    visit('Pouse no passadiço oeste', 'Cruze de grind ou siga os telhados mais estreitos por fora.', footbridge, 'outer-2'),
    {
      title: 'Tome o pátio da oficina',
      hint: 'Elites pressionam à distância. Abra espaço e use os golpes carregados contra a guarda.',
      type: 'encounter',
      at: repairYard,
      respawnAt: [-118, 0, 5],
      radius: 4,
      roster: [
        { kind: 'elite', x: -123, z: 15 }, { kind: 'assassin', x: -112, z: 13 },
        { kind: 'beetle', x: -117, z: 16 }, { kind: 'wisp', x: -126, z: 10 },
        { kind: 'brute', x: -112, z: 7 },
      ],
    },
    visit('Suba ao campo de montagem', 'Entre pela rampa ao sul da oficina e continue pelas coberturas amarelas.', field),
    visit('Percorra os silos do sul', 'As plataformas sobem em diagonal. Use o salto duplo para corrigir a aterrissagem.', hoppers),
    visit('Chegue ao depósito de carga', 'Siga as plataformas para leste. A volta pelo alto contorna o bairro industrial.', freight),
    visit('Retorne pelos arcos de serviço', 'Desça em direção à cidade pelo corredor de telhados.', arches),
  ],
} satisfies ChapterExpansion;
