import * as T from 'three';
import {createCastRig,animRig} from './rig';
import {createCarEntry,pullDuration} from './car-entry';
import {inRiver} from './river';

const {clamp,smoothstep}=T.MathUtils;
const up=new T.Vector3(0,1,0);
export const crashDamage=speed=>Math.max(0,Math.abs(speed)-3)*1.95;
export function integrateDrive(speed,turn,gas,steer,brake,dt){
  const rate=brake?32:gas*speed<0?24:gas?10:5;
  speed+=clamp((brake?0:gas*(gas>0?24:10))-speed,-rate*dt,rate*dt);
  turn+=(steer-turn)*(1-Math.exp(-9*dt));
  return {speed,turn,rotation:-turn*clamp(speed/5,-1,1)*dt*(2.35-Math.abs(speed)*.039)};
}

export function createStreetDrive({scene,cast,city,player:p,physics,controls,fx,audio,hud,feedback,enemies,life,playerController}){
  const driver=createCastRig(cast,'adulto',1.72,scene);
  driver.g.visible=false;
  const hinge=new T.Group();
  const paint=new T.MeshStandardMaterial();
  const panel=new T.Mesh(new T.BoxGeometry(.085,.58,1.06),paint);
  panel.position.set(0,.61,-.53);
  const glass=new T.Mesh(new T.BoxGeometry(.054,.38,.93),new T.MeshStandardMaterial({color:0x346287}));
  glass.position.set(0,1.09,-.52);
  hinge.add(panel,glass);
  const frame=new T.MeshStandardMaterial({color:0x221e38});
  function trim(parent,x,y,z,w,h,d,material=frame){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);parent.add(mesh);
  }
  trim(hinge,0,1.31,-.53,.078,.065,1.06,paint);
  for(const z of [-1.025,-.035])trim(hinge,0,1.1,z,.075,.43,.065,paint);
  trim(hinge,0,.79,-.87,.13,.047,.19);
  const seat=new T.Group();
  trim(seat,0,.80,0,.07,1.12,1.11);
  trim(seat,0,.47,0,.65,.16,1.04);
  trim(seat,0,.77,-.37,.53,.65,.16);
  let shell,closed,openShell;
  const cut={value:new T.Vector4()};
  function shut(){
    hinge.removeFromParent();seat.removeFromParent();
    if(shell)shell.material=closed;
    shell=null;
    p.doorView=null;
  }
  const fire=new T.Group();
  const sparks=Array.from({length:12},(_,i)=>{
    const ember=new T.Mesh(new T.IcosahedronGeometry(.48,0),new T.MeshBasicMaterial({color:[0xffed85,0xff832b,0xdf3a1c][i%3]}));
    fire.add(ember);return ember;
  });
  scene.add(fire); fire.visible=false;
  const parked=new Set(),fallen=new Set(),hits=new Set();
  const start=new T.Vector3(),stepOut=new T.Vector3(),next=new T.Vector3(),local=new T.Vector3(),impact=new T.Vector3();
  const entry=createCarEntry(driver,physics,fx,audio);
  const stance=new T.Vector3(),out=new T.Vector3();
  let car,phase='',age=0,speed=0,turn=0,side=-1,blast=0,lock=0,probe,hasDriver=false;
  function nearby(){
    if(life.venues.current||life.work.active>=0||p.st!=='free'||!p.grounded||p.pos.y>.58||p.swimming)return;
    let best,score=Infinity;
    for(const v of city.vehicles){
      if(!v.group.visible||v.spec.model==='bus'||v.wreck||(!v.enabled&&!parked.has(v)))continue;
      local.subVectors(p.pos,v.group.position).applyAxisAngle(up,-v.group.rotation.y);
      const d=Math.hypot(Math.max(0,Math.abs(local.x)-v.spec.size[0]/2),Math.max(0,Math.abs(local.z)-v.spec.size[2]/2));
      // Stop the visibility ray just outside the body, including at arm's length.
      const fraction=Math.max(0,d-.12)/Math.max(.01,local.length());
      if(d<2.1&&d<score&&physics.unobstructed(p.pos,next.lerpVectors(p.pos,v.group.position,fraction),.9)){
        best=v;score=d;
      }
    }
    return best;
  }
  function exitPoint(v,pulling=false){
    const yaw=v.group.rotation.y;
    const w=v.spec.size[0]/2+.83;
    const pref=local.subVectors(p.pos,v.group.position).applyAxisAngle(up,-yaw).x>0?1:-1;
    for(const s of pulling?[pref]:[pref,-pref]){
      for(const z of [0,-.86,.87]){
        stepOut.set(s*w,.15,z).applyAxisAngle(up,yaw).add(v.group.position);
        if(physics.freeToStand(stepOut)&&!inRiver(stepOut.x,stepOut.z)){
          if(pulling&&!entry.plan(v,s,stepOut))continue;
          side=s;return true;
        }
      }
    }
    return false;
  }
  function door(){
    const [w,h,d]=car.spec.size;
    const top=h*(car.spec.model==='taxi'?.77:.92);
    const front=car.spec.model==='pickup'?.73:.58;
    hinge.position.set(side*w*.477,0,front);
    hinge.rotation.y=0;
    hinge.scale.y=top/1.34;
    seat.position.set(side*w*.21,0,front-.53);
    car.group.add(seat);
    shell=car.group.getObjectByName('vehicle-shell');
    if(shell){
      closed=shell.material;
      // The fleet shares a merged body. Only the current car gets a doorway.
      if(!openShell){
        openShell=closed.clone();
        const finish=closed.onBeforeCompile;
        openShell.onBeforeCompile=shader=>{
          finish(shader);
          shader.uniforms.doorCut=cut;
          shader.vertexShader='varying vec3 bodyPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nbodyPoint=position;');
          shader.fragmentShader='varying vec3 bodyPoint; uniform vec4 doorCut;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
            #include <clipping_planes_fragment>
            if(bodyPoint.x*doorCut.x>.18 && abs(bodyPoint.z-doorCut.y)<doorCut.z &&
               bodyPoint.y>.19 && bodyPoint.y<doorCut.w) discard;
          `);
        };
      }
      cut.value.set(side,(front-.53)/d,.51/d,top/h);
      shell.material=openShell;
    }
    p.doorView=car.group.rotation.y+side*1.95;
    paint.color.setHex(car.spec.color);
    car.group.add(hinge);
    hinge.visible=true;
  }
  function interact(){
    if(car){
      if(phase!=='drive')return true;
      if(Math.abs(speed)>3){hud.message('Freie para sair');return true;}
      if(!exitPoint(car)){hud.message('Portas bloqueadas');return true;}
      phase='exit';age=speed=0;door();audio.play('nav');return true;
    }
    const v=nearby();
    if(!v)return false;
    if(!exitPoint(v,!parked.has(v))){hud.message('Sem espaço para abrir a porta');return true;}
    car=v;
    entry.stop();
    hasDriver=!parked.delete(v);
    if(hasDriver)entry.start();
    out.set(side,0,0).applyAxisAngle(up,v.group.rotation.y);
    stance.copy(stepOut).addScaledVector(out,-.27);
    start.copy(p.pos);
    phase='enter';age=speed=turn=0;
    v.claimed=true;v.enabled=false;v.speed=0;v.integrity??=100;
    v.hitbox.set(v.group.position,0,false);
    probe=physics.chassis(...v.spec.size);
    p.driving=true;p.carSize=v.spec.size;p.lock=null;p.vel.setScalar(0);p.inv=1;
    playerController.clear();door();audio.play('nav');
    return true;
  }
  function release(wreck){
    const v=car;
    v.wreck=wreck;v.parkTime=0;
    v.hitbox.set(v.group.position,v.group.rotation.y,!wreck);
    parked.add(v);
    shut();
    p.driving=false;p.carSize=null;p.m.g.visible=true;
    p.pos.copy(stepOut);p.previous.copy(p.pos);p.vel.setScalar(0);p.inv=.65;
    p.grounded=false;p.st='free';p.jumps=1;
    car=null;phase='';speed=turn=0;
  }
  function fling(body){
    const g=body.rig.g;
    body.tumble={time:0,origin:g.position.clone(),velocity:p.vel.clone().multiplyScalar(.41)};
    if(body.phone)body.phone.visible=false;
    fallen.add(body);
    audio.play('block');
  }
  function debris(dt){
    for(const body of fallen){
      const a=body.tumble,g=body.rig.g;
      a.time+=dt;
      const t=Math.min(1,a.time/.72);
      next.copy(a.origin).addScaledVector(a.velocity,t*.72);
      if(physics.freeToStand(next)){g.position.x=next.x;g.position.z=next.z;}
      g.position.y=a.origin.y+4.8*t*(1-t)+.26*t;
      const recover=smoothstep(a.time,1.4,2.1);
      g.rotation.x=1.49*t*(1-recover);
      g.position.y-=.26*recover;
      animRig(body.rig,{mode:'hurt',air:t<1,vy:5-10*t,spd:0},dt);
      if(a.time>2.1){body.tumble=null;fallen.delete(body);g.rotation.x=0;body.wait=.5;}
    }
    if(blast>0){
      blast=Math.max(0,blast-dt);fire.visible=blast>0;
      const t=1-blast/1.25;
      sparks.forEach((m,i)=>{
        const r=(i%4+1)*.82*t;
        m.position.set(Math.cos(i*2.4)*r,.4+(i%3+1)*t*1.6,Math.sin(i*2.4)*r);
        m.scale.setScalar((.65+Math.sin(t*Math.PI)*1.45)*(1-t*t));
      });
    }
    for(const v of parked){
      v.parkTime+=dt;
      if(v.wreck&&v.parkTime>1.1)v.group.visible=false;
      if(v.wreck?v.parkTime>15:v.group.position.distanceToSquared(p.pos)>80**2){
        v.hitbox.set(v.group.position,0,false);
        v.wreck=v.claimed=false;v.integrity=100;parked.delete(v);
      }
    }
  }
  function explode(){
    const g=car.group;
    if(!exitPoint(car))stepOut.copy(g.position).y+=1.8;
    blast=1.25;fire.position.copy(g.position);
    fx.burst(g.position.x,.9,g.position.z,36,fx.SM);
    audio.play('shock');feedback.glitch=.65;
    g.visible=false;release(true);
    p.vel.y=7;hud.message('Carro perdido!');
  }
  function step(dt){
    debris(dt);
    entry.update(dt);
    if(!car)return;
    age+=dt;lock=Math.max(0,lock-dt);
    const {group:g,spec:{size:[w,,d]}}=car;
    const yaw=g.rotation.y;
    p.inv=.3;
    if(phase!=='drive'){
      const enter=phase==='enter',pull=enter&&hasDriver;
      const duration=pull?pullDuration:(enter ? .94 : .76);
      const t=Math.min(1,age/duration);
      const open=pull?smoothstep(age,.23,.57)*(1-smoothstep(age,1.78,2.06))
        :smoothstep(t,0,.22)*(1-smoothstep(t,.75,1));
      hinge.rotation.y=-side*1.22*open;
      p.yaw=yaw-side*Math.PI/2;
      if(pull){
        const lean=smoothstep(age,.57,1.03)*(1-smoothstep(age,1.12,1.53));
        p.pos.lerpVectors(start,stance,smoothstep(age,0,.32)).addScaledVector(out,.43*lean);
        p.pos.lerp(g.position,smoothstep(age,1.4,1.94));
        p.yaw-=side*.44*lean;
        if(age-dt<.93&&age>=.93)audio.play('lunge');
      }else if(enter)p.pos.lerpVectors(start,stepOut,smoothstep(t,0,.34)).lerp(g.position,smoothstep(t,.34,.88));
      else p.pos.lerpVectors(g.position,stepOut,smoothstep(t,.08,.8));
      if(t===1){
        shut();
        if(enter){phase='drive';age=0;p.yaw=yaw;audio.play('checkpoint');}
        else release(false);
      }
      return;
    }
    const [x,z]=controls.movement();
    const move=integrateDrive(speed,turn,z,x,controls.held('jump'),dt);
    speed=move.speed;turn=move.turn;
    const heading=yaw+move.rotation;
    const travel=speed*dt;
    next.set(Math.sin(heading)*travel,0,Math.cos(heading)*travel).add(g.position);
    const obstacle=probe(next,heading);
    const wet=inRiver(next.x,next.z);
    const {minX,maxX,minZ,maxZ}=life.plan.bounds;
    const boundary=next.x<minX+2||next.x>maxX-2||next.z<minZ+2||next.z>maxZ-2;
    if(obstacle!==undefined||wet||boundary){
      if(lock<=0&&Math.abs(speed)>3){
        car.integrity=Math.max(0,car.integrity-crashDamage(speed));
        if(obstacle!==undefined)physics.hitProp?.(obstacle);
        const other=city.vehicles.find(v=>v.hitbox.handle===obstacle);
        if(other){other.speed=0;other.struckAt=0;}
        feedback.glitch=.23;lock=.42;
        impact.set(0,.7,Math.sign(speed)*d/2).applyAxisAngle(up,yaw).add(g.position);
        fx.burst(impact.x,impact.y,impact.z,13,fx.SM2);
        audio.play('crash');
        if(car.integrity<=0){explode();return;}
      }
      speed*=-.32;
    }else{
      g.position.copy(next);g.rotation.y=heading;
      for(const {hub,radius} of g.userData.wheels)hub.rotation.x+=travel/radius;
    }
    p.vel.subVectors(g.position,p.pos).multiplyScalar(1/dt);
    p.pos.copy(g.position);p.yaw=g.rotation.y;
    if(car.integrity<45&&Math.floor(age*9)!==Math.floor((age-dt)*9))fx.pixel('steam',p.pos.x,1.45,p.pos.z,1,1.1);
    const touches=pos=>{
      local.subVectors(pos,p.pos).applyAxisAngle(up,-p.yaw);
      return Math.abs(local.x)<w/2+.28&&Math.abs(local.z)<d/2+.32&&Math.abs(local.y)<1.45;
    };
    if(Math.abs(speed)>3){
      for(const b of city.walkers)if(!b.tumble&&b.rig.g.visible&&touches(b.rig.g.position))fling(b);
    }
    for(const e of enemies){
      if(!e.active||!touches(e.pos)){hits.delete(e);continue;}
      if(Math.abs(speed)>3&&!hits.has(e)){
        hits.add(e);e.hp=Math.max(0,e.hp-Math.round(Math.abs(speed)*3));e.stun=.8;
        e.vel.copy(p.vel).multiplyScalar(.64);e.vel.y=5;
        if(!e.hp)e.dead=2;
      }
    }
  }
  const keyName=action=>controls.code(action).replace(/^Key/,'').replace('Space','Espaço');
  function draw(){
    const key=controls.code('interact');
    if(!car){
      const v=nearby();
      if(v)hud.interact('carro',key,parked.has(v)?'Entrar no':'Tomar o');
      return;
    }
    const m=p.m;
    m.g.visible=phase!=='drive'&&p.pos.distanceToSquared(car.group.position)>.58;
    if(m.g.visible){
      const entering=phase==='enter';
      entry.pose(m,entering?age:.76-age,side,entering&&hasDriver);
    }
    hud.interact(phase==='drive'?'carro':null,key,'Sair do');
    hud.objective({chapter:'Itabuna • Volante',title:Math.round(Math.abs(speed)*3.6)+' km/h · Carro '+Math.ceil(car.integrity)+'%',
      hint:phase==='drive'?`${keyName('fwd')}/${keyName('back')} acelerar e ré • ${keyName('left')}/${keyName('right')} virar • ${keyName('jump')} frear`:phase==='enter'?'Entrando no carro…':'Saindo do carro…',seconds:null,count:null,progress:null});
  }
  function reset(){
    if(car)release(false);
    for(const v of parked){v.claimed=v.wreck=false;v.integrity=100;v.hitbox.set(v.group.position,0,false);}
    parked.clear();hits.clear();entry.stop();fire.visible=false;blast=0;
    for(const b of fallen){b.rig.g.position.copy(b.tumble.origin);b.rig.g.rotation.x=0;b.tumble=null;}
    fallen.clear();
  }
  return {interact,step,draw,reset};
}
