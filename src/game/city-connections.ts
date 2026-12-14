import type { ArenaLayout } from './arena-layout';
import { districtRoads, type CityDistrict, type StreetPoint } from './city-districts';
import { localParks, localShops } from './city-places';
import { streetSize } from './street-vehicles';

const cell = 2.5;
export const avenueWidth = 5.2;
export const avenueWalk = 1.15;
const moves = [[0,-1],[1,0],[0,1],[-1,0]] as const;

type Rectangle = { x:number; z:number; w:number; d:number };
type Entrance = { at:StreetPoint; outside:StreetPoint; district:number; used?:boolean };
export type Avenue = {
  from: string; to: string;
  width: number;
  points: readonly StreetPoint[];
};
type Neighborhood = Pick<CityDistrict,'id'|'road'>;

export function avenueSegments(points: readonly StreetPoint[]) {
  return points.slice(1).map(([x,z],i) => {
    const [sx,sz] = points[i];
    return { x:(x+sx)/2, z:(z+sz)/2, horizontal:z===sz, length:Math.hypot(x-sx,z-sz) };
  });
}

function mergeStraight(points: StreetPoint[]) {
  return points.filter(([x,z],i) => {
    if(i===0 || i===points.length-1) return true;
    const [prevX,prevZ]=points[i-1], [nextX,nextZ]=points[i+1];
    return !((prevX===x && x===nextX) || (prevZ===z && z===nextZ));
  });
}

export function connectCity(layout: ArenaLayout, neighborhoods: readonly Neighborhood[]) {
  const size=Math.ceil(layout.radius/cell)*2+1, mid=(size-1)/2;
  const coordinate=(i:number)=>[(i%size-mid)*cell,(Math.floor(i/size)-mid)*cell] as const;
  const index=(x:number,z:number)=>(Math.round(z/cell)+mid)*size+Math.round(x/cell)+mid;
  const length=size*size;
  const blocks: Rectangle[] = [
    ...layout.platforms.filter((p)=>(p.base??0)<3.25),
    ...(layout.ramps??[]),
    ...layout.jumpPads.map(({x,z})=>({x,z,w:4.2,d:4.2})),
    ...localParks,
    ...localShops.map(({x,z})=>({x,z,w:6.6,d:6.6})),
    {x:-35.5,z:48,w:13,d:11},
  ];
  const rings = neighborhoods.map(districtRoads);
  const localRoads = rings.flat();
  const within = ([x,z]:StreetPoint, rect:Rectangle, padding:number) =>
    Math.abs(x-rect.x)<rect.w/2+padding && Math.abs(z-rect.z)<rect.d/2+padding;
  const blocked = (position:StreetPoint,padding:number) => blocks.some(rect=>within(position,rect,padding));
  const newRoads:Avenue[]=[];
  const network=new Set([0]);
  const used=Array.from({length:neighborhoods.length},()=>0);
  const occupied=new Set<string>();

  function routeAvenues(width: number) {
    const roadClearance = width / 2 + .15;
    const routes=rings.map((roads,i)=>roads.flatMap((segment,side)=>{
      const normal=moves[side];
      const center=segment.horizontal?segment.x:segment.z;
      const samples=[0,-1,1,-2,2,-3,3].map(step=>Math.round(center/cell)*cell+step*cell)
        .filter(at=>Math.abs(at-center)<segment.length*.5-4);
      return samples.flatMap((along):Entrance[]=>{
        const edge: StreetPoint=segment.horizontal?[along,segment.z]:[segment.x,along];
        const outside=coordinate(index(edge[0]+normal[0]*8.2,edge[1]+normal[1]*8.2));
        if (Math.hypot(...outside)>=layout.radius-5) return [];
        const turn: StreetPoint=segment.horizontal?[along,outside[1]]:[outside[0],along];
        for(let t=.18;t<=1;t+=.16) {
          const sample = [edge[0]+(turn[0]-edge[0])*t,edge[1]+(turn[1]-edge[1])*t] as const;
          if(blocked(sample,roadClearance)) return [];
          if(rings.some((other,j)=>j!==i&&other.some(rect=>within(sample,rect,roadClearance)))) return [];
        }
        return [{at:edge,outside,district:i,used:occupied.has(edge.join(','))}];
      });
    }));
    const grid=new Uint8Array(length);
    for(let i=0;i<length;i++){
      const at=coordinate(i);
      grid[i]=Number(Math.hypot(...at)>layout.radius-6 || blocked(at,roadClearance) ||
        localRoads.some(rect=>within(at,rect,roadClearance)));
    }
    const eligible=routes.map(doors=>doors.filter(({outside})=>!grid[index(...outside)]));
    const entrances=new Map<number,Entrance>();
    for(const entry of eligible.flat()) entrances.set(index(...entry.outside),entry);

    const parent=new Int32Array(length), depth=new Uint16Array(length);
    const edges=new Int8Array(length*4);
    const open=new Int32Array(length);
    function find(fromDistrict:number, mayJoin:(id:number)=>boolean){
      parent.fill(-1);
      let end=0;
      for(const gate of eligible[fromDistrict]){
        if(gate.used) continue;
        const id=index(...gate.outside);
        if(parent[id]>=0) continue;
        parent[id]=id;
        depth[id]=0;
        open[end++]=id;
      }
      for(let head=0;head<end;head++){
        const id=open[head], p=coordinate(id);
        const gate=entrances.get(id);
        if(gate && !gate.used && gate.district!==fromDistrict && mayJoin(gate.district) && depth[id]>=2) {
          const path:StreetPoint[]=[gate.outside];
          let cursor=id;
          while(parent[cursor]!==cursor) {
            cursor=parent[cursor];
            path.push(coordinate(cursor));
          }
          const source=eligible[fromDistrict].find(candidate=>index(...candidate.outside)===cursor);
          if(!source) continue;
          path.reverse();
          return { source, gate, points:mergeStraight([source.at,...path,gate.at]) };
        }
        for(const [direction,[dx,dz]] of moves.entries()) {
          if((dx<0 && id%size===0)||(dx>0&&id%size===size-1)) continue;
          const next=id+dx+dz*size;
          if(next<0 || next>=length || grid[next] || parent[next]>=0) continue;
          const edge=id*4+direction;
          if(!edges[edge]) {
            const between=[p[0]+dx*cell*.5,p[1]+dz*cell*.5] as const;
            edges[edge]=blocked(between,roadClearance) || localRoads.some(rect=>within(between,rect,roadClearance)) ? -1 : 1;
          }
          if(edges[edge]<0)continue;
          parent[next]=id;
          depth[next]=depth[id]+1;
          open[end++]=next;
        }
      }
      return null;
    }
    for(let pass=0;pass<neighborhoods.length-1;pass++){
      let shortest:ReturnType<typeof find>=null;
      let shortestLength=Infinity;
      for(const id of network){
        if(used[id]>=3)continue;
        const path=find(id,target=>!network.has(target));
        if(!path)continue;
        const distance=avenueSegments(path.points).reduce((sum,segment)=>sum+segment.length,0);
        if(distance<shortestLength){shortest=path;shortestLength=distance;}
      }
      if(!shortest)break;
      const {source,gate,points}=shortest;
      source.used=gate.used=true;
      occupied.add(source.at.join(','));
      occupied.add(gate.at.join(','));
      used[source.district]++;
      used[gate.district]++;
      network.add(gate.district);
      newRoads.push({from:neighborhoods[source.district].id,to:neighborhoods[gate.district].id,width,points});
    }
  }
  routeAvenues(avenueWidth);
  if(network.size<neighborhoods.length) routeAvenues(4.1);
  return newRoads;
}
