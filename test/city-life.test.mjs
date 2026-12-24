import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import {createServer} from 'vite';
import {createProfile,careers,homes,furniture,levelFor} from '../src/game/nerd-profile.js';

let vite,layout,destinations,workRoutes,districts,districtAt,deliveryRoutes;
before(async()=>{
  vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null}});
  const load=name=>vite.ssrLoadModule('/src/game/'+name);
  layout=(await load('planned-city.ts')).createPlannedCity();
  ({destinations}=await load('venues.js'));
  ({workRoutes}=await load('city-work.js'));
  ({districts,districtAt}=await load('neighborhoods.ts'));
  ({deliveryRoutes}=await load('deliveries.js'));
});
after(()=>vite?.close());

test('dez bairros com entradas únicas e seis endereços residenciais',()=>{
  const plan=layout.cityPlan, sites=destinations(plan);
  assert.equal(new Set(sites.map(v=>v.district)).size,10);
  assert.equal(districts.length,10);
  assert.equal(sites.length,22);
  assert.deepEqual(sites.filter(v=>v.kind==='home').map(v=>v.name),homes.map(h=>h[0]));
  for(const v of sites){
    const [x,,z]=v.at;
    assert.equal(districtAt(plan,x,z),v.district,v.name);
    for(const u of sites)if(u!==v)assert.ok(Math.hypot(x-u.at[0],z-u.at[2])>3,v.name);
    for(const r of deliveryRoutes(plan))assert.ok(Math.hypot(x-r.start[0],z-r.start[2])>3.5,v.name);
  }
});

test('as doze profissões têm destinos dentro do mapa e acesso pelas escadas nas lajes',()=>{
  const p=layout.cityPlan,b=p.bounds, routes=workRoutes(layout.climbs);
  assert.equal(careers.length,12);
  assert.equal(deliveryRoutes(p).length+routes.filter(r=>r.length).length,12);
  for(const route of routes)for(const [name,at] of route){
    const [x,y,z]=at;
    assert.ok(x>b.minX&&x<b.maxX&&z>b.minZ&&z<b.maxZ,name);
    if(y>1)assert.ok(layout.climbs.some(c=>c.exit===at));
  }
});

test('persistência de compras, carreira, desafio e proteção contra cobrança duplicada',()=>{
  const values=new Map();
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  let cash=0;
  const wallet={pay(n){cash+=n;},spend(n){if(cash<n)return false;cash-=n;return true;}};
  const a=createProfile(wallet,storage);
  a.upgrade();
  assert.equal(a.data.home,0);
  assert.equal(a.settle(3,50,true),50);
  assert.equal(a.settle(3,50,true),60);
  a.buy(0);a.buy(0);a.upgrade();
  const b=createProfile(wallet,storage);
  assert.equal(b.data.home,1);
  assert.deepEqual(b.data.items,[0]);
  assert.equal(cash,110-furniture[0][1]-homes[1][1]);
  assert.equal(levelFor(b.data.jobs[3]),2);
  assert.equal(levelFor(200),5);
  b.settle(3,0,false);
  assert.equal(b.data.jobs[3],2);
});

test('Casa de Matos mantém as visitas e os itens de perfis antigos',()=>{
  const save={home:0,items:[1],jobs:{},visits:['Sofá da Lia','Oficina de Lia'],messages:['Lia Válvula • Bom turno!']};
  const {data}=createProfile({}, {getItem:()=>JSON.stringify(save)});
  assert.equal(homes[0][0],'Casa de Matos');
  assert.deepEqual(data.visits,['Casa de Matos','Oficina de Matos']);
  assert.deepEqual(data.items,[1]);
  assert.equal(data.messages[0],'Matos • Bom turno!');
});

