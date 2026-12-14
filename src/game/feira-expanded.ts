import type { Platform } from './arena-layout';
import type { Objective, Point } from './campaign';
import type { ChapterExpansion } from './chapter-expansion';
import type { EnemySpawn } from './enemy-archetypes';

function roof([x, h, z]: Point, w = 10, d = 10, zone = 4): Platform {
  return { x, z, w, d, h, zone, parkour: true, surface: 'metal' };
}

/* Each facade has a short, visible gap to the next roof. Taller buildings are
 * reached through exposed ramps or by taking the lower maintenance route. */
function roofLine(points: readonly Point[], zone = 4): Platform[] {
  const roofs = points.map((point) => roof(point, 10.4, 10.4, zone));
  points.slice(1).forEach((end, index) => {
    const start = points[index];
    const dx = end[0] - start[0];
    const dz = end[2] - start[2];
    const segments = Math.ceil(Math.hypot(dx, dz) / 12);
    for (let segment = 1; segment < segments; segment++) {
      const t = segment / segments;
      const alongX = Math.abs(dx) >= Math.abs(dz);
      const span = Math.min(10.9, Math.hypot(dx, dz) / segments - 1.9);
      roofs.push(roof([
        start[0] + dx * t,
        start[1] + (end[1] - start[1]) * t,
        start[2] + dz * t,
      ], alongX ? span : 8.4, alongX ? 8.4 : span, zone));
    }
  });
  return roofs;
}

function stop(title: string, hint: string, at: Point, checkpoint?: 'outer-1' | 'outer-2'): Objective {
  return { type: 'visit', title, hint, at, radius: 2.65, checkpoint, respawnAt: checkpoint ? at : undefined };
}

function encounter(title: string, hint: string, at: Point, roster: EnemySpawn[]): Objective {
  return { type: 'encounter', title, hint, at, radius: 3.25, roster, respawnAt: at };
}

const east: Point[] = [
  [20, 6, 5],
  [40, 6, 5],
  [76, 9.3, 5],
  [111, 11.8, 5],
  [111, 10.2, 35],
];

const avenue: Point[] = [
  [94, 3.9, 76],
  [76, 8.1, 76],
  [43, 10.6, 76],
  [30, 8.2, 45],
  [24.5, 6.8, 19],
  [20, 6, 5],
];

const west: Point[] = [
  [-31, 6, -25],
  [-66, 9.3, -25],
  [-100, 12.6, -25],
  [-103, 14, -55],
];

const warehouses: Point[] = [
  [-96, 4.4, -93],
  [-76, 7.6, -93],
  [-42, 10.8, -93],
  [-24, 9.1, -66],
];

const neon: Point[] = [
  [38, 4, -44],
  [54, 6.1, -52],
  [71, 8.3, -62],
  [88, 10.2, -70],
];

const terraces: Point[] = [
  [-43, 3.8, 57],
  [-59, 5.8, 61],
  [-76, 7.9, 71],
  [-93, 10.2, 75],
  [-108, 11.6, 69],
];

const blocks: [x: number, z: number, width: number, depth: number, height: number, zone: number][] = [
  // Oficinas do corredor leste, com duas ruas paralelas sob os telhados.
  [37, -10, 13, 16, 15, 1], [61, -12, 17, 12, 19, 4], [94, -12, 13, 15, 21, 1],
  [39, 20, 14, 16, 10, 3], [63, 20, 15, 11, 13, 1], [86, 20, 16, 14, 16, 1],
  [131, 8, 14, 20, 24, 1], [131, 36, 15, 15, 18, 4], [128, 64, 12, 24, 12, 1],
  [89, 57, 11, 12, 9, 3], [71, 57, 12, 12, 14, 1], [55, 57, 11, 14, 16, 4],
  [112, 91, 18, 12, 15, 4], [88, 94, 14, 13, 18, 1], [63, 96, 17, 13, 16, 4],
  [34, 101, 15, 14, 15, 1], [16, 106, 15, 18, 12, 4], [8, 71, 18, 13, 13, 1],
  // Norte, onde os grandes letreiros encobrem as ruas dos fundos.
  [16, -70, 15, 14, 13, 3], [36, -70, 13, 15, 18, 4], [61, -82, 16, 16, 20, 1],
  [83, -93, 13, 16, 17, 4], [112, -78, 14, 15, 23, 1], [106, -51, 18, 18, 14, 4],
  [116, -31, 13, 14, 17, 1], [132, -48, 13, 19, 22, 1],
  // Galpões da madrugada e o caminho baixo que contorna a Regência.
  [-45, -41, 13, 15, 19, 1], [-72, -46, 14, 16, 21, 4], [-87, -54, 10, 15, 14, 1],
  [-123, -67, 10, 19, 16, 4], [-123, -88, 11, 14, 13, 1], [-87, -75, 12, 15, 15, 1],
  [-62, -75, 16, 14, 17, 4], [-44, -70, 12, 12, 15, 3], [-48, -107, 20, 10, 13, 4],
  [-68, -112, 14, 14, 19, 1], [-26, -108, 13, 15, 22, 1], [-9, -88, 14, 15, 19, 4],
  // Casas e terraços no sudoeste, entre a feira antiga e o perímetro novo.
  [-64, 19, 15, 16, 12, 4], [-84, 27, 14, 15, 18, 1], [-102, 14, 16, 15, 19, 4],
  [-119, 32, 16, 14, 21, 1], [-120, 55, 12, 13, 16, 4], [-58, 41, 13, 12, 11, 1],
  [-78, 49, 14, 14, 14, 4], [-97, 50, 16, 12, 17, 1], [-111, 91, 15, 14, 13, 4],
  [-82, 92, 14, 13, 18, 1], [-55, 92, 15, 14, 17, 4], [-27, 87, 14, 19, 15, 1],
];

