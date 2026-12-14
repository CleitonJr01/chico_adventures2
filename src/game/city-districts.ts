import type { ArenaLayout, Platform } from './arena-layout';
import { streetSize } from './street-vehicles';
import { localParks, localShops } from './city-places';

export type StreetPoint = readonly [number, number];
export type CityDistrict = {
  id: string;
  name: string;
  subtitle: string;
  accent: string;
  paving: number;
  x: number;
  z: number;
  road: readonly [StreetPoint, StreetPoint, StreetPoint, StreetPoint];
};

const plans = [
  { id:'estacao', name:'Vila da Estação', subtitle:'Armazéns e casas', center:[-13,-69], span:[37,28], zone:2, accent:'#ffdf87', paving:0xe6b382 },
  { id:'mercado', name:'Mercado do Norte', subtitle:'Avenida dos galpões', center:[38,-75], span:[40,28], zone:5, accent:'#ffd281', paving:0xe4a39c },
  { id:'leste', name:'Alameda das Flores', subtitle:'Bairro residencial', center:[93,-12], span:[30,37], zone:3, accent:'#9deec4', paving:0xe1c68b },
  { id:'viaduto', name:'Oficinas do Viaduto', subtitle:'Comércio e logística', center:[83,57], span:[37,26], zone:0, accent:'#9ee8ff', paving:0xbcd0e6 },
  { id:'alto', name:'Alto do Cacau', subtitle:'Moradias e telhados', center:[51,103], span:[31,25], zone:2, accent:'#ffe894', paving:0xf1be83 },
  { id:'jardins', name:'Jardins do Sul', subtitle:'Casas e praças', center:[-7,114], span:[32,23], zone:7, accent:'#cbe780', paving:0xd4c8a2 },
  { id:'radio', name:'Vila da Rádio', subtitle:'Ruas e oficinas', center:[-80,40], span:[15,15], zone:1, accent:'#f5afe9', paving:0xebc7c3 },
  { id:'oeste', name:'Conjunto do Oeste', subtitle:'Casas do pôr do sol', center:[-99,12], span:[30,35], zone:5, accent:'#ffb998', paving:0xe6bb9f },
  { id:'armazens', name:'Rua dos Armazéns', subtitle:'Entrepostos e pátios', center:[-92,-64], span:[17,15], zone:6, accent:'#a0e6f1', paving:0xb8c9e3 },
] as const;

export function districtRoads({ road }: Pick<CityDistrict, 'road'>) {
  return road.map(([x,z], i) => {
    const [ex,ez] = road[(i+1)%road.length];
    const horizontal = z === ez;
    return { x:(x+ex)/2, z:(z+ez)/2,
      w:Math.abs(ex-x)+streetSize.sidewalks, d:Math.abs(ez-z)+streetSize.sidewalks,
      horizontal, length:Math.hypot(ex-x,ez-z) };
  });
}

type Footprint = { x:number; z:number; w:number; d:number };
const intersects = (a:Footprint,b:Footprint, gap = 0) =>
  Math.abs(a.x-b.x) < (a.w+b.w)/2 + gap && Math.abs(a.z-b.z) < (a.d+b.d)/2 + gap;

const homeLot = (x:number,z:number,w:number,d:number,h:number,zone:number,home:boolean): Platform =>
  ({x,z,w,d,h,zone,parkour:false,surface:'concreto', building: home ? 'home' : 'market'});

export function addCityDistricts(layout: ArenaLayout, reserved: readonly (readonly [number,number,number])[],
  hubRoad: CityDistrict['road']) {
  const districts: CityDistrict[] = [];
  const buildings: Platform[] = [];
  const trafficFootprints: Footprint[] = districtRoads({ road: hubRoad });
  const blockers: Footprint[] = [
    ...layout.platforms.filter((p)=>(p.base??0)<3.35),
    ...(layout.ramps??[]),
    ...layout.jumpPads.map(({x,z})=>({x,z,w:4.4,d:4.4})),
    ...localParks,
    ...localShops.map(({x,z})=>({x,z,w:7,d:7})),
    {x:-35.5,z:48,w:13,d:10.6},
  ];
  const plates = [0,-4,4,-8,8,-12,12,-16,16,-22,22,-28,28,-36,36,-43,43];
  const offsets = plates.flatMap(dx=>plates.map(dz=>[dx,dz] as const)).sort((a,b)=>
    a[0]**2+a[1]**2-b[0]**2-b[1]**2);

  for (const [index, plan] of plans.entries()) {
    const sizes = [plan.span, [32,24], [29,20], [25,24], [23,19], [20,17], [17,15]] as const;
    const candidates = sizes.flatMap(([w,d], size)=>offsets.map(([dx,dz])=>({dx,dz,w,d,score:Math.hypot(dx,dz)+size*4})));
    candidates.sort((a,b)=>a.score-b.score);
    for (const {dx,dz,w:width,d:depth} of candidates) {
      const x=plan.center[0]+dx,z=plan.center[1]+dz;
      const l=x-width/2,r=x+width/2,n=z-depth/2,s=z+depth/2;
      const candidate:CityDistrict = {
        id:plan.id,name:plan.name,subtitle:plan.subtitle,accent:plan.accent,paving:plan.paving,x,z,
        road:[[l,n],[r,n],[r,s],[l,s]],
      };
      if (candidate.road.some(([px,pz])=>Math.hypot(px,pz)>layout.radius-10)) continue;
      if (districts.some(q=>Math.hypot(q.x-x,q.z-z)<29)) continue;
      const road=districtRoads(candidate);
      if (road.some(segment=>[...blockers,...trafficFootprints].some(rect=>intersects(segment,rect,.15)))) continue;
      districts.push(candidate);
      trafficFootprints.push(...road);
      const placements = [
        [-.29,-.21],[-.04,-.23],[.23,-.21],[-.25,.23],[.04,.26],[.31,.23],
        [-.31,-.75],[.02,-.76],[.32,-.75],[-.27,.75],[.07,.77],[.35,.75],
        [-.77,-.19],[-.77,.18],[.77,-.18],[.78,.18],
      ];
      const added:Platform[]=[];
      for (const [i,[a,b]] of placements.entries()) {
        const residential = index===1 ? i%3===0 : (i+index)%4!==0;
        const w = residential ? 5.1+(i%3)*.64 : 6.4+(i%3)*1.28;
        const d = residential ? 4.6+(i%2)*.66 : 5.1+(i%3)*.71;
        const h = residential ? 3.14+(i%3)*.66 : 5.8+(i%4)*1.17;
        const building=homeLot(x+a*width,z+b*depth,w,d,h,(plan.zone+i%3)%8,residential);
        if (Math.hypot(building.x,building.z)>layout.radius-10) continue;
        if (reserved.some(([px,,pz])=>Math.abs(px-building.x)<w/2+2.5 && Math.abs(pz-building.z)<d/2+2.5)) continue;
        if (blockers.some(rect=>intersects(building,rect,1.6)) ||
            trafficFootprints.some(rect=>intersects(building,rect,.72))) continue;
        added.push(building);
        blockers.push(building);
        if (added.length===8) break;
      }
      buildings.push(...added);
      break;
    }
  }
  return { districts, buildings, trafficFootprints };
}

