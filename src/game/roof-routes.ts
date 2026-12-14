import type { ArenaLayout, Platform, Rail } from './arena-layout';
import type { ClimbRoute } from './signal-hub';

const colors = [2,3,5] as const;
const sites = [
  { name:'Alameda das Flores', x:93, z:27 },
  { name:'Pátio do Cacau', x:77, z:117 },
  { name:'Rua dos Armazéns', x:-93, z:-99 },
];

export function buildRoofRoutes(layout: ArenaLayout) {
  const buildings:Platform[]=[];
  const rails:Rail[]=[
    {start:[12.3,14.83,77.05],end:[12.3,9.83,68.36],sag:.32},
    {start:[5.87,15.13,88.2],end:[1.92,10.83,88.4],sag:.16},
  ];
  const climbs:ClimbRoute[]=[
    {foot:[16.24,0,66.7],top:[16.24,9.025,66.7],exit:[14.72,9,66.7],label:'Escada · Galeria da Baixa'},
    {foot:[20.74,0,86.2],top:[20.74,14.025,86.2],exit:[19.22,14,86.2],label:'Escada · Mirante do Sinal'},
    {foot:[-4.25,0,85.26],top:[-4.25,10.025,85.26],exit:[-4.25,10,86.8],label:'Escada · Cobertura da Rádio'},
  ];
  for (const {name,x,z} of sites) {
    const heights=[4.1,5.2,4.45];
    const roofs=heights.map((h,i):Platform=>({
      x:x+(i-1)*10.8,z,w:7.05,d:7.1,h,zone:colors[i],building:i===1?'market':'home',
      parkour:true,surface:'concreto',
    }));
    if(roofs.some(roof=>layout.platforms.some(rect=>
      Math.abs(rect.x-roof.x)<(rect.w+roof.w)/2+.12 && Math.abs(rect.z-roof.z)<(rect.d+roof.d)/2+.12))) continue;
    buildings.push(...roofs);
    for(const [i,roof] of roofs.entries()) {
      const face=z+roof.d/2+.23;
      climbs.push({
        foot:[roof.x+.92,0,face], top:[roof.x+.92,roof.h+.025,face], exit:[roof.x+.92,roof.h,z+2.12],
        label:'Escada de serviço · '+name,
      });
      if(i===0) continue;
      const previous=roofs[i-1];
      // A frente de cada laje fica livre para o salto e o cabo ocupa a faixa de trás.
      rails.push({
        start:[previous.x+previous.w/2-.52,previous.h+.8,z-2.16],
        end:[roof.x-roof.w/2+.52,roof.h+.8,z-2.16],
        sag:.25,
      });
    }
  }
  return {buildings,rails,climbs};
}
