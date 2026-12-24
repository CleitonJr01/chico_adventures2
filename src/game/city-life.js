import {lines} from './metro';
import * as T from 'three';
import {districtAt,districts} from './neighborhoods';
import {createInteriorActions} from './interior-actions';
import {createVenues} from './venues';
import {createWork} from './city-work';
import {careers,homes,furniture} from './nerd-profile';
import {createDates} from './dates';
import {makeMeal} from './interior-furniture';


const services={
  mall:'Comprar decoração',market:'Comprar lanche • 3',gym:'Treinar impulso • 4',police:'Pegar recompensa',
  clinic:'Recuperar vida',pizza:'Pedir pizza • 5',cafe:'Almoçar • 4',lan:'Editar vídeo',
  ruin:'Procurar tesouro',studio:'Iniciar vlog',friend:'Conversar',subway:'Consultar linhas',
  campus:'Curso de fotografia',tower:'Pegar maleta',farm:'Colher cacau',workshop:'Pegar moto',
  home:'Dormir até de manhã',
};
export function createCityLife(ctx) {
  const {plan,player,profile,wallet,city,scene,camera,renderer,physics,hud,controls,mission,jobs,clock}=ctx;
  const {data}=profile;
  const venues=createVenues(ctx);
  const actions=createInteriorActions(ctx,venues);
  const work=createWork(ctx,capture);
  const dates=createDates(ctx,capture);
  const pizza=makeMeal('pizza');
  pizza.visible=false;
  scene.add(pizza);
  let trip;
  let pin,elapsed=0,timer=0,delivery=0;
  data.album??=[];
  const pinPoint=new T.Vector3();
  const district=()=>districts[venues.current?.district??districtAt(plan,player.pos.x,player.pos.z)][0];
  const guide=(name,at)=>{
    if(work.active>=0||dates.active)return 'GPS em uso pela atividade atual.';
    pin=at?{name,at}:null;return pin?'GPS • '+name:'GPS desligado';};
  const message=text=>hud.message(text);
  function capture(selfie,partner){
    const restore=[];
    const cam=camera.clone();
    if(partner){
      const a=player.m.g,b=partner.g;
      const center=a.position.clone().lerp(b.position,.5);
      center.y+=1.18;
      const axis=b.position.clone().sub(a.position);
      const normal=new T.Vector3(-axis.z,0,axis.x).normalize();
      const range=Math.max(2.15,(axis.length()+1.2)/cam.aspect);
      const end=center.clone().addScaledVector(normal,range);end.y+=.35;
      cam.position.lerpVectors(center,end,physics.cameraFraction(center,end));cam.lookAt(center);
      for(const actor of [a,b]){
        const yaw=actor.rotation.y;
        restore.push(()=>actor.rotation.y=yaw);
        actor.rotation.y=Math.atan2(cam.position.x-actor.position.x,cam.position.z-actor.position.z);
      }
    }else if(selfie){
      const center=player.pos.clone().add(new T.Vector3(0,1.28,0));
      const end=center.clone().add(new T.Vector3(Math.sin(player.yaw)*2,.52,Math.cos(player.yaw)*2));
      cam.position.lerpVectors(center,end,physics.cameraFraction(center,end));cam.lookAt(center);
    }
    try{renderer.render(scene,cam,performance.now(),0);}finally{restore.forEach(fn=>fn());}
    const photo=document.createElement('canvas');
    photo.width=384;photo.height=Math.round(384/cam.aspect);
    photo.getContext('2d').drawImage(renderer.canvas,0,0,photo.width,photo.height);
    if(data.photo){
      data.album.unshift({photo:data.photo,caption:data.caption,shared:data.shared});
      data.album.length=Math.min(5,data.album.length);
    }
    data.photo=photo.toDataURL('image/jpeg',.76);
    data.caption=(partner?'Com '+dates.active:selfie?'Selfie':'Foto')+' • '+district();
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
    if(dates.active||delivery||actions.busy)return 'Termine a atividade atual.';
    if(player.mounted||(player.driving&&!(i===3&&player.workTaxi))||player.swimming)return 'Volte a pé para começar um turno.';
    if(work.active>=0)return 'Encerre o turno atual.';
    if(venues.current)venues.exit();
    if(i<2)return guide(careers[i][0],jobs.routes[i].start);
    pin=null;
    if(!work.start(i))return 'Veículo em manutenção. Tente novamente em instantes.';
    return careers[i][1]+' • Siga a seta!';
  }
  function eat(){
    if(delivery||actions.busy||work.active>=0||dates.active||venues.current||player.mounted||player.driving||player.swimming)
      return 'Peça a pé na rua, fora de uma atividade.';
    delivery=6;
    return 'Pizza a caminho • pagamento na entrega';
  }
  function deliver(dt){
    if(!delivery)return;
    delivery=Math.max(.01,delivery-dt);
    if(delivery>.01||!player.grounded||player.st!=='free'||player.driving||player.swimming||venues.current||actions.busy)return;
    delivery=0;
    if(!wallet.spend(5,'iFome'))return message('Entrega cancelada • saldo insuficiente');
    const {pos,yaw}=player;
    const plate={x:pos.x+.72*Math.sin(yaw),y:pos.y+1.04,z:pos.z+.72*Math.cos(yaw),yaw};
    pizza.position.copy(plate);pizza.visible=true;
    controls.clear();
    actions.start(false,{plate,meal:pizza,floor:0,delivery:true});
  }
  function begin(sleep,price){
    if(actions.busy)return;
    if(!player.grounded || player.st!=='free'|| Math.abs(player.pos.y-venues.floor)>.18)
      return message('Fique de pé no chão para interagir.');
    if(!sleep && !wallet.spend(price,'Alimentação'))return message('Saldo insuficiente.');
    controls.clear();
    actions.start(sleep);
    hud.interact(null);
  }
  function visit(v){
    const kind=v.kind;
    const job={police:8,studio:11,campus:5,tower:9,workshop:2}[kind];
    if(job!=null)return accept(job);
    if(kind==='subway')return 'Escolha uma das três portas amarelas na plataforma.';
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
    return '';
  }
  function interaction(){
    if(work.active>=0)return;
    const v=venues.current;
    if(v) {

      if(v.kind==='subway'){
        const line=lines.find((_,i)=>player.pos.x>.28&&Math.abs(player.pos.z+10+i*6)<2.1);
        if(line)return ['metrô', 'Viajar até '+line.name+' • 2 fichas',()=>{
          if(!player.grounded||player.st!=='free')return message('Pare na plataforma para embarcar');
          if(!wallet.spend(2,'Metrô'))return message('Saldo insuficiente');
          trip={line,t:0,z:-10-lines.indexOf(line)*6};player.vel.setScalar(0);controls.clear();player.yaw=Math.PI/2;
          message('Próxima parada • '+line.name);
        }];
      }
      if(v.kind==='home' && player.pos.x>venues.bedX && Math.hypot(player.pos.x-venues.bedX-1.36,player.pos.z-.48)<1.63)
        return ['Cama',services.home,()=>begin(true)];
      if(venues.plate){
        const {x,z}=venues.plate;
        const mall=v.kind==='mall';
        if(Math.hypot(x-player.pos.x,z-player.pos.z)<2.15 && (mall?player.pos.x>x:player.pos.z>z))
          return [mall?'Praça de alimentação':v.name,mall?'Lanche • 3':services[v.kind],()=>begin(false,({market:3,gym:4,pizza:5,cafe:4,mall:3})[v.kind])];
      }
      if(v.kind==='mall'&&Math.abs(player.pos.x)>3 && Math.abs(player.pos.z)<3){
        if(player.pos.x<0)return;
        const tech=[1,2,3,4].find(i=>!data.items.includes(i));
        if(tech!=null)return ['Loja de tecnologia',furniture[tech].join(' • '),()=>message(profile.buy(tech))];
      }
      if(v.kind==='mall'&&player.pos.z< -1.3 && Math.abs(player.pos.x)<2.5){
        const next=furniture.findIndex((_,i)=>!data.items.includes(i));
        if(next>=0)return ['Loja do lar',furniture[next].join(' • '),()=>message(profile.buy(next))];
      }
      if(player.pos.z>3.8)return ['Rua','Sair',()=>venues.exit()];
      if(v.kind==='home'||(venues.plate&&v.kind!=='mall'))return;
      if(player.pos.z<(v.kind==='subway'?-25.3:-1.3) && Math.abs(player.pos.x)<2.5)return [v.name,services[v.kind],()=>message(visit(v))];
      return;
    }
    const entry=venues.nearby();
    if(entry)return [entry.name,'Entrar',()=>{
      if(entry.kind==='home'&&entry.tier!==data.home)return message('Seu endereço • '+homes[data.home][0]);
      if(!data.visits.includes(entry.name)){data.visits.push(entry.name);profile.save();}
      venues.enter(entry);pin=null;
    }];
    const npc=city.neighbor?.();
    if(npc&&!wallet.closest()&&!jobs.nearby()&&!ctx.climbs.some(c=>Math.hypot(c.foot[0]-player.pos.x,c.foot[2]-player.pos.z)<1.8))return [npc.name,'Conversar',()=>{
      const count=data.friends[npc.name]||0;
      data.friends[npc.name]=count+1;profile.save();
      hud.dialog([{speaker:npc.name,role:npc.role,text:count?'Chico, você voltou! Já tentou pescar na ponte de São Caetano?':npc.line}]);
    }];
  }
  return {
    get transit(){return !!trip;},
    get trainSpeed(){return trip?18*T.MathUtils.smoothstep(trip.t,1.13,2.65):0;},
    dates,get delivery(){return Math.ceil(delivery);},
    cancelOrder(){delivery=0;return 'Pedido cancelado';},
    swapPhoto(i){
      const {photo,caption,shared}=data;
      Object.assign(data,data.album[i]);
      data.album[i]={photo,caption,shared};profile.save();return data.caption;
    },
    actions,venues,profile,wallet,player,plan,controls,work,guide,accept,eat,publish,capture,district,
    get target(){return dates.target||work.target||pin?.at;},
    meet(name){
      if(player.mounted||dates.active||delivery||actions.busy||work.active>=0)return 'Termine a atividade atual.';
      if(venues.current||player.mounted||player.driving||player.swimming)return 'Vá para a rua a pé.';
      pin=null;
      return dates.invite(name);
    },
    ride(v){
      if(trip||actions.busy||!player.grounded||player.st!=='free'||player.mounted||player.driving||player.swimming)return 'Volte a pé para embarcar.';
      if(work.active>=0||dates.active||delivery)return 'Termine a atividade atual.';
      if(!wallet.spend(3,'Ônibus • '+v.name))return 'Saldo insuficiente.';
      venues.exit();
      const hp=player.hp;ctx.placePlayer(v.at);player.hp=hp;pin=null;
      clock.seconds+=8;
      return 'Desembarque • '+v.name;
    },
    reset(){trip=null;actions.reset();venues.exit();work.reset();dates.cancel();delivery=0;pin=null;},
    interact(){
      if(trip||actions.busy)return true;
      if(dates.active)return dates.interact();
      if(work.interact())return true;
      const action=interaction();
      if(action){action[2]();return true;}
      return Boolean(venues.current||work.driving);
    },
    step(dt){
      if(trip){
        trip.t+=dt;
        player.vel.x=trip.t<.74?3.6:0;
        venues.metro.update(trip.t);
        if(trip.t>=2.65){
          const {line}=trip;
          trip=null;clock.seconds+=11;venues.exit(line.at);message('Estação '+line.name);
        }
        return;
      }
      deliver(dt);dates.step(dt);
      actions.step(dt);
      work.step(dt);
      elapsed+=dt;timer+=dt;
      if(timer>74){
        timer=0;
        const i=2+Math.floor(elapsed/74)%10;
        profile.message(careers[i][1]+' • Tem turno de '+careers[i][0]+' no app Empregos!');
        message('ZapZap • '+careers[i][1]);
      }
      city.routine?.(clock.seconds,data.fans,work.active>=0?work.active:data.outfit??-1,ctx.enemies.liveCount>0);
      if(pin&&player.pos.distanceToSquared(pinPoint.fromArray(pin.at))<2)pin=null;
    },
    draw(now,dt,visible){
      venues.update(dt,visible);
      if(trip){
        // Move the visual rig through the sliding doors. Keep the camera on the platform.
        const g=player.m.g,u=T.MathUtils.smoothstep(trip.t,0,.76);
        g.position.x=T.MathUtils.lerp(player.pos.x,3.72,u);
        g.position.z=T.MathUtils.lerp(player.pos.z,trip.z,u)+venues.metro.group.position.z;
        g.position.y+=.34*T.MathUtils.smoothstep(u,.31,.74);
        g.rotation.y=Math.PI/2+Math.PI*T.MathUtils.smoothstep(trip.t,.74,1.12);
      }
      actions.draw();

      work.draw(now,visible,dt);
      if(dates.active)return dates.draw(now,visible,dt);
      if(!visible||work.active>=0)return;
      const v=venues.current;
      if(!v&&pin)mission.guideTo(pin.at,now);
      hud.objective({chapter:district(),title:delivery?'iFome • '+Math.ceil(delivery)+' s':v?.name||pin?.name||'Cidade Viva',count:null,progress:null,seconds:null,
        hint:trip?'Em trânsito • '+trip.line.name:v?.kind==='subway'?'Escolha uma das três portas à direita':actions.busy?(actions.sleeping?'Descansando…':'Hora do lanche…'):v?(v.kind==='home'?'Durma na cama à esquerda • saída no tapete verde':v.kind==='mall'?'Lanches à esquerda • tecnologia à direita • móveis ao fundo':'Balcão ao fundo • saída no tapete verde'):pin?'Siga a seta • Esc para abrir o GPS':'Esc • Celular, empregos e moradia. Explore os anéis dourados.'});
      if(trip||actions.busy){hud.interact(null);return;}
      const a=interaction();
      if(a)hud.interact(a[0],controls.code('interact'),a[1]);
    },
  };
}
