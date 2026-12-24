import {createWorkPack} from './work-pack';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from 'three';
import {createVehicleWorkshop} from './vehicle-models';
import {animRig,createCastRig} from './rig';
import {careers,levelFor} from './nerd-profile';

const street=(x,z)=>[x,.12,z];
export function workRoutes(climbs) {
  const roof=(x,z)=>climbs.reduce((a,b)=>Math.hypot(a.exit[0]-x,a.exit[2]-z)<Math.hypot(b.exit[0]-x,b.exit[2]-z)?a:b).exit;
  return [
    [],[],
    [['Pegar moto e pedido',street(15,36)],['Entregar no mercado',street(115,82)],['Devolver a moto',street(15,36)]],
    [['Pegar táxi',street(-16,36)],['Embarcar passageiro',street(-48,70)],['Deixar na faculdade',street(-25,-96)]],
    [['Recolher papel',street(10,41)],['Recolher plástico',street(43,63)],['Reciclar na praça',street(31,104)]],
    [['Fotografar encontro na praça',street(31,13)],['Fotografar regata',[-24,.42,137]]],
    [['Conectar antena',roof(18,45)],['Calibrar sinal',roof(57,45)]],
    [['Resgatar morador',roof(-22,45)],['Levar ao hospital',street(-25,88)]],
    [['Localizar capanga',street(-31,-30)]],
    [['Buscar maleta',street(-68,-1)],['Fugir até a feira',street(115,88)]],
    [['Fisgar no centro',[24,.42,137]],['Fisgar outro peixe',[24,.42,137]]],
    [['Gravar abertura',street(-25,-1)],['Filmar a laje',roof(-39,2)],['Publicar na lan house',street(25,-90)]],
  ];
}
export function createWork({player,physics,scene,cast,controls,view,profile,jobs,enemies,climbs,hud,mission},capture) {
  const routes=workRoutes(climbs);
  const taxi=createVehicleWorkshop().create({model:'taxi',size:[1.76,1.52,3.55],color:0xffc327});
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
  part(prop,0,.45,0,.58,.9,.57);
  part(prop,0,.89,0,.66,.08,.66,0xfef5db);
  scene.add(taxi,bike,prop);
  const assets=[taxi,bike,prop,person];
  const hide=()=>assets.forEach(m=>m.visible=false);
  hide();
  let id=-1,index=0,left=0,phase=0,fight=false;
  const driving=()=>index>0 && (id===2||id===3);
  const goal=()=>fight && id===8 ? enemies.closestWorker?.pos.toArray() : routes[id]?.[index]?.[1];
  const point=new T.Vector3();
  const close=()=>goal() && player.pos.distanceTo(point.fromArray(goal()))<(driving()?3:2.55);
  function cancel() {
    if(fight) enemies.setWorkRoster([]);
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
  function interact() {
    if(id<0||!close()||fight&&id===8) return false;
    if(id===10 && Math.abs(phase-.5)>1/6){hud.message('Escapou! Tente no centro.');return true;}
    if(index===0&&(id===2||id===3)){
      if(player.st!=='free'||player.pos.y>1){hud.message('Pare no ponto para embarcar');return true;}
      player.lock=null;
      player.m.riding=id===2;
    }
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
  return {
    cancel,interact,get driving(){return driving();}, get active(){return Math.max(id,jobs.active);},
    get target(){return goal()||jobs.target;},
    start(i) {
      if(this.active>=0||!routes[i]?.length) return false;
      id=i; index=0; phase=0; left=(i===11?210:155)-((profile.data.jobs[i]||0)%2)*35;
      return true;
    },
    step(dt) {
      if(id<0) return;
      phase=(phase+dt*.69)%1;
      if((left-=dt)<=0){cancel();hud.message('Turno encerrado • tempo esgotado');return;}
      if(id===8&&fight&&!enemies.workCount) finish();
    },
    drive(dt) {
      player.inv=Math.max(0,player.inv-dt);
      const [x,z]=controls.movement(), c=Math.cos(view.yaw),s=Math.sin(view.yaw);
      const scale=(id===2?18:15)/Math.max(1,Math.hypot(x,z));
      const v=player.vel;
      v.x+=((c*x-s*z)*scale-v.x)*dt*7;
      v.z+=((-s*x-c*z)*scale-v.z)*dt*7;

      if(Math.hypot(v.x,v.z)>.6) player.yaw=Math.atan2(v.x,v.z);
      physics.move(player,dt,1);
    },
    draw(now,visible,dt) {
      hide();
      const i=this.active;
      const outfit=visible?(i<0?profile.data.outfit:i):-1;
      pack.equip(id===3&&driving()||id===7&&index===1?-1:outfit);
      if(!careers[outfit])return;
      dye.color.setHex(careers[outfit][3]);
      for(const m of [bike,taxi]) {
        m.position.copy(player.m.g.position);m.rotation.y=player.yaw;
      }
      if(id<0)return;
      if(driving()){
        taxi.visible=id===3;bike.visible=id===2;
        if(taxi.visible) player.m.g.visible=false;
      }
      const carried=id===7&&index===1;
      if(carried){
        person.visible=true;
        person.position.copy(player.m.g.position);
        person.rotation.y=player.yaw;
        person.translateZ(-.52);person.position.y+=.32;
      }
      const at=goal();
      if(!index&&(id===2||id===3)){
        const parked=id===2?bike:taxi;
        parked.visible=true;parked.position.fromArray(at);parked.rotation.y=Math.PI/2;
      }
      if(!at)return;
      if([3,5,7].includes(id) && (id===5||index===(id===3?1:0))){
        person.visible=true;person.position.fromArray(at);person.position.x+=1.1;
        person.rotation.y=Math.atan2(player.pos.x-person.position.x,player.pos.z-person.position.z);
      }
      if(person.visible) animRig(resident,{mode:'free',spd:0,air:false,vy:0,tw:1,carried},dt);
      if([4,6,9].includes(id)){
        prop.visible=true;prop.position.fromArray(at);
        if(id===6)prop.scale.y=2;
        else prop.scale.y=1;
      }
      mission.guideTo(at,now);
      const action=id===8&&fight?'Vença o capanga':routes[id][index][0];
      if(close()&&!(id===8&&fight))hud.interact(action,controls.code('interact'),'Confirmar');
      const meter='─────────'.split('');meter[Math.floor(phase*9)]='◆';
      const key=controls.code('interact').replace('Key','');
      const hint=id===10&&close()?meter.slice(0,3).join('')+'['+meter.slice(3,6).join('')+']'+meter.slice(6).join('')+' '+key+' entre colchetes':
        driving()?'WASD para dirigir • '+key+' no destino':'Siga a seta • '+key+' no destino';
      hud.objective({chapter:careers[id][0]+' • Nv. '+levelFor(profile.data.jobs[id]||0),title:action,
        hint,seconds:Math.ceil(left),progress:(index+1)+'/'+routes[id].length,count:null});
    }
  };
}
