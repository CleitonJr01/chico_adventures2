import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from 'three';
import { addCitySign } from './city-sign';

export function deliveryRoutes(plan) {
  function address(x,z,type,name) {
    const b = plan.buildings.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b);
    const side = b.front==='north'?-1:1;
    const wall = b.z+side*b.d/2;
    let at;
    if (type==='mail') at=[b.x+(plan.buildings.indexOf(b)%2?1:-1)*b.w*.24,1.24,wall+side*.56];
    if (type==='counter') at=[b.x,1.26,wall+side*.7];
    if (type==='roof') at=[b.x,b.h+1,b.z+side*1.8];
    if (type==='balcony') {
      const ledge = plan.landings.find(p=>p.kind==='balcony' && Math.abs(p.x-b.x)<b.w/2 && Math.abs(p.z-wall)<1);
      at=[ledge.x,ledge.h+1,wall+side*.42];
    }
    return {name,type,at};
  }
  return [
    {name:'Cartas',start:[-11,.12,41.25],seconds:125,color:0x22cbd2, stops:[
      address(-25,24,'mail','Caixa • Mirante da Baixa'),
      address(-25,70,'balcony','Varanda • Rua do Comércio'),
      address(-14,70,'roof','Terraço • Edifício Rádio')]},
    {name:'Pizzas',start:[21,.12,41.25],seconds:145,color:0xff6346,stops:[
      address(35,48,'counter','Balcão • Mercado do Cacau'),
      address(35,70,'balcony','Sacada • Residencial Cacau'),
      address(-20,48,'roof','Cobertura • Rua da Rádio')]},
  ];
}

export function payout(done, attempts, left) {
  const accuracy=attempts ? Math.round(100*done/attempts) : 0;
  return {accuracy, coins:done*5+Math.floor(done*accuracy/25)+ (done ? Math.floor(left/10) : 0)};
}

// Aim assistance only adjusts reachable shots in front of Chico. Both preview and simulation sample the same arc.
export function trajectory(pos,yaw,target,pizza) {
  const from=pos.clone(); from.y+=1.22;
  const delta=target.clone().sub(from);
  const forward=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const distance=Math.hypot(delta.x,delta.z);
  const range=pizza?8:11;
  const aligned=distance<1 || delta.dot(forward)>distance*.84;
  const to=aligned && distance<=range && Math.abs(delta.y)<2.3 ? target.clone() :
    from.clone().addScaledVector(forward,range);
  const duration=.24+from.distanceTo(to)/(pizza?13:19);
  const lift=(pizza?3.8:1.6)*duration**2;
  return {duration, sample(out,t) {
    out.lerpVectors(from,to,t);
    out.y+=lift*t*(1-t);
    if(!pizza) out.x+=.13*Math.sin(t*Math.PI*2);
    return out;
  }};
}

