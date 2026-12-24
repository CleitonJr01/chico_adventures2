import { convoy, escapeCourse, horde, reinforcement } from './escape-course';
import { smoothstep } from '../engine/math';
import { animRig } from './rig';
import { createVehicleWorkshop } from './vehicle-models';

const chaseStart = [-29,.14,41.35];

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
  const cars=convoy.map(({x})=>{
    const car=workshop.create({model:'suv',size:[2,1.65,4.7],color:0x231c35});
    car.rotation.y=Math.PI/2;
    car.position.set(x,0,36.8);
    car.visible=false;
    scene.add(car);
    return car;
  });
  const {ladder,cable,stops}=escapeCourse(layout);
  let pursuit=0, arrivals=0;
  const {x,h:y,z,w}=stops.at(-1);
  const edge=x+w/2;
  const key=a=>controls.code(a).replace(/^(Key|Digit)/,'').replace(/(Left|Right)$/,'');
  let remaining=0, rode=false, climbed=false;
  const target=()=>stage===0 ? ladder.foot : stage===2 && !rode && player.st!=='grind' ? cable.end : stops[stage].at;
  let phase=null,time=0,stage=0,phone=false,impact=false;
  const timeLimit=()=>stage===0 ? 15 : stage===2 ? 16 : 10;
  function enter(next) { phase=next; time=0; impact=false; }
  function resetRun() {
    onScene();
    player.freestyle=true;
    player.fleeing=true;
    pursuit=stage?1.25:5;
    arrivals=0;
    rode=climbed=false;
    remaining=timeLimit();
    const from=stage ? stops[stage-1].at : chaseStart;
    const to=target();
    placePlayer(from,Math.atan2(to[0]-from[0],to[2]-from[2]));
    enemies.setRoster(horde,0,{speed:1,damage:.55,health:1,attackDelay:stage?0:3.5});
    hud.message(stage?'CONTINUE PELOS TELHADOS':'ELES NÃO PARAM DE VIR • CORRA!');
    enter('run');
    hud.prologue('fight');
  }
  function rooftop() {
    onScene();
    player.fleeing=false;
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
    const jump=key('jump'),dash=key('dash');
    const lessons=[
      ['Fuja dos capangas de Levi 007',`${key('interact')} / R3 na escada amarela • ${key('fwd')} para subir`],
      ['Salte para a laje ao lado',`${jump} / A • Pule de novo no ar para ganhar altura`],
      rode || player.st==='grind' ? ['Desça pelo cabo','Solte a direção e deixe o cabo levar você até a laje']
        : ['Grind no cabo',`Corra até o cabo e aperte ${key('slide')} / RT na borda`],
      ['Mude de direção',`Salte para a outra laje • ${dash} / RB no ar dá impulso`],
      ['Atravesse a rua pelo alto',`Salte correndo • Use ${dash} / RB no alto e solte a direção`],
      ['Despiste a horda',`Vire à direita e salte para a última laje com ${jump} / A`],
    ];
    const [title,lesson]=lessons[stage];
    const hint=player.st==='hang' ? `${jump} / A • Puxe o corpo para a borda`:
      player.st==='climb' ? `${key('fwd')} / analógico para cima • Suba até a laje` : lesson;
    hud.objective({chapter:'Fuga com Nami',title,hint,count:null,seconds:Math.ceil(remaining),progress:`${stage+1}/${stops.length}`});
    guideTo(target(),now);
  }
  function portrait(dt) {
    hero.g.visible=true;
    animRig(hero,{mode:'free',spd:0,air:false,vy:0,tw:1,phone},dt);
    camera.fov=48;
    camera.position.set(x+.6,y+1.74,z+3.6);
    camera.lookAt(x,y+1.15,z);
    if(phase==='slap') {
      const swing=Math.sin(Math.PI*smoothstep(time/.48));
      nami.position.x=x+.55-swing*.25;
      nami.rotation.z=swing*.29;
      const recoil=Math.sin(Math.PI*smoothstep((time-.18)/.44));
      hero.head.rotation.z=-.55*recoil;
      hero.head.rotation.y=-.49*recoil;
      hero.g.position.x=x-.44-.19*recoil;
      hero.g.rotation.z=.11*recoil;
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
    // Clear the parapet with the whole cutout before dropping below the roof.
    const height=y+7*t-(y+7-.12)*t*t;
    const leap=1-(1-t)**4;
    nami.position.set(x+.55+(edge+1.7-x-.55)*leap,height,z);
    nami.rotation.z=-.18*Math.sin(Math.PI*t);
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:settings.motion;
    const follow=smoothstep(motion/.5);
    camera.position.set(edge+2,5.5+(1.1+height*(1-.55*motion)-5.5)*follow,z+10-4.5*follow);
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
      stage=0;
      enter('convoy');
      onScene();
      phone=false;
      player.fleeing=true;
      set.activate(false);
      scene.add(nami);
      enemies.setRoster(horde);
      enemies.hideActors();
      for(const car of cars) car.visible=true;
      audio.play('alarm');
    },
    stop() {
      player.fleeing=false;
      enter(null);
      for(const car of cars) car.visible=false;
      nami.visible=true;
      set.restoreNami();
      hero.phone.visible=false;
      guideTo(null);
    },
    step(defeated,dt) {
      if(phase==='convoy' && time>2.25) resetRun();
      if(phase==='run') {
        const p=player.pos;
        remaining-=dt;
        pursuit-=dt;
        if(pursuit<=0) {
          const spawn=reinforcement(stops,stage,arrivals++,p);
          if(spawn) enemies.reinforce(spawn);
          pursuit=stage ? 1.35 : 1.8;
        }
        const stop=stops[stage];
        if(stage===0 && player.st==='climb' && player.grip?.foot===ladder.foot) climbed=true;
        if(stage===2 && player.st==='grind' && player.rail?.progress<.38 && player.rail.sign===-1 &&
            player.rail.track.from.distanceToSquared({x:cable.start[0],y:cable.start[1],z:cable.start[2]})<.01) rode=true;
        const landed=player.grounded && Math.abs(p.y-stop.h)<.35 &&
          Math.abs(p.x-stop.x)<=stop.w/2 && Math.abs(p.z-stop.z)<=stop.d/2;
        const missedCable=stage===2 && landed && !rode;
        const missedLadder=stage===0 && landed && !climbed;
        if(defeated || remaining<=0 || missedLadder || missedCable || (stage>0 && p.y<3) ||
            Math.hypot(p.x-stop.x,p.z-stop.z)>34) {
          const reason=missedLadder?'USE A ESCADA':missedCable?'USE O CABO':remaining<=0?'TEMPO ESGOTADO':defeated?'PEGO PELOS CAPANGAS':'QUEDA';
          resetRun();
          hud.message(`${reason} • RETOME A FUGA`);
          return false;
        }
        if(landed) {
          audio.play('checkpoint');
          stage++;
          pursuit=.85;
          if(stage===stops.length) rooftop();
          else remaining=timeLimit();
        }
        return phase==='run';
      }
      if(phase==='slap' && time>.65) {
        nami.position.set(x+.55,y,z);
        nami.rotation.z=hero.head.rotation.z=hero.head.rotation.y=hero.g.rotation.z=0;
        hero.g.position.x=x-.44;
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
          cars.forEach((car,i)=>{car.position.x=convoy[i].x-16*(1-smoothstep((time-i*.13)/1.25));});
          if(time>1.45) enemies.draw(dt,1);
          camera.fov=61;
          camera.position.set(-35,5.2,52);
          camera.lookAt(-38,1,37);
        } else runHud(now);
        nami.visible=hero.g.visible;
        hero.g.localToWorld(nami.position.set(.29,.39,-.36));
        nami.rotation.set(-.14,hero.g.rotation.y,-.19+.055*Math.sin(time*9));
        nami.scale.setScalar(.78);
      } else portrait(dt);
      camera.updateProjectionMatrix();
    },
  };
}
