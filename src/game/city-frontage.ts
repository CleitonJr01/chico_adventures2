import type { ArenaLayout, Platform } from './arena-layout';
import { avenueSegments, avenueWalk } from './city-connections';
import { districtRoads, type CityDistrict, type StreetPoint } from './city-districts';
import { localParks, localShops } from './city-places';
import { streetSize } from './street-vehicles';

export type Facing = 'north' | 'east' | 'south' | 'west';
const fronts = [
  ['north',0,-1], ['east',1,0], ['south',0,1], ['west',-1,0],
] as const;

export function planFrontages(layout: ArenaLayout, hub: Pick<CityDistrict,'road'>) {
  const walks: { from:StreetPoint; to:StreetPoint; width:number }[]=[];
  const local=[hub,...(layout.districts??[])].flatMap(districtRoads)
    .map(segment=>({...segment,width:streetSize.roadWidth,walk:1.05}));
  const avenues=(layout.avenues??[]).flatMap(({points,width})=>avenueSegments(points).map(segment=>({...segment,width,walk:avenueWalk})));
  const sidewalk = [...local,...avenues].flatMap(({x,z,horizontal,length,width,walk})=>
    [-1,1].map(side=>({x:x+(horizontal?0:side*(width+walk)/2),z:z+(horizontal?side*(width+walk)/2:0),horizontal,length})));
  const positions=(layout.streets??[]).flatMap(({x,z,links})=> {
    if(links===5)return [{x:x-1.46,z,horizontal:false,length:3.5},{x:x+1.46,z,horizontal:false,length:3.5}];
    if(links===10)return [{x,z:z-1.46,horizontal:true,length:3.5},{x,z:z+1.46,horizontal:true,length:3.5}];
    return [];
  });
  const walls=layout.platforms.filter(p=>(p.base??0)<2 && p.h>.35);
  function connect(x:number,z:number,w:number,d:number, facings: readonly (typeof fronts)[number][], site?:Platform) {
    let choice: { facing:Facing; from:StreetPoint; to:StreetPoint; width:number }|undefined;
    let limit=12.5;
    for(const [facing,dx,dz] of facings) {
      const from:StreetPoint=[x+dx*(w/2+.08),z+dz*(d/2+.08)];
      for(const path of [...sidewalk,...positions]) {
        const along=path.horizontal ? dx : dz;
        const orthogonal=path.horizontal ? z : x;
        const onSide=path.horizontal ? path.z : path.x;
        const tangent=path.horizontal ? from[0] : from[1];
        const mid=path.horizontal ? path.x : path.z;
        const align=Math.max(mid-path.length/2+.12,Math.min(mid+path.length/2-.12,tangent));
        const to:StreetPoint=path.horizontal?[align,path.z]:[path.x,align];
        const vx=to[0]-from[0],vz=to[1]-from[1],distance=Math.hypot(vx,vz);
        if(distance>.75 && (dx*vx+dz*vz)/distance<.52) continue;
        if((distance<.18 && along===0 && Math.abs(onSide-orthogonal)<.1) || distance>=limit) continue;
        const clipped=walls.some(wall=>{
          if(wall===site)return false;
          if(Math.abs(wall.x-(from[0]+to[0])/2)>(wall.w+Math.abs(vx))/2+.7 ||
             Math.abs(wall.z-(from[1]+to[1])/2)>(wall.d+Math.abs(vz))/2+.7)return false;
          for(let t=.06;t<=1;t+=.13) {
            if(Math.abs(wall.x-from[0]-vx*t)<wall.w/2+.62 && Math.abs(wall.z-from[1]-vz*t)<wall.d/2+.62) return true;
          }
          return false;
        });
        if(clipped)continue;
        choice={facing,from,to,width:site?1.45:1.9};
        limit=distance;
      }
    }
    if(choice)walks.push(choice);
    return choice?.facing;
  }
  const platforms=layout.platforms.map((p)=>{
    if(p.building==='home'||p.building==='market') {
      const facing=connect(p.x,p.z,p.w,p.d,fronts,p);
      return facing ? {...p,facing} : p;
    }
    return p;
  });
  for(const shop of localShops) connect(shop.x,shop.z,6,6,[fronts[3]]);
  for(const park of localParks) connect(park.x,park.z,park.w,park.d,fronts);
  return {platforms,walks};
}
