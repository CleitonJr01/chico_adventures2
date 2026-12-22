import { Vector3 } from 'three';
import { smoothstep } from '../engine/math';
import { animRig } from './rig';
import { createVehicleWorkshop } from './vehicle-models';

const chaseStart = [-29,.14,41.35];
const gang = [-39,-32,-25].map(x=>({kind:'gunner',x,z:38.8}));
const roofLines = [
  {speaker:'ChicoNerd',text:'Ufa. Se você quiser, na volta eu te carrego também.'},
  {speaker:'Nami',text:'Essas suas brincadeiras sacanas acabam aqui, Chico! Mais um oba-oba contigo e o Levi Fera 007 me mata!'},
  {speaker:'ChicoNerd',text:'Tá bom… Quer que eu chame um carro?'},
  {speaker:'Nami',text:'Não precisa. Eu desço aqui.'},
];
const vow = [
  {speaker:'ChicoNerd',text:'Ela desceu mesmo. E eu aqui em cima, sem casa, sem namorada e com a cara ardendo.'},
  {speaker:'ChicoNerd',text:'Chega. Eu prometo que vou acabar com o reinado de Levi Fera 007 em Itabuna City.'},
  {speaker:'ChicoNerd',role:'YouTube • Gravando',text:'Fala, galera! Voltamos às avaliações de filmes pornôs. Hoje o cenário é externo… e, se alguém quiser namorar, o link tá na descrição.'},
];

