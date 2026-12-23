import * as T from 'three';
import {districtAt,districts} from './neighborhoods';
import {createVenues} from './venues';
import {createWork} from './city-work';
import {careers,homes,furniture} from './nerd-profile';
import {createCastRig} from './rig';

const park=[30,.12,13];
const services={
  mall:'Comprar decoração',market:'Comprar lanche • 3',gym:'Treinar impulso • 4',police:'Pegar recompensa',
  clinic:'Recuperar vida',pizza:'Pedir pizza • 5',cafe:'Almoçar • 4',lan:'Editar vídeo',
  ruin:'Procurar tesouro',studio:'Iniciar vlog',friend:'Conversar',subway:'Viajar ao Centro • 2',
  campus:'Curso de fotografia',tower:'Pegar maleta',farm:'Colher cacau',workshop:'Pegar moto',
  home:'Dormir até de manhã',
};
export function createCityLife(ctx) {
  const {plan,player,profile,wallet,city,scene,camera,cast,renderer,physics,hud,controls,mission,jobs,clock}=ctx;
  const {data}=profile;
  const venues=createVenues(ctx);
  const work=createWork(ctx,capture);
  const date=createCastRig(cast,'adulta',1.7/cast.get('adulta').getObjectByProperty('isSkinnedMesh',true).geometry.boundingBox.max.y,scene).g;
  date.position.fromArray(park);date.visible=false;
  let pin,elapsed=0,invite='',timer=0;
  const pinPoint=new T.Vector3();
  const district=()=>districts[venues.current?.district??districtAt(plan,player.pos.x,player.pos.z)][0];
  const guide=(name,at)=>{pin=at?{name,at}:null;return pin?'GPS • '+name:'GPS desligado';};
  const message=text=>hud.message(text);
  function capture(selfie){
    const cam=camera.clone();
    if(selfie){
      const center=player.pos.clone().add(new T.Vector3(0,1.28,0));
      const end=center.clone().add(new T.Vector3(Math.sin(player.yaw)*2,.52,Math.cos(player.yaw)*2));
      cam.position.lerpVectors(center,end,physics.cameraFraction(center,end));cam.lookAt(center);
    }
    renderer.render(scene,cam,performance.now(),0);
    const photo=document.createElement('canvas');
    photo.width=384;photo.height=Math.round(384/cam.aspect);
    photo.getContext('2d').drawImage(renderer.canvas,0,0,photo.width,photo.height);
    data.photo=photo.toDataURL('image/jpeg',.76);
    data.caption=(selfie?'Selfie':'Foto')+' • '+district();
    data.shared=false;
    return profile.save()?'Foto salva na galeria':'Foto disponível nesta sessão';
  }
  function publish(){
    if(!data.photo||data.shared)return 'Tire uma foto nova.';
    data.shared=true;
    const likes=4+data.home+data.items.length*2;
    data.posts=[data.caption+' • '+likes+' curtidas',...data.posts].slice(0,8);
    data.fans+=likes;profile.save();
    return '+'+likes+' fãs';
  }
  function accept(i){
    if(player.driving||player.swimming)return 'Volte a pé para começar um turno.';
    if(work.active>=0)return 'Encerre o turno atual.';
    if(venues.current)venues.exit();
    if(i<2)return guide(careers[i][0],jobs.routes[i].start);
    pin=null;
    work.start(i);
    return careers[i][1]+' • Siga a seta!';
  }
  function eat(price){
    if(!wallet.spend(price,'Alimentação'))return 'Saldo insuficiente.';
    player.hp=player.mhp;player.fieldBoost=25;return 'Vida cheia • impulso por 25 s';
  }
  function visit(v){
    const kind=v.kind;
    const job={police:8,studio:11,campus:5,tower:9,workshop:2}[kind];
    if(job!=null)return accept(job);
    if(kind==='home'){
      clock.seconds=(Math.floor(clock.seconds/360)+1)*360+8;
      player.hp=player.mhp;return 'Bom dia, Chico!';
    }
    if(kind==='subway'){
      if(!wallet.spend(2,'Metrô'))return 'Saldo insuficiente.';
      venues.exit([-11,.12,41.25]);return 'Estação Centro';
    }
    if(kind==='mall'){
      const item=[0,1,2,3,4].find(i=>!data.items.includes(i));
      return item==null?'Coleção completa':profile.buy(item);
    }
    if(kind==='ruin'||kind==='farm'){
      const day=Math.floor(clock.seconds/360);
      if(data[kind]===day)return 'Volte amanhã.';
      data[kind]=day;profile.save();wallet.pay(8,v.name);return '+8 fichas';
    }
    if(kind==='lan')return publish();
    if(kind==='clinic'){player.hp=player.mhp;return 'Vida restaurada';}
    if(kind==='friend'){profile.message('Nox • O galpão tem um tesouro por dia.');return 'Nox enviou uma dica.';}
    return eat(({market:3,gym:4,pizza:5,cafe:4})[kind]);
  }
  function interaction(){
    if(work.active>=0)return;
    const v=venues.current;
    if(v) {

      if(v.kind==='mall'&&Math.abs(player.pos.x)>3 && Math.abs(player.pos.z)<3){
        if(player.pos.x<0)return ['Praça de alimentação','Lanche • 3',()=>message(eat(3))];
        const tech=[1,2,3,4].find(i=>!data.items.includes(i));
        if(tech!=null)return ['Loja de tecnologia',furniture[tech].join(' • '),()=>message(profile.buy(tech))];
      }
      if(v.kind==='mall'&&player.pos.z< -1.3 && Math.abs(player.pos.x)<2.5){
        const next=furniture.findIndex((_,i)=>!data.items.includes(i));
        if(next>=0)return ['Loja do lar',furniture[next].join(' • '),()=>message(profile.buy(next))];
      }
      if(player.pos.z>3.8)return ['Rua','Sair',()=>venues.exit()];
      if(player.pos.z<(v.kind==='subway'?-25.3:-1.3) && Math.abs(player.pos.x)<2.5)return [v.name,services[v.kind],()=>message(visit(v))];
      return;
    }
    const entry=venues.nearby();
    if(entry)return [entry.name,'Entrar',()=>{
      if(entry.kind==='home'&&entry.tier!==data.home)return message('Seu endereço • '+homes[data.home][0]);
      if(!data.visits.includes(entry.name)){data.visits.push(entry.name);profile.save();}
      venues.enter(entry);pin=null;
    }];
    if(invite&&player.pos.distanceToSquared(date.position)<6)return [invite,'Encontrar',()=>{
      data.friends[invite]=(data.friends[invite]||0)+1;
      profile.message(invite+' • Adorei o passeio! Da próxima vez, traz pizza.');
      capture(true);invite='';pin=null;message('Encontro concluído • selfie salva');
    }];
    const npc=city.neighbor?.();
    if(npc&&!wallet.closest()&&!jobs.nearby()&&!ctx.climbs.some(c=>Math.hypot(c.foot[0]-player.pos.x,c.foot[2]-player.pos.z)<1.8))return [npc.name,'Conversar',()=>{
      const count=data.friends[npc.name]||0;
      data.friends[npc.name]=count+1;profile.save();
      hud.dialog([{speaker:npc.name,role:npc.role,text:count?'Chico, você voltou! Já tentou pescar na ponte de São Caetano?':npc.line}]);
    }];
  }
  return {
    venues,profile,wallet,player,plan,work,guide,accept,eat,publish,capture,district,
    get target(){return work.target||pin?.at;},
    meet(name){invite=name;profile.message(name+' • Te espero na praça do Centro.');return guide(name,park);},
    ride(v){
      if(player.driving||player.swimming)return 'Volte a pé para embarcar.';
      if(work.active>=0)return 'Termine seu turno.';
      if(!wallet.spend(3,'Ônibus • '+v.name))return 'Saldo insuficiente.';
      venues.exit();
      const hp=player.hp;ctx.placePlayer(v.at);player.hp=hp;pin=null;
      clock.seconds+=8;
      return 'Desembarque • '+v.name;
    },
    reset(){venues.exit();work.cancel();invite='';pin=null;},
    interact(){
      if(work.interact())return true;
      const action=interaction();
      if(action){action[2]();return true;}
      return Boolean(venues.current||work.driving);
    },
    step(dt){
      work.step(dt);
      elapsed+=dt;timer+=dt;
      if(timer>74){
        timer=0;
        const i=2+Math.floor(elapsed/74)%10;
        profile.message(careers[i][1]+' • Tem turno de '+careers[i][0]+' no app Empregos!');
        message('ZapZap • '+careers[i][1]);
      }
      city.routine?.(clock.seconds,data.fans,work.active>=0?work.active:data.outfit??-1,ctx.enemies.liveCount>0);
      if(pin&&!invite&&player.pos.distanceToSquared(pinPoint.fromArray(pin.at))<2)pin=null;
    },
    draw(now,dt,visible){
      venues.update(dt,visible);
      date.visible=Boolean(invite&&visible&&!venues.current);
      work.draw(now,visible,dt);
      if(!visible||work.active>=0)return;
      const v=venues.current;
      if(!v&&pin)mission.guideTo(pin.at,now);
      hud.objective({chapter:district(),title:v?.name||pin?.name||'Cidade Viva',count:null,progress:null,seconds:null,
        hint:v?(v.kind==='mall'?'Lanches à esquerda • tecnologia à direita • móveis ao fundo':'Balcão ao fundo • saída no tapete verde'):pin?'Siga a seta • Esc para abrir o GPS':'Esc • Celular, empregos e moradia. Explore os anéis dourados.'});
      const a=interaction();
      if(a)hud.interact(a[0],controls.code('interact'),a[1]);
    },
  };
}
