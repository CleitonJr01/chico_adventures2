import type { Platform } from './arena-layout';
import type { PlannedBuilding } from './planned-city';
import type { ClimbRoute } from './signal-hub';

export type Landing = Platform & { kind: 'awning' | 'balcony' | 'bridge' | 'penthouse' };

export function facadeRoutes(buildings: PlannedBuilding[], climbs: ClimbRoute[], platforms: Platform[]) {
  const landings: Landing[] = [];
  function add(kind: Landing['kind'], x:number, z:number, w:number, d:number, h:number, base=h-.18) {
    const slab: Landing = {kind,x,z,w,d,h,base,zone:0,hidden:true,parkour:true,surface:'metal'};
    landings.push(slab);
    platforms.push(slab);
  }
  for (const [i,b] of buildings.entries()) {
    if (b.front !== 'north' && b.front !== 'south') continue;
    const side = b.front === 'north' ? -1 : 1;
    const wall = b.z + side*b.d/2;
    const left = b.x-b.w/2;
    const ladder = climbs.some(c => Math.abs(c.foot[0]-b.x)<b.w/2 && Math.abs(c.foot[2]-wall)<1);
    if (b.h>13 && !ladder) {
      const rear = b.z-side*b.d/2;
      climbs.push({ foot:[left+1.2,0,rear-side*.5], top:[left+1.2,b.h+.04,rear-side*.5],
        exit:[left+1.2,b.h,rear+side*1.25], label:'Escada de serviço' });
    }
    // Leave a clear shaft beside each street ladder. Stagger slabs so jumps can pass the next floor.
    const start = left+(ladder?2.2:.12);
    const span = left+b.w-start-.12;
    const levels = Math.max(2,Math.round(b.h/3.05));
    for(let n=1;n<levels;n++) {
      const offset = ((n+i)%2 ? .74 : .26)*span;
      add(n===1?'awning':'balcony',start+offset,wall+side*.92,span*.46,1.84,b.h*n/levels);
    }
    if (b.h>12 && i%3!==0) add('penthouse',b.x+b.w*.29,b.z,b.w*.33,b.d*.46,b.h+2.35,b.h);
    const prev = buildings[i-1];
    if (prev && i%3===0 && prev.front===b.front && Math.abs(prev.z-b.z)<1 && Math.abs(prev.h-b.h)<3) {
      const gap = left-prev.x-prev.w/2;
      if(gap>1 && gap<4) add('bridge',left-gap/2,b.z,gap,1.65,Math.min(prev.h,b.h));
    }
  }
  return landings;
}