test('cidade • interiores, refeições, encontros e turnos',async t=>{
  const T=await import('three');
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {readFile}=await import('node:fs/promises');
  const {createCityLife}=await vite.ssrLoadModule('/src/game/city-life.js');
  const {createCastRig,animRig}=await vite.ssrLoadModule('/src/game/rig.js');
  const {createUniformSource}=await vite.ssrLoadModule('/src/game/hooded-rig.js');
  const {sheetGeometry}=await import('../src/game/sheet-models.js');
  const loader=new GLTFLoader();
  loader.register(()=>({name:'headless',loadTexture:async()=>new T.Texture()}));
  async function sceneOf(name){
    const bytes=await readFile(new URL('../src/assets/'+name+'.glb',import.meta.url));
    return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
  }
  const cast=new Map((await sceneOf('civis')).children.map(o=>[o.name,o]));
  cast.set('chico',(await sceneOf('chiconerd-ficha')).getObjectByName('chico'));
  cast.set('matos',createUniformSource(cast,'matos'));
  for(const kind of ['adulta','adulto','matos'])
    cast.get(kind).getObjectByProperty('isSkinnedMesh',true).geometry=sheetGeometry(kind==='matos'?kind:'citizen');
  const prior=globalThis.document;
  t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document;});
  globalThis.document={createElement:()=>({toDataURL:()=>"photo",getContext:()=>({drawImage(){},fillRect(){},strokeRect(){},fillText(){},measureText(){return {width:50};}})})};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,16/9,.1,100);
  const player={pos:new T.Vector3(),previous:new T.Vector3(),vel:new T.Vector3(),m:createCastRig(cast,'chico',1.7,scene),
    hp:13,mhp:100,grounded:true,st:'free',yaw:0};
  let cash=0;
  const clock={seconds:155},wallet={pay(n){cash+=n;},spend(price){if(cash<price)return false;cash-=price;return true;}};
  const active=new Set();
  const life=createCityLife({scene,camera,cast,plan:layout.cityPlan,climbs:layout.climbs,player,clock,wallet,
    renderer:{canvas:{},render(){}},mission:{guideTo(){}},
    physics:{chassis:()=>()=>undefined,freeToStand:()=>true,cameraFraction:()=>1,solidBox(size){return {set(p,yaw,on=true){if(on)active.add(size);else active.delete(size);}};},step(){}},
    city:{},enemies:{liveCount:0,workCount:0,setWorkRoster(list){this.workCount=list.length;}},profile:createProfile(wallet,{getItem(){}}),jobs:{active:-1,reset(){}},
    hud:{message(){},interact(){},dialog(){},objective(){}},controls:{code:()=>"KeyF",clear(){}},placePlayer(at){player.pos.fromArray(at);}});
  const {venues,actions}=life;
  function advance(seconds){
    for(let i=0;i<seconds*30;i++){
      life.step(1/30);
      const m=player.m;
      m.g.position.copy(player.pos);m.g.rotation.y=player.yaw;
      animRig(m,{mode:'free',spd:0,air:false,vy:0,tw:1},1/30);
      camera.position.copy(player.pos).add(new T.Vector3(0,2,3));
      actions.draw();
      assert.ok(Number.isFinite(m.hdR.getWorldPosition(new T.Vector3()).length()+camera.position.length()));
    }
  }
  for(const v of venues.locations){
    venues.enter(v);
    assert.ok(active.size>=9,v.name);
    if(v.kind==='home'){
      player.pos.set(0,62,-2.4);life.interact();
      assert.equal(actions.busy,false);
      player.pos.set(venues.bedX+1.42,62,.48);
      player.hp=13;
      const before=clock.seconds;
      life.interact();advance(2.5);
      assert.ok(venues.quilt.visible);
      assert.equal(clock.seconds,before);
      advance(3);
      assert.ok(!actions.busy&&!venues.quilt.visible);
      assert.equal(player.hp,100);
      assert.ok(clock.seconds>before);
    }else if(venues.plate){
      const {x,z,yaw}=venues.plate;
      player.pos.set(x-Math.sin(yaw),62,z-Math.cos(yaw));
      player.hp=13;cash=0;
      life.interact();assert.ok(!actions.busy);
      cash=25;life.interact();life.interact();
      assert.equal(cash,25-({market:3,gym:4,mall:3,cafe:4,pizza:5})[v.kind]);
      advance(1.7);
      assert.equal(player.hp,13);
      assert.ok(venues.meal.position.distanceTo(venues.plate)>.05);
      advance(2.5);
      assert.equal(player.fieldBoost,25);
      assert.equal(player.hp,100);
      assert.ok(!actions.busy&&venues.meal.visible);
    }
    venues.exit();
    assert.equal(active.size,1); // Parked motorcycle
  }

  await t.test('metrô cobra uma vez, fecha as portas e entrega nos três destinos',async()=>{
    const {lines}=await vite.ssrLoadModule('/src/game/metro.js');
    for(const [i,line] of lines.entries()){
      venues.enter(venues.locations.find(v=>v.kind==='subway'));
      player.pos.set(1,62,-10-i*6);
      cash=1;life.interact();assert.equal(life.transit,false);
      cash=7;life.interact();life.interact();
      assert.equal(cash,5);assert.equal(life.transit,true);
      advance(.7);life.draw(0,1/30,true);
      assert.ok(player.m.g.position.x>2.6);
      assert.equal(venues.metro.group.position.z,0);
      advance(1);assert.ok(venues.metro.group.position.z>0);
      advance(1);assert.ok(!life.transit&&!venues.current);
      assert.deepEqual(player.pos.toArray(),line.at);
    }
  });

  await t.test('iFome cobra apenas na entrega e espera a animação',()=>{
    cash=10;player.hp=6;
    life.eat();life.cancelOrder();advance(7);assert.equal(cash,10);
    life.eat();life.eat();advance(6.5);assert.equal(cash,5);
    assert.equal(player.hp,6);
    advance(4);assert.equal(player.hp,100);assert.ok(!actions.busy);
  });
  await t.test('NerdMatch exige passeio e ritmo, sem contar cliques repetidos',()=>{
    for(const [i,name] of ['Dani, 24','Alex, 27','Bia, 25'].entries()){
      life.meet(name);
      player.pos.set(30,.12,14);
      life.draw(0,1/30,true);life.interact();life.interact();
      assert.equal(life.profile.data.friends[name],undefined);
      life.accept(3);assert.equal(life.work.active,-1);
      const dance=i===1;
      player.pos.set(dance?31:37,.12,dance?21:10);
      advance(3);life.interact();
      const period=1/(dance?.98:.69);
      advance(period*.5);
      assert.ok(player.datePartner);
      for(let j=0;j<10;j++)life.interact();
      assert.equal(life.dates.active,name);
      if(dance){advance(period);life.interact();}
      advance(period);life.draw(0,1/30,true);life.interact();
      assert.equal(life.profile.data.friends[name],1);
      assert.ok(!life.dates.active);
      advance(3);assert.equal(player.datePartner,null);
      life.publish();
    }
    assert.equal(life.profile.data.album.length,2);
    life.swapPhoto(0);life.publish();
    assert.equal(life.profile.data.posts.length,3);
  });
  await t.test('turnos de rua respeitam etapas, tempo de ação e precisão',()=>{
    for(const id of [2,4,5,6,7,9,10,11]){
      life.accept(id);
      for(const [i] of life.work.routes[id].entries()){
        player.pos.fromArray(life.target);
        life.draw(0,1/30,true);
        assert.equal(life.work.status.step,i+1);
        if(id===6||id===10){
          life.interact();
          assert.equal(life.work.status.step,i+1);
          advance(.72);
        }
        life.interact();
        if([4,5,7,11].includes(id)){
          assert.equal(life.work.status.step,i+1);
          life.draw(0,1/30,true);
          advance(2.1);
        }
      }
      assert.equal(life.work.active,-1);
      assert.equal(life.profile.data.jobs[id],1);
    }
    life.accept(8);player.pos.fromArray(life.target);life.interact();
    advance(1);assert.equal(life.work.active,8);
    life.work.cancel();assert.equal(life.profile.data.jobs[8],undefined);
  });
  await t.test('táxi usa o carro da rua e continua no mapa depois da corrida',async()=>{
    const {createStreetDrive}=await vite.ssrLoadModule('/src/game/street-drive.js');
    const city={vehicles:[],walkers:[]};
    let gas=0,blocked=false;
    const drive=createStreetDrive({scene,cast,city,player,life,playerController:{clear(){}},enemies:[],
      physics:{solidBox:()=>({set(){}}),freeToStand:()=>true,unobstructed:()=>true,chassis:()=>(at,yaw,ignore)=>blocked&&ignore!==42?42:undefined},
      controls:{movement:()=>[0,gas],held:()=>false},hud:{message(){}},audio:{play(){}}});
    const cab=city.vehicles[0].group;
    const step=n=>{for(let j=0;j<n;j++){life.step(1/60);drive.step(1/60);}};
    player.pos.copy(cab.position);player.pos.x+=1.7;
    life.accept(3);assert.equal(life.work.active,3);
    assert.ok(drive.interact());step(65);
    assert.ok(player.driving);
    gas=1;step(30);
    assert.ok(player.vel.z>4);
    for(const stage of [1,2]){
      cab.position.fromArray(life.target);player.pos.copy(cab.position);
      if(stage===1){
        drive.interact();assert.ok(!life.work.boarding);
        gas=0;step(70);
      }
      drive.interact();assert.ok(life.work.boarding);
      step(200);
    }
    assert.equal(life.profile.data.jobs[3],1);
    assert.ok(player.driving&&cab.visible);
    life.accept(3);assert.equal(life.work.status.step,2);
    assert.match(life.work.status.label,/Academia/);
    life.work.cancel();drive.interact();step(60);
    const parked=cab.position.clone();
    player.pos.set(132,0,0);step(120);
    assert.ok(!player.driving&&cab.visible&&cab.position.equals(parked));
    player.pos.copy(parked);player.pos.x+=1.7;player.grounded=true;
    drive.interact();step(65);assert.ok(player.driving);
    // A car turning into the stopped cab must not trap it in both directions.
    const other=new T.Group();
    other.position.copy(parked).add(new T.Vector3(0,0,3.6));
    city.vehicles.push({group:other,enabled:true,hitbox:{handle:42}});
    blocked=true;gas=1;step(1);
    assert.ok(cab.position.equals(parked));
    gas=-1;step(5);
    assert.ok(cab.position.z<parked.z);
  });
});