export function fillStreetLots(layout: ArenaLayout, roads: readonly Footprint[], reserved: readonly (readonly [number,number,number])[]) {
  const existing: Footprint[] = [...layout.platforms, ...roads, ...(layout.ramps??[]), ...localParks,
    ...(layout.streets??[]).map(({x,z})=>({x,z,w:3.9,d:3.9})), {x:-35.5,z:48,w:14,d:12}];
  const sectors = Array.from({length:12},()=>0);
  const added: Platform[]=[];
  for(const {x,z,links} of layout.streets??[]) {
    const radius=Math.hypot(x,z);
    if(radius<38 || radius>layout.radius-17 || (links!==5 && links!==10)) continue;
    const sector=Math.floor((Math.atan2(z,x)+Math.PI)*12/(Math.PI*2))%12;
    if(sectors[sector]>=4) continue;
    for(const side of [-1,1]) {
      const lot=homeLot(x+(links===5?side*6.25:0),z+(links===10?side*6.25:0),
        5.4+(sector%3)*.52, 5.2+(sector%2)*.65,3.22+(sector%3)*.62,(sector+sectors[sector])%8,sectors[sector]!==2);
      if(reserved.some(([px,,pz])=>Math.abs(px-lot.x)<lot.w/2+2.8 && Math.abs(pz-lot.z)<lot.d/2+2.8)) continue;
      if(existing.some(rect=>intersects(lot,rect,1.1))) continue;
      if(layout.jumpPads.some(({x:px,z:pz})=>Math.hypot(px-lot.x,pz-lot.z)<8.5)) continue;
      if(layout.rails?.some(({start,end})=> {
        const dx=end[0]-start[0],dz=end[2]-start[2], span=dx*dx+dz*dz;
        const t=span?Math.max(0,Math.min(1,((lot.x-start[0])*dx+(lot.z-start[2])*dz)/span)):0;
        return Math.hypot(lot.x-start[0]-t*dx,lot.z-start[2]-t*dz)<4.3;
      })) continue;
      existing.push(lot);
      added.push(lot);
      sectors[sector]++;
      break;
    }
  }
  return added;
}

export function supportDecks(layout: ArenaLayout, roads: readonly Footprint[], reserved: readonly (readonly [number,number,number])[]) {
  const supports: Platform[]=[];
  for (const deck of layout.platforms) {
    const base=deck.base??0;
    if(deck.hidden || base<1.55 || deck.w<1.55 || deck.d<1.5) continue;
    const under=layout.platforms.filter(p=>p!==deck && p.h<=base+.09 && intersects(deck,p));
    if(under.some(p=>p.h>base-.20)) continue;
    const longByX=deck.w>=deck.d;
    for(const side of [-1,1]) {
      for(const cross of [-1,1]) {
        const x = deck.x + deck.w * (longByX ? side*.39 : cross*.36);
        const z = deck.z + deck.d * (longByX ? cross*.36 : side*.39);
        const baseFloor=under.filter(p=>Math.abs(p.x-x)<p.w/2-.15 && Math.abs(p.z-z)<p.d/2-.15)
          .reduce((height,p)=>Math.max(height,p.h),0);
        const support:Platform={x,z,w:.33,d:.33,h:base+.025,base:baseFloor,zone:4,building:'pier',surface:'metal',parkour:false};
        if (roads.some(rect=>intersects(support,rect,.2))) continue;
        if (layout.ramps?.some(rect=>intersects(support,rect,.65))) continue;
        if (reserved.some(([px,py,pz])=>py+.8>=baseFloor && py<base && Math.hypot(px-x,pz-z)<2.2)) continue;
        if (layout.rails?.some(({start,end})=> {
          const dx=end[0]-start[0],dz=end[2]-start[2], span=dx*dx+dz*dz;
          const t=span?Math.max(0,Math.min(1,((x-start[0])*dx+(z-start[2])*dz)/span)):0;
          const y=start[1]+(end[1]-start[1])*t;
          return y<base+.62 && y+1.75>baseFloor && Math.hypot(x-start[0]-t*dx,z-start[2]-t*dz)<1.2;
        })) continue;
        supports.push(support);
        break;
      }
    }
  }
  return supports;
}
