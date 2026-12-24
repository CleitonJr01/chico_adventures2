import {Vector3} from 'three';
import {inRiver} from './river';

export function rideCentre(out,pos,yaw,offset){
  return out.set(pos.x+offset*Math.sin(yaw),pos.y,pos.z+offset*Math.cos(yaw));
}

export function rideBody(physics,size,offset=0){
  const solid=physics.solidBox(size);
  const probe=physics.chassis(...size,solid.handle);
  const start=new Vector3(),centre=new Vector3(),next=new Vector3(),candidate=new Vector3();
  const reach=offset+Math.hypot(size[0],size[2])/2;
  const originalCentre=new Vector3();
  let initialYaw;
  // A traffic car may have moved into the chassis since the previous tick.
  // Only allow separation from that contact, still testing every other solid.
  function separating(handle,yaw){
    const before=probe.contact?.(handle,originalCentre,initialYaw);
    if(!before||before.distance>=0)return false;
    const after=probe.contact(handle,centre,yaw);
    return after&&after.distance>before.distance+.00001&&probe(centre,yaw,handle)===undefined;
  }
  function clear(pos,yaw){
    rideCentre(centre,pos,yaw,offset);
    if(inRiver(pos.x,pos.z)||inRiver(centre.x,centre.z))return false;
    const handle=probe(centre,yaw);
    return handle===undefined||separating(handle,yaw);
  }

  // Remove only the component pushing into the obstacle. This also gives
  // the outer corner of a turning chassis room to swing away from a wall.
  function resolve(pos,yaw){
    for(let i=0;i<2;i++){
      rideCentre(centre,pos,yaw,offset);
      if(inRiver(centre.x,centre.z)||inRiver(pos.x,pos.z))return false;
      const handle=probe(centre,yaw);
      if(handle===undefined)return true;
      const contact=probe.contact?.(handle,centre,yaw);
      if(!contact)return false;
      if(contact.distance<-.14)return separating(handle,yaw);
      const {x,z}=contact.normal1;
      const horizontal=x*x+z*z;
      if(horizontal<.8)return false;
      const push=(.002-contact.distance)/horizontal;
      pos.x+=x*push;pos.z+=z*push;
    }
    return clear(pos,yaw);
  }

  function move(p,speed,rotation,dt){
    start.copy(p.pos);
    next.copy(start);
    initialYaw=p.yaw;
    rideCentre(originalCentre,start,initialYaw,offset);
    const steps=Math.max(1,Math.ceil((Math.abs(speed*dt)+Math.abs(rotation)*reach)/.1));
    const travel=speed*dt/steps,angle=rotation/steps;
    let stopped=false;
    for(let i=0;i<steps;i++){
      const yaw=p.yaw+angle;
      candidate.set(next.x+Math.sin(yaw)*travel,next.y,next.z+Math.cos(yaw)*travel);
      if(resolve(candidate,yaw)){
        next.copy(candidate);
        p.yaw=yaw;
      }else if(angle&&clear(next,yaw)){
        p.yaw=yaw;
      }else{
        // A tight turn can be blocked even when backing out is safe.
        candidate.set(next.x+Math.sin(p.yaw)*travel,next.y,next.z+Math.cos(p.yaw)*travel);
        if(!clear(candidate,p.yaw)){stopped=true;break;}
        next.copy(candidate);
      }
    }
    p.vel.set((next.x-start.x)/dt,p.vel.y,(next.z-start.z)/dt);
    physics.move(p,dt,1);
    // At pavement seams a downward ground snap can consume the entire
    // horizontal step. Retry just the missing distance with a full capsule
    // sweep, keeping the character controller's height and map bounds.
    next.y=p.pos.y;
    if(p.grounded&&Math.abs(start.y-next.y)<.025&&p.pos.distanceToSquared(next)>.0001&&
       physics.ridePathClear?.(p,p.pos,next)&&clear(next,p.yaw)){
      p.pos.copy(next);
    }
    // Rapier may slide Chico sideways against a pedestrian or a curb.
    // Keep gravity and a safe pivot even when that would clip the chassis.
    if(!clear(p.pos,p.yaw)){
      p.pos.x=start.x;p.pos.z=start.z;
      if(!clear(p.pos,p.yaw))p.yaw=initialYaw;
    }
    const dx=p.pos.x-start.x,dz=p.pos.z-start.z;
    const progress=(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))*Math.sign(speed);
    if(stopped||progress<.0001){
      p.vel.x=p.vel.z=0;
      return 0;
    }
    p.vel.x=dx/dt;p.vel.z=dz/dt;
    const ratio=Math.min(1,progress/Math.abs(speed*dt));
    // Glancing contacts bleed speed gradually; a head-on stop never
    // injects reverse throttle or makes the wheels oscillate.
    return ratio<.1?0:speed*Math.exp(-6*(1-ratio)*dt);
  }
  return {solid,move,offset};
}