test('rotinas mantêm destinos independentes e retomam o passeio após a chuva',async()=>{
  const {routineAt,citizenRoutes}=await vite.ssrLoadModule('/src/game/citizen-routes.js');
  const {makeCityMobility}=await vite.ssrLoadModule('/src/game/city-traffic.ts');
  const plan=layout.cityPlan,mobility=makeCityMobility(plan);
  const route=citizenRoutes(mobility,plan,destinations(plan));
  assert.deepEqual([0,90,115,162,200].map(t=>routineAt(t,false)),['work','lunch','square','home','home']);
  assert.equal(routineAt(127,true),'cover');
  const [a,b]=mobility.sidewalks.slice(0,2).map(points=>({points}));
  const p=a.points[0].clone();
  const first=route(a,0,p,'work'),snapshot=first.clone();
  route(b,1,b.points[0],'home');
  assert.ok(first.equals(snapshot));
  for(const activity of ['work','lunch','cover','square','home']){
    for(let i=0;i<200;i++){
      p.copy(route(a,0,p,activity));
      if(a.route.length===1)break;
    }
    assert.equal(a.route.length,1);
    assert.equal(a.activity,activity);
    if(activity!=='cover')assert.ok(p.distanceTo(a.address[activity])<1);
  }
});

test('circuito com vãos livres, toldos e rampas e três paradas distintas',async()=>{
  const {prepareFreerun}=await vite.ssrLoadModule('/src/game/freerun.js');
  const {lines}=await vite.ssrLoadModule('/src/game/metro.js');
  const map=(await vite.ssrLoadModule('/src/game/planned-city.ts')).createPlannedCity();
  const {bars,springs,facades,roofs}=prepareFreerun(map);
  assert.ok(bars.length>1&&facades.length>1&&roofs.length>1);
  assert.equal(bars.length,springs.length);
  for(const {x,z} of facades){
    const frame=map.platforms.filter(p=>p.parkour&&p.x===x&&p.z===z);
    assert.equal(frame.length,2);
    assert.ok(frame[1].base-frame[0].h>=2);
  }
  assert.ok(roofs.every(r=>map.ramps.includes(r)&&r.low<r.high));
  assert.equal(new Set(lines.map(l=>l.at.join(','))).size,3);
});