export function createDeliveries({scene,player,controls,physics,hud,audio,fx,plan,wallet,mission,profile}) {
  const routes=deliveryRoutes(plan);
  const cube=new RoundedBoxGeometry(1,1,1,1,.05);
  function box(parent,color,size,at) {
    const mesh=new T.Mesh(cube,new T.MeshStandardMaterial({color}));
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.scale.set(...size);
    mesh.position.fromArray(at);
    parent.add(mesh);
    return mesh;
  }
  for(const {start:[x,y,z],name,color,stops} of routes) {
    scene.userData.obstacles?.push([x,y,z+.68,1.5,1.07,.78],
      [x,y+1.07,z+.69,.12,.75,.12],[x,y+1.81,z+.68,2.4,.92,.15]);
    box(scene,color,[1.42,1,.72],[x,y+.5,z+.68]);
    box(scene,0x253349,[1.5,.105,.76],[x,y+.076,z+.68]);
    box(scene,0xffe1a5,[1.53,.095,.84],[x,y+1.018,z+.68]);
    box(scene,0x212c41,[1.06,.156,.032],[x,y+.746,z+.31]);
    box(scene,0xffd869,[1.13,.035,.089],[x,y+.833,z+.295]);
    box(scene,0xf7efce,[.437,.255,.034],[x,y+.399,z+.31]);
    for(const side of [-1,1]){
      box(scene,color,[.253,.032,.041],[x+side*.102,y+.438,z+.294]).rotation.z=side*.49;
      box(scene,0xffeec4,[.38,.1,.32],[x+side*.371,y+1.12,z+.615]);
      box(scene,color,[.4,.025,.344],[x+side*.371,y+1.16,z+.615]);
    }
    box(scene,0x293349,[.12,1.82,.12],[x,y+.91,z+.69]);
    const sign=addCitySign(scene,{name,detail:'PLANTÃO • ENTREGAS',accent:'#ffcf56',at:[x,y+2.27,z+.61],width:2.4,height:.92,yaw:Math.PI});
    const back=sign.clone(); back.rotation.y=0; back.position.z+=.14; scene.add(back);
    for(const {type,at:[a,b,c]} of stops) {
      if(type==='mail') continue;
      box(scene,0x32354c,[.86,.76,.48],[a,b-.53,c]);
      box(scene,color,[1,.12,.63],[a,b-.14,c]);
    }
  }
  const parcel=new T.Group();
  const paper=box(parcel,0xfff5ce,[.42,.026,.27],[0,0,0]);
  box(paper,0xd82448,[.21,.12,.28],[.32,.56,.26]);
  const pizza=box(parcel,0xef633d,[.59,.11,.59],[0,0,0]);
  box(pizza,0xffe7ac,[.96,.22,.96],[0,.55,0]);
  box(pizza,0xc3392c,[.54,.04,.54],[0,.69,0]);
  const dots=new T.InstancedMesh(new T.SphereGeometry(.055,6,4),new T.MeshBasicMaterial({color:0xffda51}),14);
  dots.frustumCulled=false;
  const ring=new T.Mesh(new T.TorusGeometry(.52,.042,6,28),new T.MeshBasicMaterial({color:0xffdb45}));
  scene.add(parcel,dots,ring);
  const previous=new T.Vector3();
  const target=new T.Vector3(), point=new T.Vector3(), matrix=new T.Matrix4();
  let job,done,attempts,left,flight,age;
  function reset() {
    job=flight=null;
    parcel.visible=dots.visible=ring.visible=false;
    player.m.throwPose=null;
  }
  reset();
  function nearby() {
    return !job && routes.find(r=>player.pos.distanceToSquared(point.fromArray(r.start))<4);
  }
  function finish() {
    audio.cue(left ? 'win' : 'loss');
    const {coins,accuracy}=payout(done,attempts,left);
    const paid=profile?profile.settle(routes.indexOf(job),coins,done===job.stops.length):(wallet.pay(coins),coins);
    hud.dialog([{speaker:job.name,role:left?'Rota concluída':'Tempo esgotado',
      text:`${done} de ${job.stops.length} entregas • ${attempts} lançamentos • ${accuracy}% de precisão • ${Math.ceil(left)} s restantes.`,
      reward:`+${paid} fichas`}]);
    controls.clear();
    reset();
  }
  function aim() {
    return trajectory(player.pos,player.yaw,target,job===routes[1]);
  }
  return {
    reset,routes,get active(){return routes.indexOf(job);},get target(){return job?target.toArray():null;},
    get status(){return job&&{label:job.stops[done].name+' • '+attempts+' lançamentos',step:done+1,total:job.stops.length,seconds:Math.ceil(left)};},
    nearby,
    start() {
      const route=nearby();
      if(!route) return false;
      job=route; left=job.seconds-((profile?.data.jobs[routes.indexOf(job)]||0)%2)*15; done=attempts=0;
      target.fromArray(job.stops[0].at);
      pizza.visible=job===routes[1]; paper.visible=!pizza.visible;
      audio.play('start');
      return true;
    },
    launch() {
      if(!job || flight || player.st!=='free') return;
      attempts++;
      flight=aim(); age=-.14;
      player.m.throwPose={time:0,pizza:pizza.visible};
      flight.sample(parcel.position,0);
      audio.play('nav');
    },
    step(dt) {
      if(!job) return;
      left=Math.max(0,left-dt);
      if(!left) return finish();
      if(player.m.throwPose && (player.m.throwPose.time+=dt)>.43) player.m.throwPose=null;
      if(!flight) return;
      if(age<0) {
        // Keep the release attached to the runner during the wind-up.
        flight=aim();
        flight.sample(parcel.position,0);
      }
      age+=dt;
      if(age<0) return;
      const t=Math.min(1,age/flight.duration);
      flight.sample(point,t);
      const blocked=!physics.unobstructed(parcel.position,point);
      parcel.position.copy(point);
      parcel.rotation.set(pizza.visible ? .12 : Math.sin(10*t)*.65,t*(pizza.visible?13:4),pizza.visible ? .08 : t*3);
      const hit=!blocked && point.distanceTo(target)<.49;
      if(!hit && !blocked && t<1) return;
      flight=null;
      if(!hit) { hud.message('ERROU • APROXIME-SE E VIRE PARA O ALVO'); audio.play('back'); return; }
      fx.burst(target.x,target.y,target.z,12,fx.SM2);
      hud.message('Entrega certa • '+Math.round(100*(done+1)/attempts)+'% de precisão');
      if(++done===job.stops.length) return finish();
      audio.play('checkpoint');
      target.fromArray(job.stops[done].at);
    },
    draw(now,active) {
      ring.visible=Boolean(active && job);
      parcel.visible=ring.visible && Boolean(flight && age>=0);
      dots.visible=ring.visible && !flight && player.st==='free';
      if(!ring.visible) return;
      ring.position.copy(target);
      ring.lookAt(player.pos.x,player.pos.y+1.2,player.pos.z);
      if(dots.visible) {
        const path=aim();
        path.sample(previous,0);
        dots.count=0;
        for(let i=0;i<14;i++) {
          path.sample(point,(i+1)/14);
          if(!physics.unobstructed(previous,point)) break;
          dots.setMatrixAt(i,matrix.setPosition(point));
          dots.count++;
          previous.copy(point);
        }
        dots.instanceMatrix.needsUpdate=true;
        dots.material.color.setHex(previous.distanceTo(target)<.49?0x60ffad:0xffda51);
      }
      mission.guideTo([target.x,target.y-1,target.z],now);
      const high=target.y-player.pos.y>3.5;
      const key=controls.code('item').replace('Key','');
      const hint=high?(job.stops[done].type==='balcony'?
        'Sacada • pule duas vezes e lance no alto com '+key:
        'Suba pela escada e mire no aro da laje'):
        'Vire para o aro • '+key+' / ↓ para lançar • Verde indica alcance';
      hud.objective({chapter:job.name,title:job.stops[done].name,progress:`${done}/${job.stops.length} · faltam ${job.stops.length-done}`,
        seconds:left,count:null,hint});
    },
  };
}
