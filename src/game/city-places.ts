import type { Platform } from './arena-layout';

export const localShops = [
  { id: 'cacau', name: 'Cacau na Chapa', style: 'Lanchonete', x: 30, z: 55, color: 0xf2a649,
    accent: 0xe75054, item: 'Sanduíche de cacau', effect: 'Cura 45 de vida', cost: 12 },
  { id: 'pique', name: 'Pique da Baixa', style: 'Loja de rua', x: 30, z: 65, color: 0x5dc6bc,
    accent: 0x4859ab, item: 'Tônico de corrida', effect: 'Acelera a corrida por 10 segundos e recarrega o dash', cost: 16 },
] as const;

export const localParks = [
  { id: 'cacau', name: 'Praça do Cacau', x: 36, z: 78, w: 18, d: 14,
    grass: 0x77b44d, shade: 0x58a455, paving: 0xe8ba79, landmark: 'statue' },
  { id: 'jardim', name: 'Jardim da Rádio', x: -49, z: 54, w: 15, d: 14,
    grass: 0x91ba50, shade: 0x68a750, paving: 0xfaaf8e, landmark: 'fountain' },
] as const;

export const shopBlocks = [
  { x: 2.87, z: 0, w: .22, d: 6.08, h: 2.96, zone: 1 },
  { x: 0, z: -2.96, w: 5.95, d: .22, h: 2.96, zone: 0 },
  { x: 0, z: 2.96, w: 5.95, d: .22, h: 2.96, zone: 0 },
  { x: -2.88, z: -1.99, w: .23, d: 1.95, h: 2.96, zone: 0 },
  { x: -2.88, z: 1.99, w: .23, d: 1.95, h: 2.96, zone: 0 },
  { x: -2.88, z: 0, w: .23, d: 2.06, h: 2.96, base: 2.28, zone: 0 },
  { x: 0, z: 0, w: 6.25, d: 6.25, h: 3.2, base: 2.95, zone: 2 },
  { x: 1.21, z: .09, w: .66, d: 3.6, h: .99, zone: 2 },
] as const;

export const plannedShopBlocks: readonly Platform[] = [...shopBlocks,
  { x: 0, z: 0, w: 6.05, d: 6.02, base: 3.2, h: 6.45, zone: 0 },
  { x: 0, z: 0, w: 6.25, d: 6.25, base: 6.45, h: 6.62, zone: 1 },
];

export const parkBenches = [[-3.15, -3.45], [3.25, -3.45], [-3.2, 3.43]] as const;
export const parkTrees = [[-6, -4.7], [-6, 4.8], [6, -4.7], [6, 4.85], [5.7, -.2]] as const;
export const parkBlocks = [
  ...parkBenches.map(([x,z]) => ({ x, z, w: 2, d: .58, h: .57, zone: 3 })),
  ...parkTrees.map(([x,z]) => ({ x, z, w: .43, d: .43, h: 2.09, zone: 3 })),
  { x: 0, z: 0, w: 2.65, d: 2.37, h: .69, zone: 2 },
  { x: -4.64, z: .63, w: .81, d: 1.39, h: .54, zone: 5 },
  { x: -3.72, z: .63, w: 1, d: 1.53, h: 1.08, zone: 5 },
  { x: -2.56, z: .63, w: 1.45, d: 1.55, h: 1.62, zone: 5 },
] as const;

export function placeColliders(): Platform[] {
  const sculpture = localParks.map(({x,z,landmark}): Platform => ({ x,z, w:1.33,d:1.17,h:landmark === 'statue' ? 2.28 : 1.35,
    base:.63,zone:4,hidden:true,surface:'concreto' }));
  const crowns = localParks.flatMap(({x,z}) => parkTrees.map(([tx,tz]): Platform => ({
    x:x+tx,z:z+tz,w:2.44,d:2.13,h:4.13,base:2.12,zone:3,hidden:true,parkour:false,
  })));
  return [...localShops.map((shop) => ({ site: shop, blocks: shopBlocks })),
    ...localParks.map((park) => ({ site: park, blocks: parkBlocks }))].flatMap(({site, blocks}): Platform[] => blocks.map((block) =>
      ({ ...block, x: site.x + block.x, z: site.z + block.z, hidden: true, surface: 'concreto' }))).concat(sculpture, crowns);
}

export const cityLobsters = [
  { id:'marquise', name:'A marquise da Baixa', at:[-5.15,3.05,48.78], reward:12 },
  { id:'praca-cacau', name:'A escadaria do Cacau', at:[33.44,1.62,78.63], reward:12 },
  { id:'ponte-rolante', name:'No alto da ponte rolante', at:[51.8,11.2,-.94], reward:16 },
  { id:'forno', name:'Entre as chaminés', at:[-64.7,7.8,-30.6], reward:16 },
  { id:'montagem', name:'O campo de montagem', at:[-96.72,7,48.75], reward:16 },
  { id:'reservatorio', name:'As torres de água', at:[67,8.3,-102.8], reward:20 },
  { id:'ferrovia', name:'O telhado ferroviário', at:[112,10,-82.4], reward:20 },
  { id:'silos', name:'A vista dos silos', at:[-67.6,13,75.38], reward:20 },
] as const;
