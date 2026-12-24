// Map uses X east and +Z south, with the camera's forward direction at the top.
const extent=100, scale=4;
export function localBearing(x,z,yaw) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return [x*c-z*s,x*s+z*c];
}
export function edgePoint(x,z,limit=84) {
  const f=limit/Math.max(limit,Math.abs(x),Math.abs(z));
  return [x*f,z*f];
}

function atlas(plan,climbs) {
  const map=document.createElement('canvas');
  const margin=64;
  const {minX,maxX,minZ,maxZ}=plan.bounds;
  const ox=margin-minX,oz=margin-minZ;
  map.width=(maxX-minX+2*margin)*scale;
  map.height=(maxZ-minZ+2*margin)*scale;
  const c=map.getContext('2d',{alpha:false});
  c.fillStyle='#19213a';c.fillRect(0,0,map.width,map.height);
  c.scale(scale,scale);c.translate(ox,oz);
  function rect(x,z,w,d,color){
    c.fillStyle=color;c.fillRect(x-w/2,z-d/2,w,d);
  }
  rect(0,137,275,12,'#267baf');
  for(const x of [-24,24])rect(x,137,4,11,'#e49677');
  for(const {x,z,w,d,kind} of plan.blocks){
    rect(x,z,w,d,'#8895af');
    rect(x,z,w-1,d-1,kind==='garden'?'#328c79':kind==='plaza'?'#a88175':'#48577b');
  }
  c.lineWidth=.34;c.strokeStyle='#657394';c.setLineDash([1.5,2]);
  for(const {axis,min,max,at} of plan.streets){
    c.beginPath();
    if(axis==='x'){c.moveTo(min,at);c.lineTo(max,at);}
    else{c.moveTo(at,min);c.lineTo(at,max);}
    c.stroke();
  }
  for(const {x,z,w,d,h} of plan.buildings){
    rect(x,z,w+.7,d+.7,'#272145');
    rect(x,z,w,d,h>20?'#b696ce':h>10?'#8084ba':'#707cac');
    rect(x,z-d/2+.3,w,.6,'#bcb8df');
  }
  for(const {foot:[x,,z]} of climbs){
    rect(x,z,2,2.3,'#29243e');
    for(const offset of [-.65,0,.65])rect(x,z+offset,1.4,.37,'#ffdb74');
  }
  return {map,ox,oz};
}

export function createMinimap({patrols=[],plan,climbs,life,player,enemies,jobs,mission,view}) {
  const panel=document.getElementById('radar');
  const canvas=panel.querySelector('canvas');
  const ctx=canvas.getContext('2d',{alpha:false});
  const {map,ox,oz}=atlas(plan,climbs);
  const ink='#140f2a';
  const mint='#9dfff2';
  let last=-Infinity;
  function shape(points,color,width=3){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
    ctx.lineWidth=width;ctx.strokeStyle=ink;ctx.stroke();
  }
  function symbol(x,z,color,kind){
    ctx.save();ctx.translate(Math.round(x),Math.round(z));
    if(kind==='target'){
      shape([[0,-13],[12,0],[0,13],[-12,0]],color);
      ctx.fillStyle=ink;ctx.fillRect(-4,-4,8,8);
    }else if(kind==='home'){
      shape([[-11,-1],[0,-10],[11,-1],[8,-1],[8,8],[-8,8],[-8,-1]],color);
      ctx.fillStyle=ink;ctx.fillRect(-2,2,4,6);
    }else if(kind==='work'){
      shape([[-9,-6],[9,-6],[9,7],[-9,7]],color);
      ctx.beginPath();ctx.moveTo(-8,-5);ctx.lineTo(0,1);ctx.lineTo(8,-5);
      ctx.lineWidth=2;ctx.stroke();
    }else if(kind==='pizza'){
      shape([[-8,-8],[9,-7],[-2,10]],color);
      ctx.fillStyle=ink;ctx.fillRect(-2,-4,4,4);
    }else{
      shape([[0,-7],[7,0],[0,7],[-7,0]],color);
    }
    ctx.restore();
  }
  return function radar(now,visible,tutorial){
    if(panel.hidden===visible)panel.hidden=!visible;
    if(!visible||now-last<1000/30)return;
    last=now;
    const yaw=view.yaw;
    const {x,z}=player.pos;
    const zoom=tutorial?3.5:player.driving?1.26:life.work.driving?1.45:2.45;
    ctx.setTransform(1,0,0,1,extent,extent);
    ctx.imageSmoothingEnabled=false;
    ctx.save();ctx.rotate(yaw);
    ctx.scale(zoom/scale,zoom/scale);
    ctx.drawImage(map,-(ox+x)*scale,-(oz+z)*scale);
    ctx.restore();
    const local=(a,b)=>localBearing((a-x)*zoom,(b-z)*zoom,yaw);
    function icon([a,,b],color,kind){
      const [u,v]=local(a,b);
      if(Math.max(Math.abs(u),Math.abs(v))<94)symbol(u,v,color,kind);
    }
    if(!tutorial){
      const home=life.venues.locations.find(v=>v.tier===life.profile.data.home);
      if(home)icon(home.at,mint,'home');
      jobs.routes.forEach(({start},i)=>icon(start,i?'#ff9b5c':'#58deff',i?'pizza':'work'));
    }
    for(const enemy of enemies){
      if(enemy.active&&enemy.hp>0)icon(enemy.pos.toArray(),'#ff4869','foe');
    }
    const goal=mission.destination;
    if(goal){
      const [a,,b]=goal;
      const [u,v]=edgePoint(...local(a,b));
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(u,v);
      ctx.setLineDash([4,5]);ctx.lineWidth=3;ctx.strokeStyle='#ffdf57';ctx.stroke();ctx.setLineDash([]);
      symbol(u,v,'#ffdf57','target');
    }
    for(const {group,block} of patrols){
      if(!group.visible || tutorial)continue;
      const [u,v]=edgePoint(...local(group.position.x,group.position.z),86);
      // Keep close threats outside Chico's arrow even during a collision.
      const distance=Math.hypot(u,v);
      const offset=distance>0?Math.max(1,16/distance+.8):1;
      ctx.save();
      ctx.translate(u*offset,v*offset);
      ctx.rotate(yaw+Math.PI-group.rotation.y);
      if(block){
        shape([[-5,-11],[5,-11],[5,11],[-5,11]],'#ffc443');
        ctx.fillStyle=ink;
        for(const y of [-7,1])ctx.fillRect(-5,y,10,4);
      }else{
        shape([[0,-10],[7,-4],[7,8],[-7,8],[-7,-4]],'#ff3855');
        ctx.fillStyle='#fff1df';
        ctx.fillRect(-4,-4,8,4);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.rotate(yaw+Math.PI-player.yaw);
    shape([[0,-14],[10,11],[0,7],[-10,11]],'#fffcf0',4);
    ctx.restore();
    const [nx,ny]=edgePoint(...localBearing(0,-150,yaw),85);
    ctx.fillStyle=ink;ctx.fillRect(nx-8,ny-9,16,18);
    ctx.font='bold 16px monospace';ctx.fillStyle=mint;ctx.textAlign='center';ctx.fillText('N',nx,ny+6);
  };
}