test('poses de transporte são distintas e não acumulam rotações entre quadros',async()=>{
  const {rideMotion,advanceRide,ridePose}=await vite.ssrLoadModule('/src/game/ride-performance.js');
  const samples=new Set();
  for(const kind of ['Bicicleta','Skate','Patins','Carrinho','Moto','Barco']){
    const poses=[];
    for(const fps of [30,60,120]){
      const motion=rideMotion(kind);
      for(let i=0;i<fps;i++)advanceRide(motion,6,.35,false,1/fps);
      const pose={};ridePose(pose,motion);
      const copy={...pose};
      ridePose(pose,motion);
      assert.deepEqual(pose,copy);
      assert.ok(Object.values(pose).every(Number.isFinite));
      poses.push(pose);
      const phase=motion.phase;
      advanceRide(motion,0,0,true,1/fps);
      assert.equal(motion.phase,phase);
    }
    for(const k in poses[0])for(const p of poses.slice(1))assert.ok(Math.abs(p[k]-poses[0][k])<.014,kind+' '+k);
    samples.add(JSON.stringify(poses[0]));
  }
  assert.equal(samples.size,6);
});

test('veículos leves testam a frente em movimento, ré e curvas sem atravessar obstáculos',async()=>{
  const {rideBody}=await vite.ssrLoadModule('/src/game/ride-collision.js');
  const {Vector3}=await import('three');
  const p={pos:new Vector3(),vel:new Vector3(),yaw:0};
  const physics={
    solidBox:()=>({handle:7}),
    chassis(w,h,d,own){
      assert.equal(own,7);
      return (at,yaw)=>at.z+d/2>1.75||at.z-d/2<-.7||at.x>.38 ? 0 : undefined;
    },
    move(p,dt){p.pos.addScaledVector(p.vel,dt);}
  };
  const cart=rideBody(physics,[.72,1.18,1.16],.99);
  assert.equal(cart.move(p,3,0,1/60),3);
  assert.equal(cart.move(p,10,0,1/60),0);
  const stopped=p.pos.z;
  assert.ok(stopped>=.05&&stopped+.99+.58<=1.75);
  assert.equal(cart.move(p,-3,0,1/60),-3);
  assert.ok(p.pos.z<stopped);
  cart.move(p,1,.6,1/60);
  assert.ok(p.yaw>0&&Math.sin(p.yaw)*.99+p.pos.x<=.38);
  p.yaw=0;p.pos.setScalar(0);
  const bike=rideBody(physics,[.7,1.2,1.2]);
  assert.equal(bike.move(p,-4,0,1/30),0);
  assert.ok(p.pos.z-.6>=-.7);
});

