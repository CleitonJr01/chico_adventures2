import {Vector3,Quaternion} from 'three';
import {smoothstep as ease,lerpAngle} from '../engine/math';
import {holdMeal} from './rig';

const up=new Vector3(0,1,0);
const ramp=(t,start,end)=>ease((t-start)/(end-start));

// The simulation keeps Chico on a walkable spot. The animation moves the rig
// onto the mattress and back, without pushing a standing capsule through it.
export function createInteriorActions({player,camera,clock,hud},venues){
  let action;
  const m=player.m,focus=new Vector3(),eye=new Vector3(),food=new Vector3(),mouth=new Vector3();
  const fwd=new Vector3(),side=new Vector3();
  const previousView=new Quaternion();
  function start(sleep,shop=null){
    if(action)return;
    const {plate,meal,floor}=shop??venues;
    const {bedX}=venues;
    const yaw=sleep?Math.PI/2:plate.yaw;
    fwd.set(Math.sin(yaw),0,Math.cos(yaw));
    side.crossVectors(up,fwd);
    const goal=sleep?new Vector3(bedX+1.42,floor,.48):
      new Vector3(plate.x,floor,plate.z).addScaledVector(fwd,-.72);
    if(shop?.delivery)goal.copy(player.pos);
    const start=player.pos.clone();
    const distance=start.distanceTo(goal);
    const walk=Math.max(.38,distance/2.55);
    const heading=distance>.38?Math.atan2(goal.x-start.x,goal.z-start.z):yaw;
    action={sleep,shop,plate,meal,floor,walk,heading,start,goal,yaw,initial:player.yaw,t:0,duration:sleep?4.5:2.95,applied:false};
    player.vel.set(0,0,0);
    player.lock=null;
    player.gesture=null;
    player.brake=0;
    player.previous.copy(player.pos);
  }
  function reset(){
    if(!action)return;
    if(action.meal){
      const dish=action.meal;
      dish.position.copy(action.plate);
      dish.rotation.set(0,action.plate.yaw-Math.PI,0);
      dish.scale.setScalar(1);
      dish.visible=!action.shop?.delivery;
    }
    venues.quilt.visible=false;
    m.hips.rotation.set(0,0,0);
    m.head.rotation.y=0;
    m.g.position.copy(player.pos);
    m.g.rotation.y=player.yaw;
    action=null;
  }
  function step(dt){
    if(!action)return;
    const a=action;
    if(a.shop && player.st!=='free'){reset();return;}
    a.t+=dt;
    const t=a.t-a.walk;
    player.pos.lerpVectors(a.start,a.goal,ramp(a.t,0,a.walk));
    const approach=lerpAngle(a.initial,a.heading,ramp(a.t,0,.34*a.walk));
    player.yaw=lerpAngle(approach,a.yaw,ramp(a.t,a.walk*.6,a.walk));
    player.previous.copy(player.pos);
    if((!a.shop||a.shop.delivery) && !a.applied && t>=(a.sleep?2.44:2.04)){
      a.applied=true;
      player.hp=player.mhp;
      if(a.sleep)clock.seconds=(Math.floor(clock.seconds/360)+1)*360+8;
      else player.fieldBoost=25;
    }
    if(t>=a.duration){
      reset();
      if(!a.shop||a.shop.delivery)hud.message(a.sleep?'Bom dia, Chico!':'Vida cheia • impulso por 25 s');
    }
  }
  function rest(t){
    const sit=ramp(t,0,.68)-ramp(t,3.79,4.49);
    const lie=ramp(t,.58,1.54)-ramp(t,2.94,3.84);
    const breath=Math.sin((t-1.5)*5)*lie;
    venues.quilt.drape(ramp(t,1.4,1.94)-ramp(t,2.61,3.02),breath);
    m.g.position.x-=.718*sit+.702*lie;
    m.g.rotation.y=(1-lie)*Math.PI/2;
    m.hips.position.y=.383+.112*sit+.011*lie;
    m.hips.rotation.x=-Math.PI*.5*lie;
    m.torso.rotation.x=.14*(1-lie)+.363*lie+breath*.015;
    m.head.rotation.x=-.09*(1-lie)-.37*lie;
    m.head.rotation.y=.16*lie;
    m.head.rotation.z=.06*lie;
    for(const [hip,knee,arm,elbow,s] of [[m.hpL,m.knL,m.sL,m.eL,1],[m.hpR,m.knR,m.sR,m.eR,-1]]){
      hip.rotation.set(-1.47*(sit-lie)-.04*lie,0,-s*.04*lie);
      knee.rotation.x=1.45*(sit-lie)+.154*lie;
      arm.rotation.set(.19*(sit-lie)-.025*lie,0,s*(.09+.15*(sit-lie)));
      elbow.rotation.set(-.32+.26*lie,0,-s*.32*lie);
    }
    focus.set(venues.bedX+.35,venues.floor+1,.43);
    eye.set(venues.bedX+3.17,venues.floor+2.75,1.79);
  }
  function eat(t){
    const {plate,meal,floor}=action;
    const grab=ramp(t,0,.53),lift=ramp(t,.53,1.19);
    const bite=ramp(t,1.2,1.46)+ramp(t,1.91,2.13);
    const chew=Math.sin((t-1.2)*18)*ramp(t,1.2,1.42)*(1-ramp(t,2.35,2.72));
    const lower=ramp(t,1.46,1.69)-ramp(t,1.7,1.96);
    const release=ramp(t,2.1,2.87);
    m.torso.rotation.x=.085+.35*grab*(1-lift)+.042*chew;
    m.head.rotation.x=.18*grab*(1-release)-.32*lift*(1-release)+.052*chew;
    m.head.rotation.z=.048*chew;
    const shake=meal.name==='shake';
    mouth.set(0,shake?1.158:1.21,shake?.432:.41);
    mouth.y-=lower*(shake?.034:.091);
    mouth.z+=lower*.048;
    mouth.applyAxisAngle(up,player.yaw).add(player.pos);
    food.set(plate.x,floor+plate.y,plate.z).lerp(mouth,lift);
    food.y+=Math.sin(lift*Math.PI)*.085;
    food.addScaledVector(fwd,-.105*ramp(t,.4,.6)*(1-lift));
    meal.position.copy(food);
    meal.position.y-=floor;
    meal.rotation.x=0;
    meal.rotation.y=plate.yaw-Math.PI;
    meal.rotateX((shake?-.36:-.16)*lift);
    meal.scale.setScalar(shake?1:1-.28*bite);
    meal.visible=t<2.12;
    holdMeal(m,food,grab*(1-release),shake?.162:.205);
    focus.copy(player.pos).addScaledVector(fwd,.24);
    focus.y+=1.15;
    eye.copy(focus).addScaledVector(fwd,1.28).addScaledVector(side,.874);
    eye.y+=.51;
  }
  function draw(){
    if(!action)return;
    const a=action,t=a.t-a.walk;
    m.g.visible=true;
    const walk=Math.sin(Math.PI*ramp(a.t,0,a.walk))*Math.min(1,a.start.distanceTo(a.goal)*2);
    if(t<0){
      const stride=walk*Math.sin(a.t*14);
      m.hpL.rotation.x=-.73*stride;
      m.hpR.rotation.x=.73*stride;
      m.knL.rotation.x=Math.max(0,stride)*.78;
      m.knR.rotation.x=Math.max(0,-stride)*.78;
      m.sL.rotation.x=.56*stride;m.sR.rotation.x=-.56*stride;
      return;
    }
    if(a.sleep)rest(t);else eat(t);
    const blend=ramp(t,0,.41)*(1-ramp(t,a.duration-.42,a.duration));
    previousView.copy(camera.quaternion);
    const offset=eye.sub(focus);
    offset.multiplyScalar(Math.max(1,Math.min(1.48,.94/camera.aspect)));
    camera.position.lerp(eye.add(focus),blend);
    camera.position.y+=Math.sin(Math.PI*blend)*.72;
    camera.lookAt(focus);
    camera.quaternion.slerp(previousView,1-blend);
  }
  return {start,reset,step,draw,get busy(){return !!action;},get sleeping(){return action?.sleep;}};
}
