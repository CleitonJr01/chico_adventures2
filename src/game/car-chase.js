import {MathUtils,Vector3} from 'three';
import {inRiver} from './river';
import {streetVehicles} from './street-vehicles';

const spec={...streetVehicles[0],color:0x302840};
const [width,,length]=spec.size;
const count=[0,1,1,2,2,3];
const {clamp}=MathUtils;

// Use the direction of travel, including reversing, to pick the current street.
function approach(streets,player){
  const {vel,pos}=player;
  const axis=Math.abs(vel.x)>Math.abs(vel.z)?'x':'z',side=axis==='x'?'z':'x';
  const speed=Math.abs(vel[axis]);
  if(speed<6 || Math.abs(vel[side])>speed*.42)return;
  const road=streets.find(r=>r.axis===axis && Math.abs(pos[side]-r.at)<r.width/2 &&
    pos[axis]>=r.min && pos[axis]<=r.max);
  if(road)return {road,axis,side,speed,sign:Math.sign(vel[axis])};
}

export function createCarChase({city,physics,player,bounds,streets=[],damage,notify}){
  const cars=[],next=new Vector3(),door=new Vector3();
  const barriers=[],markers=[],aim=new Vector3();
  let dispatch=0,blockDelay=0;
  function create(block=false){
    const group=city.createPatrol(spec),box=physics.solidBox(spec.size);
    markers.push({group,block});
    return {group,box,probe:physics.chassis(...spec.size,box.handle),route:[]};
  }
  function retire(car){
    car.group.visible=false;
    car.box.set(car.group.position,0,false);
    car.route.length=0;
    car.passing=0;
  }
  function clear(){
    for(const car of cars)retire(car);
    for(const car of barriers)retire(car);
    dispatch=blockDelay=0;
  }
  function blocked(car,pos,yaw){
    return pos.x<bounds.minX+2 || pos.x>bounds.maxX-2 || pos.z<bounds.minZ+2 || pos.z>bounds.maxZ-2 ||
      inRiver(pos.x,pos.z) || car.probe(pos,yaw)!==undefined;
  }
  function spawn(car,index,lane){
    const g=car.group;
    const heading=player.vel.lengthSq()>4?Math.atan2(player.vel.x,player.vel.z):player.yaw;
    for(const turn of [0,.14,-.14,.35,-.35,.78,-.78,1.57,-1.57]){
      const yaw=heading+turn,d=15+index*6;
      next.set(player.pos.x-Math.sin(yaw)*d,player.pos.y,player.pos.z-Math.cos(yaw)*d);
      if(lane && index>0){
        const {road,side}=lane;
        const flank=(player.pos[side]>road.at?-1:1)*(index===2?-1:1);
        next[side]=road.at+flank*(road.width/2-1.55);
      }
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
  // One driver overtakes on the open side. A second can flank from the
  // opposite lane, while the rest stay behind and follow the observed route.
  function intercept(car,index,level,lane){
    if(!lane || (level>=3 && index===0))return;
    const {road,axis,side,speed,sign}=lane;
    const p=car.group.position,along=(p[axis]-player.pos[axis])*sign;
    if(along < -46 || along>15 || Math.abs(p[side]-road.at)>road.width/2)return;
    if(car.road!==road || car.sign!==sign || !car.passing){
      car.cutting=false;
      car.road=road;
      car.sign=sign;
      car.passing=(player.pos[side]>road.at?-1:1)*(index===2?-1:1);
    }
    if(along>=6)car.cutting=true;
    if(along<1)car.cutting=false;
    const passing=!car.cutting;
    const lateral=player.pos[side]+(passing?car.passing*2.85:0);
    const edge=road.width/2-width/2-.15;
    aim.copy(player.pos);
    aim[side]=clamp(lateral,road.at-edge,road.at+edge);
    if(passing && Math.abs(aim[side]-player.pos[side])<2.25)return;
    aim[axis]=p[axis]+sign*(passing?9:6);
    if(aim[axis]<road.min+2 || aim[axis]>road.max-2 || !physics.unobstructed(p,aim,1.8))return;
    return passing?26+level:Math.max(4,speed-5);
  }
  function drive(car,dt,level,lastSeen,index,lane){
    const {group:g,route}=car,p=g.position;
    // Follow observed turns instead of cutting through the inside of a block.
    if(!route.length || route.at(-1).distanceToSquared(lastSeen)>2.5**2){
      route.push(lastSeen.clone());
      if(route.length>28)route.shift();
    }
    while(route.length>1 && p.distanceToSquared(route[0])<4**2)route.shift();
    const pace=intercept(car,index,level,lane);
    if(pace)route.length=0;
    else car.passing=0;
    const target=pace?aim:route[0],gap=p.distanceTo(target);
    const angle=Math.atan2(target.x-p.x,target.z-p.z)-g.rotation.y;
    const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
    car.reverse-=dt;
    car.cooldown-=dt;
    const reversing=car.reverse>0;
    const maxTurn=dt*clamp(Math.abs(car.speed)*.55,.5,2.8);
    const yaw=g.rotation.y+clamp(turn,-maxTurn,maxTurn);
    const desired=reversing?-5:gap<1?0:Math.min(pace??21+level,Math.max(5,32-14*Math.abs(turn)));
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
  function roadblocks(dt,level,outdoors,lane){
    blockDelay-=dt;
    for(const car of barriers){
      if(!car.group.visible)continue;
      car.parked=player.driving?0:car.parked+dt;
      const dist=car.group.position.distanceToSquared(player.pos);
      if(!outdoors || level<3 || dist>82**2 || (car.parked>6 && dist>30**2))retire(car);
    }
    if(!lane || level<3 || blockDelay>0 || barriers.some(c=>c.group.visible))return;
    const {road,axis,side,sign}=lane;
    const firstSide=player.pos[side]>road.at?1:-1;
    const yaw=axis==='x'?0:Math.PI/2;
    blockDelay=.6;
    // Stagger both halves so a driver can weave through or turn off.
    for(let i=0;i<(level===3?1:2);i++){
      const car=barriers[i]??=create(true);
      const start=i?barriers[0].distance+(level===5?12:17):48;
      for(let d=start;d<=start+(i?5:14);d+=2){
        next.copy(player.pos);
        next[axis]+=sign*d;
        next[side]=road.at+firstSide*(i?-1:1)*road.width*.24;
        if(next[axis]<road.min+3 || next[axis]>road.max-3)break;
        if(streets.some(r=>r.axis!==axis && Math.abs(r.at-next[axis])<r.width/2+2))continue;
        if(blocked(car,next,yaw))continue;
        car.group.position.copy(next);
        car.group.rotation.y=yaw;
        car.group.visible=true;
        car.parked=0;
        car.distance=d;
        car.box.set(next,yaw);
        break;
      }
      if(!car.group.visible)break;
    }
    if(barriers[0].group.visible){
      blockDelay=level===3?22:level===4?15:10;
      notify?.('BLOQUEIO À FRENTE');
    }
  }
  function step(dt,level,outdoors,lastSeen,unseen){
    dispatch-=dt;
    const lane=outdoors && player.driving && unseen<.3 && level>=2 ? approach(streets,player) : null;
    roadblocks(dt,level,outdoors,lane);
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
        drive(car,dt,level,lastSeen,i,lane);
      }
    }
    if(!outdoors || !player.driving || dispatch>0 || unseen>3)return;
    for(let i=0;i<count[level];i++){
      const car=cars[i]??=create();
      if(car.group.visible)continue;
      dispatch=spawn(car,i,lane)?1.4:.35;
      break;
    }
  }
  function seesPlayer(){
    const sees=({group:g,parked})=>g.visible && parked<1.5 &&
      g.position.distanceToSquared(player.pos)<42**2 && Math.abs(g.position.y-player.pos.y)<4 &&
      physics.unobstructed(g.position,player.pos,1.8);
    return cars.some(sees) || barriers.some(sees);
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
  return {step,clear,seesPlayer,exitPoint,markers,get active(){return cars.some(c=>c.group.visible);}};
}