test('manobra parado, curva rápida, desaceleração, freio e ré nos cinco transportes',async()=>{
  const {handleRide}=await import('../src/game/ride-handling.js');
  for(const [kind,max] of Object.entries({Bicicleta:15,Skate:13,Patins:12,Carrinho:10,Moto:23})){
    const run=(speed,turn,gas,steer,brake=false)=>handleRide(kind,max,speed,turn,gas,steer,brake,1/60);
    const pivot=run(0,0,0,1);
    assert.ok(pivot.rotation<0&&pivot.speed===0,kind);
    assert.ok(run(max,1,1,1).rotation>run(4,1,1,1).rotation,kind);
    let speed=0;
    for(let i=0;i<150;i++)speed=run(speed,0,1,0).speed;
    assert.equal(speed,max);
    assert.ok(run(speed,0,0,0).speed>run(speed,0,1,0,true).speed);
    for(let i=0;i<90;i++)speed=run(speed,0,1,0,true).speed;
    assert.equal(speed,0);
    for(let i=0;i<60;i++)speed=run(speed,0,-1,0).speed;
    assert.equal(speed,-4);
    assert.ok(run(speed,1,-1,1).rotation>0);
  }
});

test('contato com piso plano preserva o embalo somente com caminho livre',async()=>{
  const {rideBody}=await vite.ssrLoadModule('/src/game/ride-collision.js');
  const {Vector3}=await import('three');
  const p={pos:new Vector3(),vel:new Vector3(),yaw:0,grounded:true};
  let clear=true;
  const ride=rideBody({
    solidBox:()=>({handle:1}),chassis:()=>()=>undefined,
    move(){ /* Simula um passo consumido pelo contato vertical. */ },
    ridePathClear:()=>clear
  },[.67,1.22,1.92]);
  assert.equal(ride.move(p,6,0,1/60),6);
  assert.equal(p.pos.z,.1);
  clear=false;
  assert.equal(ride.move(p,6,0,1/60),0);
  assert.equal(p.pos.z,.1);
});
