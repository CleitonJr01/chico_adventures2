import {Vector3} from 'three';

const closest=(list,p)=>list.reduce((a,b)=>p.distanceToSquared(a)<p.distanceToSquared(b)?a:b);
export function routineAt(hour,rain){
  if(hour>=196)return 'home';
  if(rain)return 'cover';
  if(hour<90)return 'work';
  if(hour<115)return 'lunch';
  if(hour<162)return 'square';
  return 'home';
}

// Each block shares the same pavement graph. Cache paths by destination,
// so the morning rush doesn't trigger a path search for every pedestrian.
export function citizenRoutes(mobility,plan,locations){
  const nodes=[],links=new Map(),cache=new Map();
  function connect(a,b){links.get(a).push(b);links.get(b).push(a);}
  for(const loop of mobility.sidewalks){
    const ring=[];
    loop.forEach((a,i)=>{
      const b=loop[(i+1)%loop.length];
      for(let j=0;j<4;j++)ring.push(a.clone().lerp(b,j/4));
    });
    for(const p of ring)links.set(p,[]);
    for(const [i,p] of ring.entries()){
      connect(p,ring[(i+1)%ring.length]);
      if(i%4===0)for(const q of nodes){
        if(p.distanceToSquared(q)<17**2&&(Math.abs(p.x-q.x)<.2||Math.abs(p.z-q.z)<.2))connect(p,q);
      }
    }
    nodes.push(...ring);
  }
  function directions(dest){
    if(cache.has(dest))return cache.get(dest);
    const next=new Map([[dest,null]]),queue=[dest];
    for(const a of queue)for(const b of links.get(a)){
      if(next.has(b))continue;
      next.set(b,a);queue.push(b);
    }
    cache.set(dest,next);return next;
  }
  const food=locations.filter(v=>['pizza','cafe','market'].includes(v.kind)).map(v=>new Vector3(...v.at));
  const plazas=plan.blocks.filter(b=>b.kind!=='urban').map(b=>new Vector3(b.x,.12,b.z+4));
  const doors=plan.buildings.filter(b=>['north','south'].includes(b.front)).map(b=>
    new Vector3(b.x,.13,b.z+(b.front==='north'?-1:1)*(b.d/2+1.1)));
  const covers=plan.landings.filter(a=>a.kind==='awning').map(a=>new Vector3(a.x,.13,a.z));

  return function destination(body,i,p,activity){
    if(!body.address){
      const points=body.points;
      body.address={
        home:closest(doors,points[i%4]),work:closest(doors,points[(i+2)%4]),
        lunch:closest(food,p),square:closest(plazas,p)
      };
    }
    if(body.activity!==activity||!body.route){
      const goal=activity==='cover'?closest(covers,p):body.address[activity];
      const start=closest(nodes,p),end=closest(nodes,goal),next=directions(end);
      const path=[];
      for(let a=start;a;a=next.get(a))path.push(a);
      path.push(goal);
      body.route=path;body.activity=activity;
    }
    const path=body.route;
    while(path.length>1&&p.distanceToSquared(path[0])<.36)path.shift();
    const tmp=body.waypoint??=new Vector3();
    tmp.copy(path[0]);
    if(path.length===1)tmp.x+=((i%5)-2)*.43;
    return tmp;
  };
}
