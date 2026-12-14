import type { Point } from './campaign';

export type ParkourItem =
  | { kind: 'boost'; at: Point; title: string; launch: Point }
  | { kind: 'dash'; at: Point; title: string }
  | { kind: 'egg'; at: Point; title: string; text: string };

export const parkourItems: Record<string, ParkourItem[]> = {
  sinal: [
    { kind: 'boost', at: [46, 1.1, -25], title: 'Lança-carga', launch: [15, 18, 1] },
    { kind: 'boost', at: [-125, 10, -19], title: 'Mola das fornalhas', launch: [4, 9, 19] },
    { kind: 'boost', at: [-36, 3.2, 59], title: 'Impulso dos arcos', launch: [14, 8, -15] },
    { kind: 'dash', at: [52, 11.2, -2.8], title: 'Célula de dash' },
    { kind: 'dash', at: [-117, 0, 10.8], title: 'Célula de dash' },
    {
      kind: 'egg',
      at: [67, 8.3, -105.4],
      title: 'Fliperama portátil',
      text: 'O recorde é de três letras: LIA. Até hoje, ninguém descobriu quem ficou em segundo.',
    },
    {
      kind: 'egg',
      at: [-30, 9, 92.2],
      title: 'Rádio de bolso',
      text: 'A antena está torta. Mesmo assim, pega a estação da fundição de madrugada.',
    },
  ],
  metro: [
    { kind: 'boost', at: [109, 11.8, 41.5], title: 'Mola da plataforma', launch: [1, 8, 21] },
    { kind: 'boost', at: [-139, 12.2, -60], title: 'Impulso do dique', launch: [16, 11, 0] },
    { kind: 'dash', at: [129, 6.2, 14.7], title: 'Célula de dash' },
    { kind: 'dash', at: [-120, 11.8, 54.3], title: 'Célula de dash' },
    {
      kind: 'egg',
      at: [97.5, 10.8, -43.4],
      title: 'Bilhete perfurado',
      text: 'Destino: LINHA ZERO. Tarifa: um salto bem dado. O validador sumiu da estação.',
    },
    {
      kind: 'egg',
      at: [-90.5, 10.8, -58.7],
      title: 'Peixe de papel',
      text: 'Dora dobrou o mapa antigo até virar um peixe. O único túnel marcado fica na cauda.',
    },
  ],
  feira: [
    { kind: 'boost', at: [111, 11.8, 5], title: 'Mola dos letreiros', launch: [0, 12, 20] },
    { kind: 'boost', at: [-103, 14, -55], title: 'Lança-caixas', launch: [-4, 9, -20] },
    { kind: 'dash', at: [43, 10.6, 77.3], title: 'Célula de dash' },
    { kind: 'dash', at: [-42, 10.8, -94.3], title: 'Célula de dash' },
    {
      kind: 'egg',
      at: [-41.5, 10.55, 26.5],
      title: 'Cartucho lunar',
      text: 'Na etiqueta, Nox escreveu: sopre três vezes antes de tentar bater o recorde.',
    },
    {
      kind: 'egg',
      at: [88, 10.2, -68.3],
      title: 'Ingresso do baile',
      text: 'O DJ anunciou a última música. Pelas marcas no telhado, a festa continuou até amanhecer.',
    },
  ],
  praca: [
    { kind: 'boost', at: [120, 10.7, -78], title: 'Mola da subestação', launch: [-4, 8, -17] },
    { kind: 'boost', at: [-98, 17.1, 82], title: 'Impulso da ronda', launch: [19, 10, 10] },
    { kind: 'dash', at: [91, 13.1, -44], title: 'Célula de dash' },
    { kind: 'dash', at: [-122, 13.1, 37.3], title: 'Célula de dash' },
    {
      kind: 'egg',
      at: [10, 8.2, -120.7],
      title: 'Chave sem fechadura',
      text: 'O Núcleo registrou 404 portas. Esta chave parece pertencer à que sumiu da lista.',
    },
    {
      kind: 'egg',
      at: [-8, 10.3, 124.3],
      title: 'Pato de borracha',
      text: 'A placa da ronda diz que ele é o funcionário do mês. Ganhou em todas as votações.',
    },
  ],
};