export const feiraExpansion = {
  radius: 162,
  platforms: [
    ...roofLine(east),
    ...roofLine(avenue, 3).filter(({ x, z }) => x !== 20 || z !== 5),
    ...roofLine(west),
    ...roofLine(warehouses, 3),
    ...roofLine(neon),
    ...roofLine(terraces, 3),
    ...blocks.map(([x, z, w, d, h, zone]): Platform => ({ x, z, w, d, h, zone, surface: 'concreto' })),
  ],
  ramps: [
    { x: 106.7, z: 76, w: 15, d: 5.5, low: 0, high: 3.9, axis: 'x' },
    { x: -107.2, z: -93, w: 12, d: 5.2, low: 0, high: 4.4, axis: 'x', reverse: true },
    // Entradas laterais e acessos de recuperação na metade dos telhados.
    { x: -31, z: -13.3, w: 5, d: 13, low: 0, high: 6, axis: 'z' },
    { x: 38, z: -31.3, w: 5, d: 15, low: 0, high: 4, axis: 'z' },
    { x: -30.3, z: 57, w: 15, d: 5, low: 0, high: 3.8, axis: 'x' },
    { x: 76, z: 23.2, w: 5, d: 26, low: 0, high: 9.3, axis: 'z' },
    { x: -66, z: -6.8, w: 5, d: 26, low: 0, high: 9.3, axis: 'z' },
  ],
  rails: [
    { start: [111, 10.53, 40.0], end: [109, 0.38, 56.2] },
    { start: [43.15, 11.2, 71.0], end: [34.3, 9.51, 47.5], sag: 0.5 },
    { start: [-103, 14.45, -60.18], end: [-107, 0.42, -75.5] },
    { start: [-23.8, 9.49, -61.0], end: [-19.9, 0.36, -48.9] },
    { start: [88, 10.56, -75.0], end: [101, 0.42, -92.0] },
    { start: [-108, 12.12, 64.0], end: [-110, 0.7, 41], sag: 0.38 },
  ],
  signs: [
    [20, 7.5, 8.9, 7.5, 'GALERIA LESTE', 'SIGA OS TELHADOS ROSA', '#ffafcb'],
    [76, 10.6, 9.8, 8.1, 'OFICINAS AÉREAS', 'LINHA DOS LETREIROS', '#ffafcb'],
    [111, 13.8, 9.8, 8.0, 'ULTIMA PARADA', 'TRILHO PARA O MERCADO', '#f8cf79'],
    [109, 2.2, 80.8, 8.4, 'CAMELÓDROMO', 'PÁTIO DE DESCARGA', '#f8cf79'],
    [94, 5.45, 80.8, 8.2, 'FEIRA ALTA', 'RAMPA OESTE', '#f8cf79'],
    [43, 12.2, 80.8, 8.2, 'VARANDAS', 'ROTA PARA O BECO', '#ffafcb'],
    [-31, 7.7, -20.9, 7.6, 'GALERIA OESTE', 'SUBIDA PELA RAMPA', '#ffafcb'],
    [-100, 14.4, -20.2, 8.1, 'DISTRITO DOS LETREIROS', 'ROTA DA MADRUGADA', '#ffafcb'],
    [-107, 2.2, -86.8, 8.5, 'PÁTIO DA MADRUGADA', 'GALPÕES DO FUNDO', '#f8cf79'],
    [-96, 6.1, -88.2, 7.6, 'ARMAZÉNS', 'RAMPA DO CAIS', '#f8cf79'],
    [-24, 10.6, -61.9, 8.3, 'BECO DA REGÊNCIA', 'RETORNO PELO LADO OESTE', '#ffafcb'],
    [-21, 2.3, -19.5, 6.2, 'REGÊNCIA >', 'ENTRE PELO CORREDOR', '#ffafcb'],
    [38, 5.7, -39.1, 7.5, 'RUA DO NÉON', 'ACESSO AOS LETREIROS', '#ffafcb'],
    [-43, 5.5, 61.7, 7.5, 'TERRAÇOS SUL', 'ATALHO PELO CORRIMÃO', '#f8cf79'],
  ],
  beforeYard: [
    stop('Entre na Galeria Leste', 'Siga pelos telhados à direita. Use os filetes rosa para achar o próximo salto.', east[1]),
    stop('Atravesse as oficinas aéreas', 'Ganhe velocidade antes da borda e salte quando o telhado terminar.', east[2]),
    stop('Chegue à última parada', 'Continue pela avenida de cima. As bordas marcadas indicam a linha de salto.', east[3], 'outer-1'),
    stop('Alcance a descida do camelódromo', 'Vire em direção ao mercado. Segure o movimento e pressione deslize no corrimão para fazer grind.', east[4]),
    encounter('Dispute o pátio do camelódromo', 'Use as laterais para interromper os disparos. Quebre a postura do Guardião quando ele fechar o caminho.', [109, 0, 64], [
      { kind: 'guard', x: 106, z: 69 },
      { kind: 'gunner', x: 116, z: 67 },
      { kind: 'assassin', x: 103, z: 72 },
      { kind: 'gecko', x: 112, z: 75 },
    ]),
    stop('Suba ao terraço do mercado', 'Entre pelo pé direito da rampa, no fundo do pátio. Siga os telhados âmbar.', avenue[1]),
    stop('Cruze as varandas de comércio', 'Use salto duplo nas aberturas maiores. Para os degraus curtos, salte só na beirada.', avenue[2]),
    stop('Desça pelos telhados do sul', 'Siga a linha de telhados que faz a curva para a cidade.', avenue[3]),
    stop('Retorne pela passarela das barracas', 'Pouse no telhado ao lado das oficinas. Dali, desça ao beco central.', avenue[4]),
  ],
  afterYard: [
    stop('Suba à Galeria Oeste', 'Contorne o galpão pelo beco aberto à esquerda. A rampa de acesso sobe pelo lado sul da galeria.', west[0]),
    stop('Cruze a avenida de letreiros', 'Continue pulando pelos telhados. Em caso de queda, a rampa longa embaixo dá acesso ao meio da avenida.', west[1]),
    stop('Alcance o mirante da madrugada', 'Corra na direção dos letreiros altos. Descanse o dash nos pousos entre os saltos.', west[2], 'outer-2'),
    stop('Atravesse a cobertura mais alta', 'Vire para o extremo norte. O corrimão no final desce até o pátio.', west[3]),
    encounter('Abra caminho no pátio da madrugada', 'Isole o Brutamontes e fique de olho nas duas entradas da Assassina.', [-107, 0, -80], [
      { kind: 'brute', x: -108, z: -84 },
      { kind: 'assassin', x: -103, z: -88 },
      { kind: 'elite', x: -113, z: -87 },
      { kind: 'wisp', x: -99, z: -84 },
      { kind: 'assassin', x: -101, z: -77 },
    ]),
    stop('Volte por cima dos armazéns', 'Use a rampa do cais no fundo do pátio e suba a sequência de galpões.', warehouses[1]),
    stop('Atravesse o corredor das coberturas', 'Siga para leste pelos topos dos armazéns. Use as áreas largas para recuperar as cargas de dash.', warehouses[2]),
    stop('Encontre o trilho da Regência', 'Desça pelo corrimão ou salte para a rua aberta ao lado do prédio.', warehouses[3]),
    stop('Contorne o galpão da Regência', 'No chão, siga com a parede do galpão à direita até alcançar a placa.', [-18.65, 0, -19.55]),
    stop('Passe pelo beco oeste', 'Acompanhe o lado de fora do galpão até a placa da Regência e entre no corredor.', [-7, 0, -19.55]),
  ],
} satisfies ChapterExpansion;
