import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {handleRide} from './ride-handling';
import {integrateDrive} from './street-drive';
import {rideMotion,advanceRide} from './ride-performance';
import {holdMeal} from './rig';
import {rideBody,rideCentre} from './ride-collision';
import {swell} from './river';

const ink=0x21243c,chrome=0xb1ccd8,red=0xff5554,teal=0x26c9ae,gold=0xffb335;
// Curb centres, along horizontal streets. Search either side of each
// landmark to leave space for doors, trees and the rider behind a cart.
const parking=[
  ['Bicicleta',15,[.67,1.22,1.92],[[-17,41.25],[116,-101.25],[-155,-46.75],[70,121.75]]],
  ['Skate',13,[.38,.28,.99],[[28,30.75],[-109,76.75],[162,-46.75],[-68,-134.75]]],
  ['Patins',12,[.85,.47,.69],[[-65,-16],[113,41.25],[19,-90.75],[-155,121.75]]],
  ['Carrinho',10,[.72,1.18,1.16],[[122,87.25],[-110,-57.25],[28,-2],[-66,76.75]]],
  ['Moto',23,[.79,1.36,1.98],[[70,-57.25],[-153,30.75],[-21,87.25],[160,-134.75]]]
];
function rideModel(kind){
  const g=new T.Group(),wheels=[],pedals=[],mats=new Map();
  const part=(geo,c,x,y,z)=>{
    if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,metalness:c===chrome?.54:.12,roughness:.54}));
    const m=new T.Mesh(geo,mats.get(c));m.position.set(x,y,z);m.castShadow=true;g.add(m);return m;
  };
  const box=(c,x,y,z,w,h,d)=>part(new RoundedBoxGeometry(w,h,d,2,.035),c,x,y,z);
  const rod=(c,x,y,z,h,d,r=.023)=>{
    const m=part(new T.CylinderGeometry(r,r,Math.hypot(h,d),8),c,x,y+h/2,z+d/2);
    m.rotation.x=Math.atan2(d,h);
  };
  function wheel(x,z,r,width){
    const tire=part(new T.CylinderGeometry(r,r,width,18),ink,x,r,z);
    tire.rotation.z=Math.PI/2;
    for(const s of [-1,1]){
      const hub=part(new T.CylinderGeometry(r*.72,r*.72,.012,16),r>.2?chrome:gold,x+s*width/2,r,z);
      hub.rotation.z=Math.PI/2;
      if(r>.2){
        const marker=box(teal,x+s*(width/2+.008),r,z,.018,r*1.32,.038);
        wheels.push(marker);
      }
    }
    part(new T.CylinderGeometry(r*.27,r*.27,width+.04,10),ink,x,r,z).rotation.z=Math.PI/2;
  }
  if(kind==='Bicicleta'||kind==='Moto'){
    const moto=kind==='Moto',paint=moto?red:teal;
    for(const s of [-1,1]){
      wheel(0,.62*s,.33,moto?.19:.075);
      rod(paint,.075*s,.33,-.62,-.05,.62);
      rod(paint,.075*s,.33,-.62,.48,.47);
      rod(chrome,.095*s,.33,.62,.87,-.29,.034);
      box(ink,s*.27,1.2,.33,.19,.06,.06);
      if(moto)box(chrome,s*.205,.36,-.1,.17,.05,.11);
      else{
        const pedal=box(ink,s*.17,.39,0,.17,.046,.11);
        const crank=box(chrome,s*.094,.39,0,.025,.11,.027);
        pedals.push({s,pedal,crank});
        part(new T.TorusGeometry(.105,.012,6,18),chrome,s*.08,.39,0).rotation.y=Math.PI/2;
      }
      if(moto){
        box(ink,.36*s,1.32,.36,.135,.095,.05);
        rod(chrome,.36*s,1.18,.36,.14,0);
        box(chrome,.21*s,.39,-.44,.105,.1,.63).rotation.x=.18;
      }
    }
    rod(paint,0,.28,0,.56,-.15,.044);
    rod(paint,0,.28,0,.66,.4,.051);
    rod(paint,0,.8,-.14,.14,.54,.035);
    box(red,0,.8,-.57,.155,.058,.065);
    if(!moto){
      rod(teal,0,.81,-.17,.1,.53,.029);
      for(const z of [-.62,.62])part(new T.TorusGeometry(.298,.01,5,24),gold,0,.33,z).rotation.y=Math.PI/2;
    }
    box(ink,0,.86,-.17,moto?.38:.2,.085,moto?.62:.25);
    box(chrome,0,1.2,.33,.72,.04,.044);
    box(0xfff0b9,0,1,.46,.17,.12,.09);
    if(moto){
      box(ink,0,.57,0,.39,.47,.57);box(red,0,.85,.18,.43,.32,.46);
      for(let i=0;i<4;i++)box(chrome,0,.44+i*.073,.1,.42,.034,.25);
      box(red,0,.7,.62,.24,.066,.53);
    }
  }else if(kind==='Skate'){
    box(teal,0,.137,0,.255,.054,.87);
    box(ink,0,.168,0,.246,.018,.87);
    for(const z of [-.31,.31]){
      box(gold,0,.18,z,.237,.009,.044);
      for(const x of [-.073,.073])box(chrome,x,.187,z,.018,.009,.018);
    }
    for(const s of [-1,1]){
      box(teal,0,.172,.47*s,.25,.047,.15).rotation.x=-s*.42;
      box(chrome,0,.08,.31*s,.27,.04,.06);
      for(const n of [-1,1])wheel(.118*n,.31*s,.057,.055);
    }
  }else if(kind==='Patins'){
    for(const s of [-1,1]){
      // Full-width clip-on sole, split heel cup and a four-wheel inline rail.
      const x=.282*s;
      box(ink,x,.191,0,.505,.056,.55);
      box(teal,x,.169,0,.482,.029,.522);
      box(ink,x,.125,0,.123,.066,.55);
      box(red,x,.241,-.264,.363,.109,.048);
      box(teal,x,.224,.261,.343,.071,.052);
      for(const edge of [-1,1]){
        box(ink,x+edge*.243,.219,-.09,.03,.066,.246);
        box(gold,x+edge*.26,.222,-.09,.014,.025,.108);
        box(chrome,x+edge*.051,.109,0,.014,.045,.535);
      }
      for(const z of [-.222,-.074,.074,.222])wheel(x,z,.071,.079);
      box(ink,x,.089,-.317,.133,.093,.102).rotation.x=-.22;
    }
  }else{
    for(const s of [-1,1]){
      for(const z of [-.35,.35])wheel(.27*s,z,.085,.05);
      box(chrome,.27*s,.2,0,.05,.064,.85);
      rod(chrome,.27*s,.18,-.35,.98,-.23);
      for(let n=0;n<6;n++)box(chrome,.3*s,.51+n*.092,0,.02,.019,.95);
      for(let n=0;n<8;n++)rod(chrome,.3*s,.51,-.45+n*.13,.46,.045,.012);
      for(let n=0;n<6;n++)box(chrome,0,.51+n*.092,.46*s,.59,.018,.024);
    }
    box(red,0,1.16,-.58,.7,.065,.066);
    box(ink,0,.49,0,.61,.05,.92);box(teal,0,.8,.48,.42,.21,.03);
  }
  // Batch the frame and each skate independently, keeping moving parts free.
  const boots=[];
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.22});
  for(const side of kind==='Patins'?[-1,1]:[0]){
    const parts=[];
    for(const mesh of [...g.children]){
      if(pedals.some(p=>p.pedal===mesh||p.crank===mesh)||wheels.includes(mesh)||boots.includes(mesh)||side*mesh.position.x<0)continue;
      mesh.updateMatrix();
      const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry;
      geo.applyMatrix4(mesh.matrix);
      const rgb=new Float32Array(geo.attributes.position.count*3);
      for(let i=0;i<rgb.length;i+=3)mesh.material.color.toArray(rgb,i);
      geo.setAttribute('color',new T.BufferAttribute(rgb,3));
      parts.push(geo);g.remove(mesh);
      if(geo!==mesh.geometry)mesh.geometry.dispose();
    }
    const frame=new T.Mesh(mergeGeometries(parts),material);
    frame.castShadow=true;g.add(frame);
    if(side){
      frame.geometry.translate(-.282*side,-.219,0);
      frame.position.set(.282*side,.219,0);
      boots.push(frame);
    }
    parts.forEach(part=>part.dispose());
  }
  g.name=kind;
  return {g,wheels,boots,pedals};
}

