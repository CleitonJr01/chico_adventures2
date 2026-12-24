import {rideBody} from './ride-collision';
import {createWorkPack} from './work-pack';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {rideMotion,advanceRide} from './ride-performance';
import * as T from 'three';
import {handleRide} from './ride-handling';
import {animRig,createCastRig,holdMeal} from './rig';
import {careers,levelFor} from './nerd-profile';

const street=(x,z)=>[x,.12,z];
// Each stop pairs a road marker with the safe waiting point on the sidewalk.
const fares=[
  [['Rua dos Jatobás',-45.35,70,-42.6,70],['Faculdade Grapiúna',-25,-93.3,-25,-90.6]],
  [['Academia do Grau',70.5,-93.3,70.5,-90.6],['Mercado da Feira',115.5,84.7,115.5,87.4]],
  [['Hospital Municipal',-25,84.7,-25,87.4],['Shopping Cacau',-25,-54.7,-25,-57.4]]
];
function fareRoute(n){
  return fares[n].map(([name,x,z],i)=>[(i?'Desembarque • ':'Embarque • ')+name,street(x,z)]);
}
export function workRoutes(climbs) {
  const roof=(x,z)=>climbs.reduce((a,b)=>Math.hypot(a.exit[0]-x,a.exit[2]-z)<Math.hypot(b.exit[0]-x,b.exit[2]-z)?a:b).exit;
  return [
    [],[],
    [['Pegar moto e pedido',street(19,30)],['Entregar no mercado',street(115,82)],['Devolver a moto',street(19,30)]],
    [['Pegar táxi',street(14,30)],...fareRoute(0)],
    [['Recolher papel',street(10,41)],['Recolher plástico',street(43,63)],['Reciclar na praça',street(31,104)]],
    [['Fotografar encontro na praça',street(31,13)],['Fotografar regata',[-24,.42,137]]],
    [['Conectar antena',roof(18,45)],['Calibrar sinal',roof(57,45)]],
    [['Resgatar morador',roof(-22,45)],['Levar ao hospital',street(-25,88)]],
    [['Localizar capanga',street(-31,-30)]],
    [['Buscar maleta',street(-68,-1)],['Fugir até a feira',street(115,88)]],
    [['Fisgar no centro',[24,.42,137]],['Pescar no outro píer',[-24,.42,137]]],
    [['Gravar abertura',street(-25,-1)],['Filmar a laje',roof(-39,2)],['Publicar na lan house',street(25,-90)]],
  ];
}
export function createWork({player,physics,city,scene,cast,controls,profile,jobs,enemies,climbs,hud,mission},capture) {
  const routes=workRoutes(climbs);
  let task=null,taxi,boarding=null,bikeSpeed=0,steering=0;
  const bike=new T.Group(), prop=new T.Group();
  const pack=createWorkPack(player.m.torso);
  const resident=createCastRig(cast,'adulto',1.67/cast.get('adulto').getObjectByProperty('isSkinnedMesh',true).geometry.boundingBox.max.y,scene);
  const person=resident.g;
  const dye=new T.MeshStandardMaterial();
  function part(parent,x,y,z,w,h,d,color) {
    const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,.065),color?new T.MeshStandardMaterial({color}):dye);
    m.castShadow=m.receiveShadow=true;
    m.position.set(x,y,z);parent.add(m);return m;
  }
  for(const z of [-.58,.58]){
    for(const [radius,width,color] of [[.32,.15,0x202336],[.219,.16,0xa7b7c6],[.168,.165,0x303546],[.075,.21,0xb9c7d0]]){
      const wheel=new T.Mesh(new T.CylinderGeometry(radius,radius,width,24),new T.MeshStandardMaterial({color,roughness:.52}));
      wheel.rotation.z=Math.PI/2;wheel.position.set(0,.32,z);bike.add(wheel);
      wheel.castShadow=true;
    }
    part(bike,0,.646,z,.23,.084,.4).rotation.x=-z*.25;
  }
  for(const side of [-1,1]){
    part(bike,.122*side,.53,-.32,.068,.068,.74,0x424353).rotation.x=-.57;
    part(bike,.125*side,.737,.471,.05,.859,.051,0xa8b5c4).rotation.x=-.24;
    part(bike,.33*side,1.27,.4,.13,.09,.047,0x445276);
    part(bike,.315*side,1.19,.396,.025,.16,.023,0x313945);
  }
  part(bike,0,.61,0,.36,.42,.54,0x303448);
  part(bike,0,.819,.18,.42,.255,.49).rotation.x=-.22;
  part(bike,0,.827,-.235,.39,.141,.57,0x262035);
  part(bike,0,.971,.54,.258,.181,.117,0xffe69b);
  part(bike,0,.79,-.534,.265,.069,.068,0xff3e41);
  part(bike,0,1.134,.4,.74,.058,.059,0x222435);
  const cargo=part(prop,0,.45,0,.58,.9,.57,0x31ac8a);
  part(prop,0,.89,0,.66,.08,.66,0xfef5db);
  bike.position.fromArray(routes[2][0][1]);
  dye.color.setHex(careers[2][3]);
  scene.add(bike,prop);
  const deliveryBike=rideBody(physics,[.74,1.29,1.85]);
  city.smallVehicles?.push(bike);
  const bikeBody=deliveryBike.solid;
  bikeBody.set(bike.position);
  const assets=[prop,person];
  const hide=()=>assets.forEach(m=>m.visible=false);
  hide();
  let id=-1,index=0,left=0,phase=0,fight=false;
  const driving=()=>index>0 && id===2;
  const needTaxi=()=>id===3 && !player.driving;
  function goal(){
    if(id===2&&!index)return bike.position.toArray();
    if(needTaxi())return taxi.group.position.toArray();
    if(id===8&&fight&&enemies.closestWorker)return enemies.closestWorker.pos.toArray();
    return routes[id]?.[index]?.[1];
  }
  const point=new T.Vector3();
  const close=()=>goal() && player.pos.distanceTo(point.fromArray(goal()))<(driving()?3:2.55);
  function cancel() {
    if(fight) enemies.setWorkRoster([]);
    if(driving()){
      bike.position.copy(player.pos);
      bike.rotation.y=player.yaw;
      bikeBody.set(bike.position,player.yaw);
      for(const sign of [1,-1]){
        const foot=player.pos.clone().add(new T.Vector3(sign*.91,0,0).applyAxisAngle(T.Object3D.DEFAULT_UP,player.yaw));
        if(physics.freeToStand(foot)){player.pos.copy(foot);player.previous.copy(foot);break;}
      }
      player.vel.setScalar(0);
    }
    task=boarding=null;
    bikeSpeed=steering=0;
    if(driving()){player.m.rideMotion=null;player.m.g.rotation.z=bike.rotation.z=0;}
    player.m.riding=false;
    pack.equip(-1);
    fight=false; id=-1; index=0; jobs.reset(); hide();
  }
  function finish() {
    const earned=profile.settle(id,24+Math.floor(left/9)+(id===11?profile.data.items.length*3:0),true);
    if(id===11) {
      profile.data.fans+=25;
      profile.data.posts.unshift('Vlog • Pelas lajes de Itabuna');
      profile.data.posts.length=Math.min(8,profile.data.posts.length);
      profile.save();
    }
    hud.message(careers[id][0]+' • +'+earned+' fichas');
    cancel();
  }
  const precision=()=>id===10||id===6;
  const timing=()=>Math.abs(phase-.5)<=1/6;
  function interact() {
    if(task)return true;
    if(id===3)return false;
    if(id<0||!close()||fight&&id===8) return false;
    if(precision()&&!timing()){hud.message(id===10?'Escapou! Tente no centro.':'Sem sinal • tente no centro');return true;}
    if(driving()&&Math.abs(bikeSpeed)>1.2){hud.message('Freie a moto antes de confirmar');return true;}
    if(index===0&&id===2){
      if(player.st!=='free'||player.pos.y>1){hud.message('Pare no ponto para embarcar');return true;}
      player.lock=null;
      bikeBody.set(bike.position,0,false);
      player.m.riding=true;player.m.rideMotion=rideMotion('Moto');
      player.pos.copy(bike.position);
      player.yaw=bike.rotation.y;
      player.vel.setScalar(0);
    }
    const verb=({4:index===2?'Separando material':'Recolhendo',5:'Focando',7:index?'Socorrendo':'Preparando resgate',11:index===2?'Publicando':'Gravando'})[id];
    if(verb){
      task={verb,time:0,duration:id===11?2:1.15};
      return true;
    }
    return advance();
  }
  function advance(){
    if(id===5 || id===11&&index<2) capture(false);
    if(id===8||id===9&&!index) {
      fight=true;
      enemies.setWorkRoster((id===8?[-35]:[-73,-62]).map(x=>({kind:'gunner',x,y:.12,z:id===8?-30:-1})));
      if(id===8) return true;
    }
    phase=0;
    if(++index===routes[id].length) finish();
    else hud.message(routes[id][index][0]);
    return true;
  }
  const passenger=new T.Vector3(),curb=new T.Vector3();
  function taxiStop(speed){
    if(id!==3)return false;
    if(boarding)return true;
    if(!index||player.pos.distanceTo(point.fromArray(goal()))>4.4)return false;
    if(Math.abs(speed)>.9){hud.message('Freie até parar no ponto');return true;}
    const waiting=index===1?passenger:curb;
    const door=new T.Vector3();
    let sideOfDoor;
    for(const side of [-1,1]){
      const pos=new T.Vector3(side*1.49,0,-.79).applyAxisAngle(T.Object3D.DEFAULT_UP,player.yaw).add(player.pos);
      if((!door.lengthSq()||pos.distanceTo(waiting)<door.distanceTo(waiting))&&physics.freeToStand(pos)){door.copy(pos);sideOfDoor=side;}
    }
    if(!door.lengthSq()){hud.message('Deixe uma lateral livre');return true;}
    const seat=new T.Vector3(sideOfDoor*.46,0,-.79).applyAxisAngle(T.Object3D.DEFAULT_UP,player.yaw).add(player.pos);
    boarding={waiting,door,seat,side:sideOfDoor,t:0,duration:1.18+door.distanceTo(waiting)/2.65};
    return true;
  }
  function drawFare(speed,integrity){
    const near=index>0&&player.pos.distanceTo(point.fromArray(goal()))<=4.4;
    const label=index===1?'Embarcar passageiro':'Desembarcar passageiro';
    hud.interact(boarding?null:near?'no ponto':'táxi',controls.code('interact'),near?label:'Sair do');
    hud.objective({chapter:'Táxi • '+Math.round(Math.abs(speed)*3.6)+' km/h • '+Math.ceil(integrity)+'%',
      title:boarding?(index===1?'Passageiro embarcando':'Passageiro desembarcando'):routes[3][index][0],
      seconds:Math.ceil(left),progress:index+'/2',count:null,
      hint:boarding?'Aguarde o passageiro':near?'Freie e confirme com '+controls.code('interact').replace('Key',''):'Siga o GPS • '+controls.code('jump').replace('Space','Espaço')+' para frear'});
  }
  return {
    reset(){
      cancel();
      bike.position.fromArray(routes[2][0][1]);
      bike.rotation.set(0,0,0);
      bikeBody.set(bike.position);
    },
    routes,assignTaxi(v){taxi=v;},taxiStop,drawFare,
    boarded(){if(id===3&&!index){index=1;hud.message(routes[3][1][0]);}},
    get boarding(){return !!boarding;},
    get passengerDoor(){return boarding;},
    get status(){return id<0?jobs.status:{label:needTaxi()?'Entrar no táxi':routes[id][index][0],seconds:Math.ceil(left),step:index+1,total:routes[id].length};},
    cancel,interact,get driving(){return driving();}, get active(){return Math.max(id,jobs.active);},
    get target(){return goal()||jobs.target;},
    start(i) {
      if(i===3&&(!taxi||taxi.wreck))return false;
      if(this.active>=0||!routes[i]?.length) return false;
      if(i===3){
        const n=(profile.data.jobs[3]||0)%fares.length;
        routes[3].splice(1,2,...fareRoute(n));
        [passenger,curb].forEach((v,j)=>v.set(fares[n][j][3],.12,fares[n][j][4]));
      }
      id=i; index=i===3&&player.workTaxi?1:0; phase=0; left=(i===11?210:155)-((profile.data.jobs[i]||0)%2)*35;
      return true;
    },
    step(dt) {
      if(id<0) return;
      if(boarding){
        boarding.t+=dt;
        if(boarding.t>=boarding.duration){
          boarding=null;
          if(index===2){finish();return;}
          index=2;
          hud.message(routes[3][2][0]);
        }
        return;
      }
      phase=(phase+dt*.69)%1;
      if((left-=dt)<=0){cancel();hud.message('Turno encerrado • tempo esgotado');return;}
      if(task){
        if(!close()){task=null;hud.message('Ação interrompida • volte ao ponto');return;}
        task.time+=dt;
        if(task.time>=task.duration){task=null;advance();}
        return;
      }
      if(id===8&&fight&&!enemies.workCount) finish();
    },
    drive(dt) {
      player.inv=Math.max(0,player.inv-dt);
      const [x,z]=controls.movement();
      const braking=controls.held('jump');
      const move=handleRide('Moto',18,bikeSpeed,steering,z,x,braking,dt);
      steering=move.turn;
      bikeSpeed=deliveryBike.move(player,move.speed,move.rotation,dt);
      advanceRide(player.m.rideMotion,bikeSpeed,steering,braking,dt);
    },
    draw(now,visible,dt) {
      hide();
      const i=this.active;
      const outfit=visible?(i<0?profile.data.outfit:i):-1;
      pack.equip(id===3&&player.driving||id===7&&index===1?-1:outfit);
      if(!careers[outfit])return;
      cargo.material.color.setHex(careers[outfit][3]);
      if(id<0)return;
      if(driving()){
        const m=player.m;
        bike.position.copy(m.g.position);bike.rotation.set(0,player.yaw,m.rideMotion.lean*.34,'YXZ');
        m.g.rotation.z=bike.rotation.z;m.g.translateZ(-.14);
        holdMeal(m,m.g.localToWorld(point.set(0,1.14,.608).divideScalar(m.g.scale.x)),1,.29);
        player.m.g.visible=true;
      }
      if(id===3 && (index<=1||boarding)){
        person.visible=true;
        if(boarding){
          const {waiting,door,seat,t,duration}=boarding;
          const age=index===1?t:duration-t;
          const enter=T.MathUtils.smoothstep(age,duration-1.04,duration-.28);
          person.position.lerpVectors(waiting,door,Math.min(1,age/(duration-1.04))).lerp(seat,enter);
          person.position.y-=.43*enter;
          const facing=index===1?1:-1;
          person.rotation.y=Math.atan2((door.x-waiting.x)*facing,(door.z-waiting.z)*facing);
          person.visible=enter<.82;
        }else{
          person.position.copy(passenger);
          person.rotation.y=Math.atan2(player.pos.x-passenger.x,player.pos.z-passenger.z);
        }
      }
      const carried=id===7&&index===1;
      person.userData.carried=carried;
      if(carried){
        person.visible=true;
        person.position.copy(player.m.g.position);
        person.rotation.y=player.yaw;
        person.translateZ(-.52);person.position.y+=.32;
      }
      const at=goal();
      if(!at)return;
      if((id===5&&index===0)||(id===7&&index===0)){
        person.visible=true;person.position.fromArray(at);person.position.x+=1.1;
        person.rotation.y=Math.atan2(player.pos.x-person.position.x,player.pos.z-person.position.z);
      }
      if(person.visible) animRig(resident,{mode:'free',spd:boarding?2.65:0,air:false,vy:0,tw:1,carried},dt);
      if([4,6,9].includes(id)){
        prop.visible=true;prop.position.fromArray(at);
        if(id===6)prop.scale.y=2;
        else prop.scale.y=1;
      }
      const ladder=at[1]>player.pos.y+3 && climbs.find(c=>c.exit===at);
      mission.guideTo(ladder?ladder.foot:at,now);
      if(id===3&&player.driving)return;
      const action=needTaxi()?'Entre no táxi amarelo':id===8&&fight?'Vença o capanga':routes[id][index][0];
      if(task){
        hud.interact(null);
        const reach=Math.sin(Math.PI*task.time/task.duration);
        if(id===4||id===7){
          player.m.torso.rotation.x=.65*reach;
          player.m.sR.rotation.x=-1.1*reach;
        }else{
          player.m.sL.rotation.x=player.m.sR.rotation.x=-1.25*reach;
          player.m.eL.rotation.x=player.m.eR.rotation.x=-.7*reach;
        }
      }
      else if(close()&&id!==3&&!(id===8&&fight))hud.interact(action,controls.code('interact'),'Confirmar');
      const meter='─────────'.split('');meter[Math.floor(phase*9)]='◆';
      const key=controls.code('interact').replace('Key','');
      const hint=ladder?'Use '+key+' na escada e segure '+controls.code('fwd').replace('Key','')+' para subir':
        task?task.verb+' • '+Math.floor(task.time/task.duration*100)+'% • fique no ponto':
        precision()&&close()?meter.slice(0,3).join('')+'['+meter.slice(3,6).join('')+']'+meter.slice(6).join('')+' '+key+' entre colchetes':
        driving()?Math.round(Math.abs(bikeSpeed)*3.6)+' km/h • freie e use '+key:
        id===8&&fight?'Derrote o alvo marcado para receber':
        id===9&&fight?'Fuja dos atiradores com a maleta' :'Siga a seta • '+key+' no destino';
      hud.objective({chapter:careers[id][0]+' • Nv. '+levelFor(profile.data.jobs[id]||0),title:action,
        hint,seconds:Math.ceil(left),progress:(index+1)+'/'+routes[id].length,count:null});
    }
  };
}