export function createRooftopEscape({scene,set,layout,camera,player,placePlayer,enemies,hud,controls,audio,settings,fx,onScene,onComplete,guideTo}) {
  const hero=player.m, nami=set.nami;
  const workshop=createVehicleWorkshop();
  const palm=workshop.box(nami,0xffc195,.19,.22,.09,0,0,0);
  const arm=workshop.box(nami,0xffb582,.6,.095,.095,0,0,0);
  palm.visible=arm.visible=false;
  const cars=gang.map(({x})=>{
    const car=workshop.create({model:'suv',size:[2,1.65,4.7],color:0x231c35});
    car.rotation.y=Math.PI/2;
    car.position.set(x,0,36.8);
    car.visible=false;
    scene.add(car);
    return car;
  });
  const ladder=layout.climbs.find(c=>c.foot[0]>-24 && c.foot[0]<-20 && Math.abs(c.foot[2]-43)<1);
  const roof=layout.cityPlan.buildings.find(b=>Math.abs(b.x+12)<1 && Math.abs(b.z-48)<1);
  const {x,h:y,z}=roof;
  const destination=[x,y,z];
  const edge=x+roof.w/2;
  const key=a=>controls.code(a).replace(/^Key/,'');
  const focus=new Vector3();
  let phase=null,time=0,stage=0,phone=false,impact=false;
  function enter(next) { phase=next; time=0; impact=false; }
  function resetRun() {
    onScene();
    player.freestyle=true;
    placePlayer(chaseStart,Math.atan2(ladder.foot[0]-chaseStart[0],ladder.foot[2]-chaseStart[2]));
    enemies.setRoster(gang,0,{speed:1,damage:.45,health:1});
    stage=0;
    enter('run');
    hud.prologue('fight');
  }
  function rooftop() {
    onScene();
    enter('slap');
    enemies.setRoster([]);
    guideTo(null);
    hud.prologue('scene');
    hero.g.visible=true;
    hero.g.position.set(x-.44,y,z);
    hero.g.rotation.set(0,1.28,0);
    scene.add(nami);
    nami.visible=true;
    nami.scale.setScalar(1);
    nami.position.set(x+.55,y,z);
    nami.rotation.set(0,-.32,0);
  }
  function runHud(now) {
    const hanging=player.st==='hang';
    const climbing=player.st==='climb';
    const hint=hanging?`${key('jump')} / A • Puxe o corpo para a borda`:
      climbing?`${key('fwd')} / analógico para cima • Suba até a laje`:
      stage===0?`${key('interact')} / R3 junto à escada amarela • ${key('fwd')} para subir`:
      `${key('jump')} duas vezes • ${key('dash')} no ar para atravessar o vão`;
    hud.objective({chapter:'Fuga com Nami',title:stage?'Salte até a outra laje':'Escape dos capangas',hint,
      count:null,seconds:null,progress:stage?'2/2':'1/2'});
    const goal=stage?destination:ladder.foot;
    guideTo(goal,now);
  }
  function portrait(dt) {
    hero.g.visible=true;
    animRig(hero,{mode:'free',spd:0,air:false,vy:0,tw:1,phone},dt);
    camera.fov=48;
    camera.position.set(x+.6,y+1.74,z+3.6);
    camera.lookAt(x,y+1.15,z);
    if(phase==='slap') {
      const swing=Math.sin(Math.PI*smoothstep(time/.48));
      palm.visible=arm.visible=time<.48;
      arm.position.set(-.26,1.3,.23);
      arm.rotation.z=.9-swing*1.15;
      palm.position.set(-.26-.31*Math.cos(arm.rotation.z),1.3-.31*Math.sin(arm.rotation.z),.25);
      palm.rotation.z=arm.rotation.z;
      nami.position.x=x+.55-swing*.25;
      nami.rotation.z=swing*.29;
      hero.head.rotation.z=-.52*swing;
      if(!impact && time>.22) {
        impact=true;
        fx.burst(x,y+1.4,z+.2,8,fx.SM2);
        audio.play('shock');
      }
    }
    if(phase==='vow') {
      hero.g.rotation.y=.24;
      camera.position.set(x+.36,y+1.65,z+2.8);
      camera.lookAt(x-.44,y+.9,z);
    }
    if(phase!=='fall') return;
    const t=Math.min(1,time/1.65);
    const height=y+6*t-(y+6-.12)*t*t;
    nami.position.set(x+.55+(edge+1.7-x-.55)*(1-(1-t)**2),height,z);
    nami.rotation.z=-.18*Math.sin(Math.PI*t);
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:settings.motion;
    const follow=smoothstep(motion/.5);
    camera.position.set(edge+4.6,5.5+(1.1+height*(1-.55*motion)-5.5)*follow,z+14-8.5*follow);
    camera.lookAt(edge+(nami.position.x-edge)*follow,5.5+(height+.92-5.5)*follow,z);
    if(t===1 && !impact) {
      impact=true;
      fx.dust(edge+1.7,.12,z,26,5,1.5);
      audio.play('shock');
    }
    if(impact) nami.scale.y=1-.34*Math.sin(Math.PI*smoothstep((time-1.65)/.36));
  }
  return {
    get active(){return Boolean(phase);},
    get running(){return phase==='run';},
    start() {
      enter('convoy');
      onScene();
      phone=false;
      set.activate(false);
      scene.add(nami);
      enemies.setRoster(gang);
      enemies.hideActors();
      for(const car of cars) car.visible=true;
      audio.play('alarm');
    },
    stop() {
      enter(null);
      for(const car of cars) car.visible=false;
      palm.visible=arm.visible=false;
      nami.visible=true;
      set.restoreNami();
      hero.phone.visible=false;
      guideTo(null);
    },
    step(defeated) {
      if(phase==='convoy' && time>2.25) resetRun();
      if(phase==='run') {
        const p=player.pos;
        if(defeated || p.distanceToSquared(focus.fromArray(chaseStart))>46**2) {
          resetRun();
          hud.message('DE NOVO • PROCURE A ESCADA AMARELA');
          return false;
        }
        if(player.grounded && p.y>7.9) stage=1;
        if(player.grounded && p.y<1) stage=0;
        if(player.grounded && Math.abs(p.y-y)<.35 && Math.abs(p.x-x)<roof.w/2 && Math.abs(p.z-z)<roof.d/2) rooftop();
        return phase==='run';
      }
      if(phase==='slap' && time>.65) {
        palm.visible=arm.visible=false;
        nami.position.set(x+.55,y,z);
        nami.rotation.z=hero.head.rotation.z=0;
        enter('talk');
        hud.dialog(roofLines,()=>enter('fall'));
      } else if(phase==='fall' && time>2.55) {
        enter('vow');
        hud.dialog(vow,onComplete,line=>{phone=Boolean(line.role);});
      }
      return false;
    },
    draw(dt,now) {
      time+=dt;
      if(phase==='convoy' || phase==='run') {
        if(phase==='convoy') {
          hero.g.position.set(-27,.14,49.5-8.15*smoothstep(time/2.25));
          hero.g.rotation.set(0,Math.PI,0);
          animRig(hero,{mode:'free',spd:5,air:false,vy:0,tw:1},dt);
          cars.forEach((car,i)=>{car.position.x=gang[i].x-16*(1-smoothstep((time-i*.13)/1.25));});
          if(time>1.45) enemies.draw(dt,1);
          camera.fov=61;
          camera.position.set(-33,3.5,46);
          camera.lookAt(-32,1,37);
        } else runHud(now);
        nami.visible=hero.g.visible;
        hero.g.localToWorld(nami.position.set(0,.28,-.27));
        nami.rotation.set(-.14,hero.g.rotation.y+Math.PI,.08*Math.sin(time*9));
        nami.scale.setScalar(.78);
      } else portrait(dt);
      camera.updateProjectionMatrix();
    },
  };
}