export function createRides({player:p,scene,controls,physics,hud,life,river,playerController,audio,city}){
  const clear=physics.chassis(1.42,2,5.6);
  const rides=[];
  for(const [kind,max,size,sites] of parking){
    for(const [cx,z] of sites){
      const yaw=cx<0?Math.PI/2:-Math.PI/2;
      const at=new T.Vector3(cx,.12,z);
      for(const dx of [0,3,-3,6,-6,9,-9,12,-12]){
        at.x=cx+dx;
        if(clear(at,yaw)!==undefined)continue;
        at.y=physics.floorAt(at);
        const model=rideModel(kind);
        const body=rideBody(physics,size,kind==='Carrinho'?.99:0);
        scene.add(model.g);model.g.position.copy(at);model.g.rotation.y=yaw;
        body.solid.set(at,yaw);
        city.smallVehicles.push(model.g);
        rides.push({...model,kind,max,at,yaw,body});
        break;
      }
    }
  }
  life.nearestRides=(x,z)=>{
    const result=new Map();
    const distance=q=>Math.hypot(q.x-x,q.z-z);
    function add(name,q){
      if(!result.has(name)||distance(q)<distance(result.get(name)))result.set(name,q);
    }
    for(const r of rides)add(r.kind,r.g.position);
    for(const b of river.boats)add('Barco',b.model.position);
    return [...result];
  };
  let ride,speed=0,turn=0;
  const grip=new T.Vector3(),contact=new T.Vector3();
  const inverse=new T.Matrix4(),sole=new T.Matrix4();
  function fitSkates(r,m){
    // The GLB weights each shoe rigidly to its shin. Transform the sole
    // centre from bind space rather than replaying a second stride cycle.
    r.g.updateWorldMatrix(true,false);
    inverse.copy(r.g.matrixWorld).invert();
    let bottom=Infinity;
    for(const [index,boot] of r.boots.entries()){
      const shin=index?m.knL:m.knR;
      shin.updateWorldMatrix(true,false);
      sole.multiplyMatrices(inverse,shin.matrixWorld);
      sole.decompose(boot.position,boot.quaternion,boot.scale);
      boot.scale.multiplyScalar(1/1.7);
      boot.position.set(index?.059:-.059,-.199,.028).applyMatrix4(sole);
      boot.updateMatrix();
      for(const z of [-.222,.222]){
        // Lowest point on each end wheel, including tilt in a turn.
        const mat=boot.matrix.elements;
        const y=contact.set(0,-.148,z).applyMatrix4(boot.matrix).y;
        bottom=Math.min(bottom,y-.071*Math.hypot(mat[5],mat[9])-.04*Math.abs(mat[1]));
      }
    }
    m.g.position.y-=bottom;
    r.g.position.y-=bottom;
  }
  const free=()=>!life.venues.current&&!life.actions.busy&&!life.dates.active&&!life.delivery&&life.work.active<0&&!p.driving&&p.st==='free';
  function nearby(){
    if(!free())return;
    const boat=river.boats.find(b=>b.model.position.distanceTo(p.pos)<2.65);
    if(boat)return {boat,g:boat.model,kind:'Barco',max:9};
    if(!p.grounded||p.swimming)return;
    return rides.find(r=>r.g.position.distanceTo(p.pos)<1.5);
  }
  function leave(jump,reset=false){
    const r=ride;if(!r)return;
    const at=rideCentre(new T.Vector3(),p.pos,p.yaw,r.body?.offset||0);
    const foot=p.pos.clone();
    if(!r.body?.offset){
      const lateral=r.boat?1.55:.97,back=r.boat?2.76:1.56;
      const found=[[lateral,0],[-lateral,0],[0,-back],[0,back]].some(([x,z])=>{
        foot.set(x,0,z).applyAxisAngle(T.Object3D.DEFAULT_UP,p.yaw).add(at);
        if(r.boat)foot.y=.5;
        else foot.y=physics.floorAt(foot);
        return Math.abs(foot.y-at.y)<.56&&physics.freeToStand(foot)&&physics.unobstructed(at,foot,.8);
      });
      if(!found){
        if(!reset&&p.st!=='hurt'){hud.message('Sem espaço para descer');return;}
        foot.copy(at).y+=1.4;
      }
    }
    ride=null;p.m.riding=p.mounted=false;p.m.rideMotion=null;
    p.m.g.rotation.z=0;
    if(r.boat){
      r.boat.occupied=false;
      r.boat.yaw=r.g.rotation.y;
      r.boat.solid.set(at,r.boat.yaw);
    }else{
      r.boots.forEach((boot,i)=>{
        boot.position.set(i?.282:-.282,.219,0);
        boot.quaternion.identity();boot.scale.setScalar(1);
      });
      r.g.visible=true;r.g.position.copy(at);r.g.rotation.set(0,p.yaw,0);
      r.body.solid.set(at,p.yaw);
    }
    p.pos.copy(foot);p.previous.copy(foot);
    if(jump){
      p.grounded=true;
      playerController.launch([Math.sin(p.yaw)*speed,14,Math.cos(p.yaw)*speed]);
    }else p.vel.setScalar(0);
    speed=turn=0;
  }
  function interact(){
    if(ride){leave(Math.abs(speed)>2);return true;}
    const r=nearby();if(!r)return false;
    const mount=rideCentre(new T.Vector3(),r.g.position,r.g.rotation.y,-(r.body?.offset||0));
    if(!r.boat){
      const own=r.body.solid.handle;
      if(!physics.freeToStand(mount,own)||!physics.unobstructed(p.pos,mount,.85,own))return false;
      r.body.solid.set(mount,0,false);
    }
    ride=r;p.m.rideMotion=rideMotion(r.kind);p.lock=null;p.mounted=true;p.swimming=false;
    p.m.riding=['Moto','Bicicleta','Barco'].includes(r.kind);
    p.pos.copy(mount);p.previous.copy(p.pos);p.vel.setScalar(0);
    p.yaw=r.g.rotation.y+(r.boat?Math.PI/2:0);
    if(r.boat){r.boat.occupied=true;r.boat.solid.set(p.pos,0,false);}
    playerController.clear();audio.play('nav');return true;
  }
  function step(dt){
    p.inv=Math.max(0,p.inv-dt);
    const [steer,gas]=controls.movement();
    const braking=controls.held('slide');
    const move=ride.boat?integrateDrive(speed,turn,gas,steer,braking,dt):
      handleRide(ride.kind,ride.max,speed,turn,gas,steer,braking,dt);
    turn=move.turn;speed=T.MathUtils.clamp(move.speed,-4,ride.max);
    if(ride.boat){
      const b=ride.boat,yaw=p.yaw+move.rotation;
      const sin=Math.sin(yaw),cos=Math.cos(yaw);
      const x=p.pos.x+sin*speed*dt,z=p.pos.z+cos*speed*dt;
      const hx=2.18*Math.abs(sin)+.9*Math.abs(cos),hz=2.18*Math.abs(cos)+.9*Math.abs(sin);
      if(Math.abs(x)+hx>137.5||Math.abs(z-137)+hz>5.9||Math.abs(Math.abs(x)-24)<2+hx||
        b.probe(contact.set(x,p.pos.y,z),yaw)!==undefined)speed=Math.abs(speed)>2?-speed*.16:0;
      else{b.x=x;b.z=z;p.yaw=yaw;}
      const time=p.m.rideMotion.clock;
      p.pos.set(b.x,swell(b.x,b.z,time),b.z);b.model.position.copy(p.pos);
      b.model.rotation.set(0,p.yaw-Math.PI/2,Math.sin(time*2.6)*.035,'YXZ');
      p.vel.set(speed*Math.sin(p.yaw),0,speed*Math.cos(p.yaw));
    }else{
      speed=ride.body.move(p,speed,move.rotation,dt);
      rideCentre(ride.g.position,p.pos,p.yaw,ride.body.offset);
    }
    advanceRide(p.m.rideMotion,speed,turn,braking,dt);
  }
  function draw(){
    const r=ride||nearby();if(!r)return;
    const key=controls.code('interact');
    if(!ride){hud.interact(r.kind,key,'Usar');return;}
    hud.interact(r.kind,key,'Sair de');
    hud.objective({chapter:r.kind,title:Math.round(Math.abs(speed)*3.6)+' km/h',hint:'Pule para sair • deslize para frear',seconds:null,count:null,progress:null});
    const m=p.m,{phase,lean,brake,pace}=m.rideMotion;
    const bars=(y,z,width)=>holdMeal(m,m.g.localToWorld(grip.set(0,y,z+.068).divideScalar(m.g.scale.x)),1,width);
    if(!r.boat){
      r.g.position.copy(m.g.position);r.g.rotation.set(0,p.yaw,0,'YXZ');
      for(const wheel of r.wheels)wheel.rotation.x=phase/.33;
    }
    switch(r.kind){
      case 'Bicicleta':
      case 'Moto': {
        const bike=r.kind==='Bicicleta',angle=phase*2.25;
        const bank=lean*(bike?.22:.36)+(bike?.033*pace*Math.sin(angle):0);
        r.g.rotation.z=bank;r.g.rotation.x=.054*brake;
        m.g.rotation.z=bank;m.g.translateZ(-.135);
        for(const {s,pedal,crank} of r.pedals){
          pedal.position.set(.17*s,.39+s*.105*Math.cos(angle),s*.105*Math.sin(angle));
          crank.position.set(.094*s,.39+s*.052*Math.cos(angle),s*.052*Math.sin(angle));
          crank.rotation.x=angle;
        }
        bars(1.2,.465,.27);break;
      }
      case 'Skate':
        r.g.rotation.z=lean*.119;
        m.g.position.y+=.18;m.g.rotation.z=lean*.18;break;
      case 'Patins': {
        m.g.rotation.z=lean*.12;
        fitSkates(r,m);break;
      }
      case 'Carrinho':
        r.g.translateZ(r.body.offset);r.g.rotation.x=.013*Math.sin(phase*16)*pace;
        bars(1.16,.41,.23);break;
      case 'Barco':
        m.g.translateZ(.73);m.g.position.y+=r.g.rotation.z*.73;
        m.g.rotation.z=lean*.08;bars(1.08,.35,.19);break;
    }
  }
  return {interact,step,draw,get active(){return !!ride;},leave,reset(){
    leave(false,true);
    for(const r of rides){
      r.g.position.copy(r.at);r.g.rotation.set(0,r.yaw,0);
      r.body.solid.set(r.at,r.yaw);
    }
  }};
}
