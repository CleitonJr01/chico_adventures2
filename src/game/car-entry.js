import {MathUtils,Vector3} from 'three';
import {animRig,reachForDriver} from './rig';

const {smoothstep:e,lerp}=MathUtils;
export function driverDoorZ({model,size}){
  if(model==='bus'||model==='van')return size[2]*.352;
  if(model==='truck')return size[2]*.337;
  return model==='pickup'?.2:.05;
}
export const pullDuration=2.06;
const release=.97, landing=1.40;
const pulse=(t,a,b,c,d)=>e(t,a,b)*(1-e(t,c,d));

// All poses use the same door-local clock, independent of the camera and frame rate.
export function createCarEntry(driver,physics,fx,audio){
  const sill=new Vector3(), seat=new Vector3(), ground=new Vector3(), shoulder=new Vector3();
  const forward=new Vector3(), out=new Vector3(), candidate=new Vector3();
  let facing,side,time=0,active=false;
  function plan(car,sign,foot){
    const yaw=car.group.rotation.y;
    forward.set(Math.sin(yaw),0,Math.cos(yaw));
    out.set(sign*forward.z,0,-sign*forward.x);
    sill.copy(car.group.position).addScaledVector(out,car.spec.size[0]/2).addScaledVector(forward,driverDoorZ(car.spec));
    seat.copy(sill).addScaledVector(out,-.36);
    // Prefer a long diagonal fall behind the door. Never throw through street furniture.
    for (const [away,back] of [[1.72,1.42],[1.03,1.85],[1.92,.76],[.77,1.27]]){
      candidate.copy(sill).addScaledVector(out,away).addScaledVector(forward,-back);
      candidate.y=foot.y;
      shoulder.copy(foot).lerp(candidate,.5);
      if(!physics.freeToStand(candidate)||!physics.freeToStand(shoulder))continue;
      if(!physics.unobstructed(foot,candidate,.6))continue;
      ground.copy(candidate);
      ground.y=physics.floorAt?.(ground)??foot.y;
      facing=yaw-sign*Math.atan2(away-.35,back);
      side=sign;
      return true;
    }
    return false;
  }
  function start(){
    time=0;active=true;
    driver.g.visible=false;
  }
  function stop(){active=false;driver.g.visible=false;}
  function update(dt){
    if(!active)return;
    const prev=time,t=time+=dt;
    const g=driver.g;
    if(t<.55)return;
    g.visible=true;
    if(t>2.62){
      const run=e(t,2.62,3.1);
      g.rotation.y=facing+side*Math.PI*run;
      candidate.copy(forward).multiplyScalar(-1).addScaledVector(out,.55).normalize();
      candidate.multiplyScalar(run*dt*3.7).add(g.position);
      if(physics.freeToStand(candidate))g.position.copy(candidate);
      animRig(driver,{mode:'free',spd:run*3.7,vy:0,air:false},dt);
      if(t>6.5)stop();
      return;
    }
    const pull=e(t,.55,release), flight=MathUtils.clamp((t-release)/(landing-release),0,1);
    const settle=pulse(t,landing,1.50,1.50,1.75),rise=e(t,1.88,2.60);
    const push=pulse(t,1.75,2.13,2.13,2.59);
    const flail=pulse(t,.78,1.12,1.12,1.48);
    const seated=1-rise;
    // Propel the hips out of the seat, then let the feet swing after the torso.
    g.position.copy(seat).addScaledVector(out,.78*pull).addScaledVector(forward,-.42*pull);
    g.position.lerp(ground,flight);
    const floor=lerp(sill.y,ground.y,flight);
    const hipHeight=lerp(.75,.24,flight*flight)+.16*flight*(1-flight)-.06*settle+.38*rise;
    g.position.y=floor+hipHeight-.62;
    g.rotation.set(0,facing+side*(1-pull)*.89,0);
    driver.hips.rotation.set(0,0,side*(.12*flail+.08*settle));
    driver.torso.rotation.set(.38*(1-pull)-.46*flail-.52*seated*flight-.25*settle+1.05*push,side*.29*pull*seated,0);
    driver.head.rotation.set(-.14*(1-pull)+.33*flight*seated,.2*side*seated,0);
    for(const [arm,elbow,leg,knee,s] of [[driver.sL,driver.eL,driver.hpL,driver.knL,1],[driver.sR,driver.eR,driver.hpR,driver.knR,-1]]){
      const lead=s*side;
      arm.rotation.set(-1.17*(1-pull)-flail*(1.1+.54*lead)+.95*flight*seated,0,s*(.16+flail*.88+.18*seated));
      elbow.rotation.set(-.15-.56*(1-pull)-.52*push,0,0);
      leg.rotation.set((-1.22-.19*flight+.28*flail*lead)*seated-.53*push,0,s*.14*seated);
      knee.rotation.set((1.29-.98*flight+.25*flail*lead)*seated+1.22*push,0,0);
    }
    if(prev<landing&&t>=landing){
      fx.dust(ground.x,ground.y+.04,ground.z,9,2.1,.74);
      audio.play('land',.68);
    }
  }
  function pose(m,t,sign,occupied){
    const grab=occupied?pulse(t,.44,.69,.89,1.03):0;
    const heave=occupied?pulse(t,.71,1.04,1.12,1.45):0;
    const handle=pulse(t,.08,.29,.35,.49);
    const duck=occupied?e(t,1.39,1.87):e(t,.28,.76);
    const lead=sign>0?m.sL:m.sR;
    m.torso.rotation.x=.26*handle+.44*grab-.31*heave+.63*duck;
    m.torso.rotation.y=sign*(.18*handle+.54*heave);
    m.head.rotation.x=-.23*grab+.2*heave+.27*duck;
    m.hips.position.y=.36+m.hipOffset-.025*grab-.04*heave-.1*duck;
    m.hpL.rotation.x=-.46*heave-.81*duck;
    m.hpR.rotation.x=.32*heave-.39*duck;
    m.knL.rotation.x=.55*heave+duck;
    m.knR.rotation.x=.36*heave+.57*duck;
    lead.rotation.x=-1.27*handle-.72*heave-.88*duck;
    if(grab>0){
      driver.torso.getWorldPosition(shoulder);
      shoulder.y+=.16;
      reachForDriver(m,shoulder,grab);
    }
  }
  return {plan,start,stop,update,pose};
}
