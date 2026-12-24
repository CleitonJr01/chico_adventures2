import {MathUtils,Vector3} from 'three';
import {inRiver} from './river';
import {streetVehicles} from './street-vehicles';

const spec={...streetVehicles[0],color:0x302840};
const [width,,length]=spec.size;
const count=[0,1,1,2,2,3];
const {clamp}=MathUtils;

export function createCarChase({city,physics,player,bounds,damage}){
  const cars=[],next=new Vector3(),door=new Vector3();
  let dispatch=0;
  function create(){
    const group=city.createPatrol(spec),box=physics.solidBox(spec.size);
    return {group,box,probe:physics.chassis(...spec.size,box.handle),route:[]};
  }
  function retire(car){
    car.group.visible=false;
    car.box.set(car.group.position,0,false);
    car.route.length=0;
  }
  function clear(){
    for(const car of cars)retire(car);
    dispatch=0;
  }
  function blocked(car,pos,yaw){
    return pos.x<bounds.minX+2 || pos.x>bounds.maxX-2 || pos.z<bounds.minZ+2 || pos.z>bounds.maxZ-2 ||
      inRiver(pos.x,pos.z) || car.probe(pos,yaw)!==undefined;
  }
  function spawn(car,index){
    const g=car.group;
    const heading=player.vel.lengthSq()>4?Math.atan2(player.vel.x,player.vel.z):player.yaw;
    for(const turn of [0,.14,-.14,.35,-.35,.78,-.78,1.57,-1.57]){
      const yaw=heading+turn,d=15+index*6;
      next.set(player.pos.x-Math.sin(yaw)*d,player.pos.y,player.pos.z-Math.cos(yaw)*d);
      if(blocked(car,next,yaw) || !physics.unobstructed(next,player.pos,1.8))continue;
      g.position.copy(next);
      g.rotation.y=yaw;
      g.visible=true;
      car.speed=12;
      car.reverse=car.cooldown=car.parked=0;
      car.box.set(next,yaw);
      return true;
    }
    return false;
  }
  // The player's car has no solid collider while occupied. Check both cars'
  // local axes so a side impact and a rear impact use the actual body sizes.
  function touches(pos,yaw){
    const [w,,d]=player.carSize;
    const dx=player.pos.x-pos.x,dz=player.pos.z-pos.z;
    const c=Math.abs(Math.cos(yaw-player.yaw)),s=Math.abs(Math.sin(yaw-player.yaw));
    function overlaps(a,x,z){
      return 2*Math.abs(dx*Math.cos(a)-dz*Math.sin(a))<x &&
        2*Math.abs(dx*Math.sin(a)+dz*Math.cos(a))<z;
    }
    return overlaps(yaw,width+c*w+s*d,length+s*w+c*d) &&
      overlaps(player.yaw,w+c*width+s*length,d+s*width+c*length);
  }
  function drive(car,dt,level,lastSeen){
    const {group:g,route}=car,p=g.position;
    // Follow observed turns instead of cutting through the inside of a block.
    if(!route.length || route.at(-1).distanceToSquared(lastSeen)>2.5**2){
      route.push(lastSeen.clone());
      if(route.length>28)route.shift();
    }
    while(route.length>1 && p.distanceToSquared(route[0])<4**2)route.shift();
    const target=route[0],gap=p.distanceTo(target);
    const angle=Math.atan2(target.x-p.x,target.z-p.z)-g.rotation.y;
    const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
    car.reverse-=dt;
    car.cooldown-=dt;
    const reversing=car.reverse>0;
    const maxTurn=dt*clamp(Math.abs(car.speed)*.55,.5,2.8);
    const yaw=g.rotation.y+clamp(turn,-maxTurn,maxTurn);
    const desired=reversing?-5:gap<1?0:Math.min(21+level,Math.max(5,28-14*Math.abs(turn)));
    car.speed+=clamp(desired-car.speed,-30*dt,12*dt);
    const travel=car.speed*dt;
    next.set(Math.sin(yaw)*travel,0,Math.cos(yaw)*travel).add(p);
    const obstacle=blocked(car,next,yaw);
    if(obstacle || touches(next,yaw)){
      if(!obstacle && car.cooldown<=0 && car.speed>6){
        car.cooldown=2.5;
        damage(4+level);
      }
      car.speed=0;
      car.reverse=reversing?0:.55;
      if(obstacle && route.length>1)route.shift();
      return;
    }
    p.copy(next);
    g.rotation.y=yaw;
    car.box.set(p,yaw);
    for(const {hub,radius} of g.userData.wheels)hub.rotation.x+=travel/radius;
  }
  function step(dt,level,outdoors,lastSeen,unseen){
    dispatch-=dt;
    for(const [i,car] of cars.entries()){
      if(!car.group.visible)continue;
      const distance=car.group.position.distanceToSquared(player.pos);
      if(!outdoors || distance>68**2 || i>=count[level])retire(car);
      else if(!player.driving){
        car.speed=0;
        car.route.length=0;
        car.parked+=dt;
        if(car.parked>6 && distance>30**2)retire(car);
      }else{
        car.parked=0;
        drive(car,dt,level,lastSeen);
      }
    }
    if(!outdoors || !player.driving || dispatch>0 || unseen>3)return;
    for(let i=0;i<count[level];i++){
      const car=cars[i]??=create();
      if(car.group.visible)continue;
      dispatch=spawn(car,i)?1.4:.35;
      break;
    }
  }
  function seesPlayer(){
    return cars.some(({group:g,parked})=>g.visible && parked<1.5 &&
      g.position.distanceToSquared(player.pos)<42**2 && Math.abs(g.position.y-player.pos.y)<4 &&
      physics.unobstructed(g.position,player.pos,1.8));
  }
  function exitPoint(units){
    for(const {group:g,parked} of cars){
      if(!g.visible || !parked || parked>5 || g.position.distanceToSquared(player.pos)<5**2)continue;
      for(const side of [-1,1]){
        door.set(side*1.8,.15,0).applyQuaternion(g.quaternion).add(g.position);
        if(!inRiver(door.x,door.z) && physics.freeToStand(door) &&
          !units.some(u=>u.pos.distanceToSquared(door)<3))return door;
      }
    }
  }
  return {step,clear,seesPlayer,exitPoint,get active(){return cars.some(c=>c.group.visible);}};
}
