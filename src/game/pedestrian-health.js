import { animRig } from './rig';

export function resetWalker(body){
  body.hp=22;
  body.reaction=null;
  body.panic=0;
  body.rig.g.rotation.x=0;
}

export function hurtWalker(body,damage,source,report,vehicle=false){
  if(!body.hp || !body.rig.g.visible)return false;
  const g=body.rig.g;
  body.hp=Math.max(0,body.hp-damage);
  body.panic=6;
  body.phase=body.hp?'Hurt':'Dead';
  body.wait=0;
  if(body.phone)body.phone.visible=false;
  g.rotation.y=Math.atan2(source.x-g.position.x,source.z-g.position.z);
  const origin=g.position.clone();
  if(body.reaction)origin.y=body.reaction.origin.y;
  body.reaction={age:0,origin,point:origin.clone(),vehicle};
  if(!body.hp)body.crossingStarted=false;
  report(body.hp?1:2,!body.hp?'PEDESTRE MORTO':vehicle?'ATROPELAMENTO':'AGRESSÃO');
  return true;
}

export function advanceWalker(body,dt,player,physics){
  body.panic=Math.max(0,body.panic-dt);
  const a=body.reaction;
  if(!a)return;
  a.age+=dt;
  const {rig,hp}=body, g=rig.g;
  if(!hp && a.age>4){
    g.visible=false;
    if(a.age>35 && g.position.distanceToSquared(player.pos)>45**2 && body.points[0].distanceToSquared(player.pos)>45**2){
      g.position.copy(body.points[0]);
      body.next=1;body.dir=1;
      resetWalker(body);
    }
    return;
  }
  if(!hp && a.age>.65)return;
  const t=Math.min(1,a.age/(hp ? .32 : .56));
  const ease=1-(1-t)**3;
  const shift=ease*(a.vehicle?2.25:hp ? .24 : .72);
  const point=a.point.copy(a.origin);
  point.x-=Math.sin(g.rotation.y)*shift;
  point.z-=Math.cos(g.rotation.y)*shift;
  if(physics.freeToStand(point)&&physics.unobstructed(a.origin,point,.7))g.position.copy(point);
  g.position.y=a.origin.y+(a.vehicle ? .85 : .19)*4*t*(1-t)+(hp?0:.21*ease);
  g.rotation.x=hp?-.28*Math.sin(t*Math.PI):-1.53*ease;
  animRig(rig,{mode:hp?'hurt':'free',air:false,spd:0,vy:0},dt);
  if(hp && t===1){body.reaction=null;g.rotation.x=0;}
}

export function strikeWalkers(walkers,actor,attack,yaw,physics,report,fx,audio){
  let hit=false;
  const x=Math.sin(yaw),z=Math.cos(yaw);
  for(const body of walkers){
    const g=body.rig.g;
    if(!g.visible || !body.hp || actor.hit.has(g))continue;
    const dx=g.position.x-actor.pos.x,dz=g.position.z-actor.pos.z;
    const d=Math.hypot(dx,dz);
    if(d>attack.range+.28 || Math.abs(g.position.y-actor.pos.y)>1.75 ||
      (!attack.radial && dx*x+dz*z<-.15*d) || !physics.unobstructed(actor.pos,g.position,.82))continue;
    if(!hurtWalker(body,attack.dmg,actor.pos,report))continue;
    actor.hit.add(g);
    hit=true;
    fx.burst(g.position.x,g.position.y+.92,g.position.z,6,fx.SM2);
  }
  if(hit)audio.play('hit',{big:attack.dmg>=14,combo:0});
  return hit;
}
