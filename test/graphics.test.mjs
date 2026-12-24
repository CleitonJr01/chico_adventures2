import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Box3,Group,Scene,PerspectiveCamera,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createServer} from 'vite';
import {sheetGeometry,outfits} from '../src/game/sheet-models.js';
import {finishCharacter} from '../src/game/model-finish.js';

let vite,createCastRig,animRig;
before(async()=>{
  vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null,ws:false}});
  ({createCastRig,animRig}=await vite.ssrLoadModule('/src/game/rig.js'));
});
after(()=>vite.close());
async function asset(name){
  const data=await readFile(new URL('../src/assets/'+name+'.glb',import.meta.url));
  return (await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')).scene;
}

for(const [kind,file,bind] of [
  ['chico','chiconerd-original','bindChicoNerd'],
  ['levi','levi-feras-low-poly','bindLevi'],
  ['matos','civis'],['besouro','civis'],['adulta','civis'],
]){
  test(kind+' • detalhes seguem o esqueleto em repouso, corrida e salto',async()=>{
    const scene=await asset(file);
    const name=kind==='chico'?'chiconerd':kind;
    const root=bind?(await vite.ssrLoadModule('/src/game/'+name+'-rig.js'))[bind](scene.getObjectByProperty('isMesh',true)):scene.getObjectByName(['matos','besouro'].includes(kind)?'adulto':kind);
    const mesh=root.getObjectByProperty('isSkinnedMesh',true);
    const g=mesh.geometry;
    const count=g.attributes.position.count;
    finishCharacter(mesh,kind);
    const {position,skinIndex,skinWeight,normal}=g.attributes;
    assert.ok(position.count>count);
    assert.equal(skinIndex.count,position.count);
    for(let i=count;i<position.count;i++){
      assert.ok(skinIndex.getX(i)<mesh.skeleton.bones.length);
      assert.ok(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i)-1)<1e-5);
      assert.ok(Number.isFinite(normal.getX(i)));
    }
    const rig=createCastRig(new Map([[kind,root]]),kind,1.7);
    const bounds=[];
    for(const [spd,air] of [[0,false],[12,false],[8,true]]){
      for(let t=0;t<16;t++)animRig(rig,{mode:'free',spd,air,vy:air?4:0,tw:1},1/60);
      rig.g.updateMatrixWorld(true);
      const b=new Box3().setFromObject(rig.g,true);
      bounds.push(b);
      assert.ok(b.max.y>1 && b.max.y<2.6);
      assert.ok(b.max.x-b.min.x<3);
    }
    assert.ok(Math.abs(bounds[0].min.y)<.07);
  });
}

test('radar acompanha a câmera e limita destinos distantes sem mudar a direção', async()=>{
  const {localBearing,edgePoint}=await import('../src/ui/minimap.js');
  for(const yaw of [0,Math.PI/2,Math.PI,1.8]){
    const [x,z]=localBearing(-Math.sin(yaw),-Math.cos(yaw),yaw);
    assert.ok(Math.abs(x)<1e-9 && Math.abs(z+1)<1e-9);
  }
  assert.deepEqual(edgePoint(420,-210),[84,-42]);
  assert.deepEqual(edgePoint(0,0),[0,0]);
});

test('mochila única do Chico da ficha acompanha o tronco nos 12 empregos',async()=>{
  const {createWorkPack}=await vite.ssrLoadModule('/src/game/work-pack.js');
  const {careers}=await vite.ssrLoadModule('/src/game/nerd-profile.js');
  // Decode the real skin and UV data without requiring a browser image decoder.
  const loader=new GLTFLoader();
  loader.register(()=>({name:'headless',loadTexture:async()=>new (await import('three')).Texture()}));
  const bytes=await readFile(new URL('../src/assets/chiconerd-ficha.glb',import.meta.url));
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const rig=createCastRig(new Map([['chico',scene.getObjectByName('chico')]]),'chico');
  const pack=createWorkPack(rig.torso);
  const children=rig.torso.children.length;
  const atlas=pack.group.children.at(-1).material.map;
  assert.equal(atlas.image.width,careers.length*11);
  for(const id of careers.keys()){
    pack.equip(id);
    assert.ok(pack.group.visible);
    assert.equal(rig.torso.children.length,children);
    assert.equal(atlas.offset.x,id/careers.length);
    rig.riding=id===2;
    for(let f=0;f<30;f++){
      animRig(rig,{mode:'free',spd:9,vy:12-f,air:f<22,tw:1},1/60);
      rig.g.updateMatrixWorld(true);
      assert.equal(pack.group.parent,rig.torso);
      assert.ok(pack.group.matrixWorld.elements.every(Number.isFinite));
    }
  }
  rig.riding=false;
  const {Vector3}=await import('three');
  const gripEdge=new Vector3(0,1.65,.43);
  for(let i=0;i<90;i++)animRig(rig,{mode:'hang',gripEdge,spd:0,air:true,vy:0},1/60);
  for(let i=0;i<45;i++)animRig(rig,{mode:'free',spd:0,air:false,vy:0},1/60);
  for(const joint of [rig.sL,rig.sR,rig.eL,rig.eR]){
    assert.ok(Math.abs(joint.rotation.y)<.001);
    assert.ok(Math.abs(joint.scale.y-1)<.001);
  }
  pack.equip(-1);
  assert.equal(pack.group.visible,false);
});

test('fuga usa seis prédios reais, com escada, cabo e saltos alcançáveis',async()=>{
  const {escapeCourse,horde,reinforcement}=await vite.ssrLoadModule('/src/game/escape-course.js');
  const {createPlannedCity}=await vite.ssrLoadModule('/src/game/planned-city.ts');
  const layout=createPlannedCity();
  const {ladder,cable,stops}=escapeCourse(layout);
  assert.equal(stops.length,6);
  assert.deepEqual(new Set(horde.map(e=>e.kind)),new Set(['guard','pursuer','gunner']));
  assert.ok(horde.every(e=>Math.hypot(e.x+29,e.z-41.35)>10));
  for(const [i,b] of stops.entries()){
    assert.ok(layout.cityPlan.buildings.some(r=>r.x===b.x && r.z===b.z && r.h===b.h));
    if(!i)continue;
    const prev=stops[i-1];
    const spawn=reinforcement(stops,i,0,b);
    assert.ok(Math.abs(spawn.x-prev.x)<prev.w/2 && Math.abs(spawn.z-prev.z)<prev.d/2);
    if(i===2)continue;
    const gap=Math.hypot(Math.max(0,Math.abs(b.x-prev.x)-(b.w+prev.w)/2),
      Math.max(0,Math.abs(b.z-prev.z)-(b.d+prev.d)/2));
    assert.ok(gap<9 && b.h-prev.h<1);
  }
  for(const [at,i] of [[ladder.exit,0],[cable.end,1],[cable.start,2]]){
    const {x,h,z,w,d}=stops[i];
    assert.ok(Math.abs(x-at[0])<=w/2+.2 && Math.abs(z-at[2])<=d/2+.2 && Math.abs(h-at[1])<1.5);
  }

});

test('Matos e os inimigos de Chico compartilham os ossos civis sem repintar os moradores',async()=>{
  const {createUniformSource,uniformKinds}=await import('../src/game/hooded-rig.js');
  const source=await asset('civis');
  const actors=new Map(source.children.map(root=>[root.name,root]));
  const widths={};
  for(const kind of uniformKinds){
    const civilian=actors.get('adulto').getObjectByProperty('isSkinnedMesh',true);
    const colors=civilian.geometry.attributes.color.array.slice();
    const positions=civilian.geometry.attributes.position.array.slice();
    const inverse=civilian.skeleton.boneInverses.map(m=>m.clone());
    const root=createUniformSource(actors,kind);
    const mesh=root.getObjectByProperty('isSkinnedMesh',true);
    finishCharacter(mesh,kind);
    assert.deepEqual(civilian.geometry.attributes.color.array,colors);
    assert.deepEqual(civilian.geometry.attributes.position.array,positions);
    assert.deepEqual(civilian.skeleton.boneInverses,inverse);
    assert.notEqual(mesh.geometry,civilian.geometry);
    assert.deepEqual(mesh.skeleton.bones.map(b=>b.name),civilian.skeleton.bones.map(b=>b.name));
    {
      const {position,skinIndex}=mesh.geometry.attributes;
      assert.equal(position.count,sheetGeometry(kind).attributes.position.count);
      assert.equal(new Set(skinIndex.array).size,13);
    }
    const rig=createCastRig(new Map([[kind,root]]),kind,1.7);
    for(const spd of [0,8]){
      for(let i=0;i<24;i++)animRig(rig,{mode:'free',spd,air:false,vy:0,tw:1},1/60);
      rig.g.updateMatrixWorld(true);
      const box=new Box3().setFromObject(rig.g,true);
      assert.ok(box.max.y>1.4 && box.max.y<2.1,kind);
      if(!spd)widths[kind]=box.max.x-box.min.x;
    }
  }
  assert.ok(widths.guard>widths.gunner*1.25);
  assert.ok(widths.pursuer<widths.gunner*.9);
});

test('direção responde à ré, freio e velocidade real do impacto',async()=>{
  const {integrateDrive,crashDamage}=await vite.ssrLoadModule('/src/game/street-drive.js');
  const advance=(fps,gas,brake=false,speed=0)=>{
    let state={speed,turn:0};
    for(let i=0;i<fps;i++)state=integrateDrive(state.speed,state.turn,gas,1,brake,1/fps);
    return state;
  };
  const forward=advance(60,1);
  assert.ok(Math.abs(advance(30,1).speed-forward.speed)<1e-6);
  assert.ok(forward.rotation<0 && advance(60,-1).rotation>0);
  assert.equal(advance(60,0,true,24).speed,0);
  assert.equal(crashDamage(2),0);
  assert.ok(crashDamage(24)>crashDamage(10));
  assert.ok(crashDamage(24)*3>=100 && crashDamage(24)*2<100);
});

test('rio mantém as pontes secas, os cascos flutuantes e empurra o nadador',async()=>{
  const {createRiver,inRiver}=await import('../src/game/river.js');
  const {Scene,Vector3}=await import('three');
  for(const x of [-24,24])assert.equal(inRiver(x,137),false);
  assert.ok(inRiver(0,137)&&!inRiver(0,130)&&!inRiver(140,137));
  const scene=new Scene(),boats=[];
  const physics={
    chassis:()=>()=>undefined,
    solidBox(){const q=new Vector3();boats.push(q);return {set:pos=>q.copy(pos)}},
    move(p,dt){p.pos.addScaledVector(p.vel,dt)}
  };
  const river=createRiver(scene,physics,{burst(){}});
  assert.equal(boats.length,6);
  const start=boats.map(v=>v.clone());
  const player={pos:new Vector3(0,0,137),vel:new Vector3(),swimming:true,bobRate:-1,bob:0};
  for(let i=0;i<60;i++){
    river.step(1/60,player);
    river.swim(1/60,player,{movement:()=>[0,0]},0);
  }
  assert.ok(boats.every((v,i)=>v.y>0&&v.distanceTo(start[i])>.001));
  assert.ok(player.pos.x>.6 && Math.abs(player.bob)<.2);
});

test('motorista só sai com espaço, cai uma vez e se levanta dos dois lados',async()=>{
  const {createCarEntry}=await vite.ssrLoadModule('/src/game/car-entry.js');
  const {Group,Vector3}=await import('three');
  const cast=await asset('civis');
  const actor=createCastRig(new Map([['adulto',cast.getObjectByName('adulto')]]),'adulto',1.72);
  const car={group:new Group(),spec:{size:[1.86,1.56,3.72]}};
  for(const side of [-1,1]){
    let blocked=true,dust=0,land=0;
    const physics={freeToStand:()=>true,unobstructed:()=>!blocked,floorAt:()=>.12};
    const entry=createCarEntry(actor,physics,{dust(){dust++;}},{play(id){if(id==='land')land++;}});
    const foot=new Vector3(side*1.76,.15,0);
    assert.equal(entry.plan(car,side,foot),false);
    blocked=false;
    assert.equal(entry.plan(car,side,foot),true);
    entry.start();
    for(let i=0;i<90;i++)entry.update(1/60);
    assert.ok(actor.g.visible&&actor.g.position.x*side>1.6);
    const fallenHeight=actor.g.position.y;
    for(let i=0;i<73;i++)entry.update(1/60);
    assert.ok(actor.g.position.y>fallenHeight+.3);
    assert.equal(dust,1);
    assert.equal(land,1);
    entry.stop();
    assert.equal(actor.g.visible,false);
  }
});

test('prólogo • combos, horda, queda, cabo e chegada sem abates',async()=>{
  const {createEnemies}=await vite.ssrLoadModule('/src/game/enemies.js');
  const {createRooftopEscape}=await vite.ssrLoadModule('/src/game/rooftop-escape.js');
  const {escapeCourse}=await vite.ssrLoadModule('/src/game/escape-course.js');
  const {createPlannedCity}=await vite.ssrLoadModule('/src/game/planned-city.ts');
  const {bindLevi}=await vite.ssrLoadModule('/src/game/levi-rig.js');
  const {createUniformSource}=await import('../src/game/hooded-rig.js');
  const cast=new Map((await asset('civis')).children.map(o=>[o.name,o]));
  for(const kind of ['gunner','guard','pursuer','besouro'])cast.set(kind,createUniformSource(cast,kind));
  cast.set('levi',bindLevi((await asset('levi-feras-low-poly')).getObjectByProperty('isMesh',true)));
  const noop=()=>{}, scene=new Scene(), camera=new PerspectiveCamera(), units=[];
  const layout=createPlannedCity(), {ladder,cable,stops}=escapeCourse(layout);
  const player={pos:new Vector3(),grounded:true,inv:1,m:createCastRig(cast,'adulto')};
  const shared={layout,scene,camera,player,fx:{dust:noop},audio:{play:noop},hud:{message:noop,prologue:noop}};
  const enemies=createEnemies({...shared,cast,enemies:units,rosterKinds:[],view:{yaw:0},evade:()=>false,
    physics:{register:noop,move:noop,unobstructed:()=>true}});
  enemies.setRoster([{kind:'levi',x:0,z:2}]);
  const boss=enemies.boss;
  function sequence(frames){
    const patterns=new Set();
    for(let i=0;i<frames;i++){
      enemies.step(1/60);
      enemies.draw(1/60,1);
      if(boss.pattern)patterns.add(boss.pattern);
      assert.ok(Number.isFinite(boss.m.sR.rotation.x));
    }
    return [...patterns];
  }
  assert.deepEqual(sequence(110),['jab','hook']);
  boss.hp=boss.mhp*.6;
  assert.deepEqual(sequence(110),['dash','wave']);
  boss.hp=boss.mhp*.25;
  assert.deepEqual(sequence(75),['volley']);
  enemies.setRoster([{kind:'gunner',x:0,z:9},{kind:'gecko',x:0,z:2}]);
  sequence(55);
  assert.equal(units.find(e=>e.kind==='gunner').pattern,'burst');
  assert.equal(units.find(e=>e.kind==='gecko').pattern,'bite');
  sequence(30);
  player.pos.x=8;
  sequence(30);
  assert.equal(scene.children.filter(o=>o.visible && o.geometry?.type==='OctahedronGeometry').length,3);
  const chase=createRooftopEscape({...shared,enemies,set:{nami:new Group(),activate:noop},
    placePlayer:at=>player.pos.fromArray(at),onScene:noop,guideTo:noop});
  chase.start();
  chase.draw(2.3,0);
  chase.step(false,.01);
  assert.equal(enemies.liveCount,11);
  sequence(240);
  assert.ok(units.filter(e=>e.active).every(e=>!e.creature && !e.pattern));
  player.st='climb';
  player.grip=ladder;
  chase.step(false,.1);
  const land=i=>{
    player.st='free';
    player.pos.fromArray(stops[i].at);
    chase.step(false,.01);
  };
  land(0);
  chase.step(false,1);
  assert.ok(units.some(e=>e.kind==='pursuer' && e.pos.y>8));
  player.pos.y=0;
  chase.step(false,.01);
  assert.deepEqual(player.pos.toArray(),stops[0].at);
  land(1);
  land(2);
  assert.deepEqual(player.pos.toArray(),stops[1].at);
  player.st='grind';
  player.rail={sign:-1,progress:.2,track:{from:new Vector3().fromArray(cable.start)}};
  chase.step(false,.1);
  for(let i=2;i<stops.length;i++)land(i);
  assert.equal(chase.running,false);
  assert.equal(player.fleeing,false);
  assert.equal(enemies.liveCount,0);
});

test('cidade • pedestres só sofrem dano uma vez por golpe, respeitam paredes e se renovam fora de vista',async()=>{
  const {pedestrianFactory}=await vite.ssrLoadModule('/src/game/pedestrian-models.js');
  const {strikeWalkers,advanceWalker,hurtWalker,resetWalker}=await vite.ssrLoadModule('/src/game/pedestrian-health.js');
  const {civilianHeights}=await vite.ssrLoadModule('/src/game/living-city.js');
  const source=await asset('civis');
  const cast=new Map(source.children.map(root=>[root.name,root]));
  for(const [kind,root] of cast)finishCharacter(root.getObjectByProperty('isSkinnedMesh',true),kind);
  const make=pedestrianFactory(cast,new Scene(),civilianHeights);
  const variants=new Set(Array.from({length:54},()=>make('adulto').g.userData.variant));
  assert.equal(variants.size,54);
  const body={rig:make('adulta'),points:[new Vector3(3,0,0),new Vector3(5,0,0)]};
  resetWalker(body);
  body.rig.g.position.z=1.3;
  const player={pos:new Vector3(),hit:new Set()};
  let clear=false;
  const reports=[],report=points=>reports.push(points);
  const physics={freeToStand:()=>true,unobstructed:()=>clear};
  const strike=dmg=>strikeWalkers([body],player,{range:2,dmg},0,physics,report,{burst(){}},{play(){}});
  assert.equal(strike(31),false);
  clear=true;
  assert.equal(strike(9),true);
  assert.equal(strike(9),false);
  assert.equal(body.hp,13);
  player.hit.clear();
  assert.equal(strike(31),true);
  assert.equal(body.hp,0);
  player.hit.clear();
  assert.equal(strike(31),false);
  assert.deepEqual(reports,[1,2]);
  for(let i=0;i<300;i++)advanceWalker(body,1/60,player,physics);
  assert.equal(body.rig.g.visible,false);
  advanceWalker(body,40,player,physics);
  assert.equal(body.hp,0);
  player.pos.x=90;
  advanceWalker(body,.1,player,physics);
  assert.equal(body.hp,22);
  body.rig.g.visible=true;
  hurtWalker(body,30,player.pos,report,true);
  assert.equal(body.hp,0);
});

test('cidade • cinco estrelas, reforços, fuga e Besouro não substituem inimigos de trabalho',async()=>{
  const {createWanted}=await vite.ssrLoadModule('/src/game/wanted.js');
  const {createEnemies}=await vite.ssrLoadModule('/src/game/enemies.js');
  const {createUniformSource}=await import('../src/game/hooded-rig.js');
  const {bindLevi}=await vite.ssrLoadModule('/src/game/levi-rig.js');
  const cast=new Map((await asset('civis')).children.map(o=>[o.name,o]));
  cast.set('levi',bindLevi((await asset('levi-feras-low-poly')).getObjectByProperty('isMesh',true)));
  for(const kind of ['gunner','guard','pursuer','besouro'])cast.set(kind,createUniformSource(cast,kind));
  const enemies=[],player={pos:new Vector3(),yaw:0};
  let visible=true;
  const physics={register(){},floorAt:()=>0,freeToStand:()=>true,unobstructed:()=>visible};
  const shared={player,physics,enemies,hud:{message(){}},audio:{play(){}}};
  const controller=createEnemies({...shared,scene:new Scene(),cast,rosterKinds:[]});
  const wanted=createWanted({...shared,controller,radius:200});
  const advance=seconds=>{for(let i=0;i<seconds*60;i++)wanted.step(1/60,true);};
  for(const [i,count] of [2,3,4,6,8].entries()){
    const thefts=[2,3,5,8,12][i];
    for(let j=1;j<thefts;j++){
      wanted.report(2,'ROUBO');
      advance(2);
      assert.equal(wanted.stars,i);
      assert.equal(Boolean(controller.boss),false);
    }
    wanted.report(2,'ROUBO');
    advance(i===0?7:3);
    assert.equal(wanted.stars,i+1);
    assert.equal(controller.liveCount,count);
    assert.equal(Boolean(controller.boss),i===4);
  }
  const besouro=controller.boss;
  assert.equal(besouro.kind,'besouro');
  assert.equal(besouro.spec.name,'Besouro');
  assert.equal(besouro.m.baton.parent,besouro.m.hdR);
  assert.ok(!enemies.some(e=>e.kind==='levi' && e.active));
  besouro.hp=99;
  besouro.pos.set(90,0,90);
  advance(1);
  assert.equal(controller.boss.hp,99);
  controller.setWorkRoster([{kind:'gunner',x:2,z:4}]);
  assert.equal(controller.boss,besouro);
  assert.equal(controller.workCount,1);
  assert.equal(controller.closestWorker.hunter,null);
  besouro.hp=0;
  advance(.5);
  assert.equal(wanted.stars,0);
  assert.equal(controller.liveCount,1);
  wanted.report(1,'AGRESSÃO');
  advance(21);
  assert.equal(wanted.suspicious,false);
  assert.equal(wanted.stars,0);
  assert.equal(controller.liveCount,1);
  wanted.report(2,'ROUBO');
  wanted.report(1,'COLISÃO');
  advance(5);
  assert.equal(wanted.suspicious,true);
  assert.equal(wanted.pending,false);
  wanted.report(1,'AGRESSÃO');
  advance(3);
  assert.equal(wanted.pending,true);
  assert.equal(wanted.stars,0);
  assert.equal(controller.liveCount,1);
  wanted.report(1,'AGRESSÃO');
  advance(3);
  assert.equal(wanted.stars,1);
  visible=false;
  advance(3);
  assert.equal(wanted.searching,true);
  advance(10);
  assert.equal(wanted.stars,1);
  assert.ok(wanted.remaining>4 && wanted.remaining<6);
  advance(6);
  assert.equal(wanted.stars,0);
  assert.equal(controller.liveCount,1);
  controller.setWorkRoster([]);
  assert.equal(controller.liveCount,0);
});

test('roupas • a cintura acompanha o quadril e as barras preservam apoio central',()=>{
  for(const style of ['citizen','worker','student','vendor','delivery','tourist','band','elder','curly','boy']){
    const {position,skinIndex,skinWeight,_fabric}=sheetGeometry(style).attributes;
    let hem=0,drape=0;
    for(let i=0;i<position.count;i++){
      const bone=skinIndex.getX(i),y=position.getY(i);
      if(bone===1 && _fabric.getX(i)===1 && y<.43){
        assert.equal(skinIndex.getY(i),0,style);
        assert.ok(skinWeight.getY(i)>.95,style);
        hem++;
      }
      if(bone===0 && y<.31){
        assert.ok(skinWeight.getX(i)>.4 && skinWeight.getX(i)<.7,style);
        assert.equal(skinIndex.getY(i),7);
        assert.equal(skinIndex.getZ(i),9);
        drape++;
      }
    }
    assert.ok(hem>0,style);
    assert.equal(drape>0,style==='student'||style==='vendor',style);
  }
});

test('pedestres • as 48 combinações mantêm as cores separadas e o tecido preso ao esqueleto',async()=>{
  const {pedestrianFactory}=await vite.ssrLoadModule('/src/game/pedestrian-models.js');
  const {civilianHeights}=await vite.ssrLoadModule('/src/game/living-city.js');
  const source=await asset('civis');
  const cast=new Map(source.children.map(root=>[root.name,root]));
  const make=pedestrianFactory(cast,new Scene(),civilianHeights);
  const models=new Set();
  for(const kind of cast.keys()){
    const styles=new Set();
    for(let n=0;n<8;n++){
      const rig=make(kind),g=rig.g;
      models.add(rig.style);
      const base=sheetGeometry(rig.style).attributes;
      for(const region of [0,1,2,3,4])assert.ok(base._fabric.array.includes(region),rig.style);
      styles.add(Number(g.userData.variant.split('-').at(-1))%8);
      const {position,skinWeight,color}=g.getObjectByProperty('isSkinnedMesh',true).geometry.attributes;
      assert.equal(position.count,base.position.count);
      for(const speed of [0,1.6,5.2]){
        for(let frame=0;frame<18;frame++)animRig(rig,{mode:'free',air:false,vy:0,spd:speed},1/60);
        g.updateMatrixWorld(true);
        const box=new Box3().setFromObject(g,true);
        assert.ok(Math.abs(box.min.y)<.09,rig.style+' '+box.min.y);
        assert.ok(box.max.y>1 && box.max.y<2.6);
      }
      for(let i=0;i<position.count;i++){
        assert.ok(Number.isFinite(position.getX(i)+position.getY(i)+position.getZ(i)));
        const sum=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
        assert.ok(Math.abs(sum-1)<1e-5,kind);
        if(!base._fabric.getX(i)){
          for(let channel=0;channel<3;channel++)assert.equal(color.getComponent(i,channel),base.color.getComponent(i,channel));
        }
      }
    }
    assert.equal(styles.size,8);
  }
  assert.deepEqual(models,new Set(Object.keys(outfits)));
});

test('procura • crimes simultâneos não pulam níveis e a fuga reduz uma estrela por vez',async()=>{
  const {createWanted}=await vite.ssrLoadModule('/src/game/wanted.js');
  const alarms=[];
  const wanted=createWanted({player:{pos:new Vector3()},enemies:[],hud:{message(){}},audio:{play:id=>alarms.push(id)}});
  const advance=seconds=>{for(let i=0;i<seconds*10;i++)wanted.step(.1,false);};
  for(let i=0;i<30;i++)wanted.report(2,'ROUBO');
  advance(3);
  assert.equal(alarms.length,0);
  wanted.clear();
  advance(5);
  assert.equal(wanted.stars,0);
  for(let i=0;i<30;i++)wanted.report(2,'ROUBO');
  advance(4);
  assert.equal(wanted.stars,1);
  for(let level=2;level<=5;level++){
    wanted.report(1,'COLISÃO');
    advance(5);
    assert.equal(wanted.stars,level-1);
    advance(1);
    assert.equal(wanted.stars,level);
  }
  assert.equal(alarms.length,5);
  // Six seconds have already elapsed since the last report.
  for(const [i,seconds] of [49,42,33,25,18].entries()){
    advance(seconds-1);
    assert.equal(wanted.stars,5-i);
    assert.ok(wanted.escapeProgress>.9);
    advance(1.1);
    assert.equal(wanted.stars,4-i);
  }
  assert.equal(wanted.suspicious,false);
});

test('procura • carros seguem Chico, perdem contato, retomam a busca e dão lugar à equipe a pé',async()=>{
  const {createCarChase}=await vite.ssrLoadModule('/src/game/car-chase.js');
  const {createWanted}=await vite.ssrLoadModule('/src/game/wanted.js');
  const player={pos:new Vector3(),yaw:0,vel:new Vector3(0,0,12),driving:true,carSize:[1.86,1.56,3.72]};
  const cars=[],enemies=[],solids=new Set();
  let visible=true,hits=0;
  const city={createPatrol(){
    const g=new Group();
    g.visible=false;
    g.userData.wheels=[{hub:new Group(),radius:.3}];
    cars.push(g);
    return g;
  }};
  const physics={
    solidBox(){
      const handle=cars.length;
      return {handle,set(p,y,enabled=true){if(enabled)solids.add(handle);else solids.delete(handle);}};
    },
    chassis:(w,h,d,own)=>{assert.equal(own,cars.length);return ()=>undefined;},
    unobstructed:()=>visible,freeToStand:()=>true,floorAt:()=>0
  };
  const controller={
    retire(unit){unit.active=false;},
    deploy(kind,at,hunter){
      const unit={kind,pos:at.clone(),hunter,hp:10,active:true};
      enemies.push(unit);
      return unit;
    }
  };
  const bounds={minX:-200,maxX:200,minZ:-130,maxZ:130};
  const chase=createCarChase({player,physics,city,bounds,damage(){hits++;}});
  const wanted=createWanted({chase,player,physics,controller,enemies,hud:{message(){}},audio:{play(){}},radius:200});
  function advance(seconds,speed=0){
    for(let i=0;i<seconds*60;i++){
      player.pos.z+=speed/60;
      wanted.step(1/60,true);
    }
  }
  wanted.report(4,'TESTE');
  advance(4,12);
  assert.equal(solids.size,1);
  assert.equal(enemies.length,0);
  const start=cars[0].position.z;
  advance(2,12);
  assert.ok(cars[0].position.z>start+20);
  assert.ok(cars[0].userData.wheels[0].hub.rotation.x>0);
  assert.equal(hits,1);
  visible=false;
  advance(4);
  assert.equal(wanted.searching,true);
  visible=true;
  advance(.3);
  assert.equal(wanted.searching,false);
  assert.ok(wanted.remaining>17);
  wanted.report(56,'TESTE');
  advance(20);
  assert.equal(solids.size,3);
  assert.ok(enemies.some(e=>e.kind==='besouro'));
  player.driving=false;
  player.carSize=null;
  advance(2);
  assert.ok(enemies.some(e=>e.kind==='pursuer'));
  wanted.clear();
  assert.equal(solids.size,0);
  assert.ok(cars.every(c=>!c.visible));
});

test('cerco • ultrapassagem, corte de frente e bloqueios escalonados fora dos cruzamentos',async()=>{
  const {createCarChase}=await vite.ssrLoadModule('/src/game/car-chase.js');
  const {createPlannedCity}=await vite.ssrLoadModule('/src/game/planned-city.ts');
  const {bounds,streets}=createPlannedCity().cityPlan;
  const player={pos:new Vector3(),vel:new Vector3(0,0,15),driving:true,carSize:[1.86,1.56,3.72],yaw:0};
  const city={createPatrol(){
    const g=new Group();
    g.visible=false;
    g.userData.wheels=[];
    return g;
  }};
  let blocked=false;
  const physics={solidBox:()=>({set(){}}),chassis:()=>()=>blocked?1:undefined,unobstructed:()=>true};
  const chase=createCarChase({bounds,streets,city,player,physics,damage(){}});
  const tick=(level,unseen=0)=>chase.step(1/60,level,true,player.pos,unseen);
  const active=()=>chase.markers.filter(m=>m.group.visible && m.block);
  player.pos.set(0,0,-90);
  let passed=false,cut=false;
  for(let i=0;i<220;i++){
    player.pos.z+=.25;
    tick(2);
    const p=chase.markers[0].group.position;
    const lead=p.z-player.pos.z;
    if(lead>4 && Math.abs(p.x)>2)passed=true;
    if(passed && lead>3 && Math.abs(p.x)<1)cut=true;
  }
  assert.ok(passed && cut);
  assert.equal(active().length,0);
  for(const level of [3,4,5]){
    chase.clear();
    player.pos.set(0,0,-57);
    tick(level,4);
    assert.equal(active().length,0);
    tick(level);
    const stops=active().map(m=>m.group.position);
    assert.equal(stops.length,level===3?1:2);
    for(const p of stops){
      assert.ok(p.z-player.pos.z>=48);
      assert.ok(streets.filter(s=>s.axis==='x').every(s=>Math.abs(p.z-s.at)>=s.width/2+2));
    }
    if(level>3){
      assert.ok(stops[0].x*stops[1].x<0);
      assert.equal(stops[1].z-stops[0].z,level===5?12:17);
    }
    tick(2);
    assert.equal(active().length,0);
  }
  chase.clear();
  player.pos.set(60,0,-9);
  player.vel.set(-17,0,0);
  blocked=true;
  tick(5);
  assert.equal(active().length,0);
  blocked=false;
  for(let i=0;i<45;i++)tick(5);
  assert.ok(active().length>0);
  assert.ok(active().every(({group})=>group.position.x<=12 && group.rotation.y===0));
  chase.clear();
  assert.ok(chase.markers.every(m=>!m.group.visible));
});

test('elenco • pés no chão e articulações válidas durante a preparação e o impacto dos golpes',async()=>{
  const {createUniformSource}=await import('../src/game/hooded-rig.js');
  const {bindLevi}=await vite.ssrLoadModule('/src/game/levi-rig.js');
  const cast=new Map((await asset('civis')).children.map(o=>[o.name,o]));
  cast.set('levi',bindLevi((await asset('levi-feras-low-poly')).getObjectByProperty('isMesh',true)));
  for(const [kind,patterns] of Object.entries({
    besouro:['hook','wave','dash','volley','crush'],levi:['jab','wave','dash','volley','crush'],guard:['crush','jab'],pursuer:['dash','jab'],gunner:['burst']
  })){
    if(kind!=='levi')cast.set(kind,createUniformSource(cast,kind));
    finishCharacter(cast.get(kind).getObjectByProperty('isSkinnedMesh',true),kind);
    const rig=createCastRig(cast,kind,1.8);
    for(const pattern of patterns){
      const combat={kind,pattern,wind:.65,direction:new Vector3(0,0,1)};
      for(let frame=0;frame<78;frame++){
        combat.t=frame/60;
        animRig(rig,{mode:'free',spd:0,air:false,vy:0,combat},1/60);
        if(frame%6)continue;
        rig.g.updateMatrixWorld(true);
        const bounds=new Box3().setFromObject(rig.g,true);
        assert.ok(Math.abs(bounds.min.y)<.065,kind+' '+pattern+' '+bounds.min.y);
        for(const joint of [rig.sL,rig.sR,rig.eL,rig.eR,rig.head,rig.hpL,rig.hpR]){
          assert.ok(Math.abs(joint.quaternion.length()-1)<1e-5);
        }
        if(kind==='gunner'){
          const grip=rig.rifle.getWorldPosition(new Vector3());
          assert.ok(grip.distanceTo(rig.hdR.getWorldPosition(new Vector3()))<.12);
        }
      }
    }
  }
});

test('caminhão • seis rodas independentes no chão, cabine e baú dentro do gabarito',async t=>{
  const {createVehicleWorkshop}=await import('../src/game/vehicle-models.js');
  const context=new Proxy({},{get:(obj,key)=>obj[key]??(()=>{})});
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>context})};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  const workshop=createVehicleWorkshop();
  const spec={model:'truck',color:0xe6653d,size:[2.28,2.85,5.4]};
  const truck=workshop.create(spec);
  const {wheels}=truck.userData;
  assert.equal(new Set(wheels.map(w=>w.hub)).size,6);
  assert.equal(wheels.filter(w=>w.hub.position.z>0).length,2);
  for(const {hub,radius} of wheels){
    const bounds=new Box3().setFromObject(hub,true);
    assert.ok(Math.abs(bounds.min.y)<.001);
    assert.ok(Math.abs(bounds.max.y-2*radius)<.001);
    assert.equal(hub.children[0].geometry,wheels[0].hub.children[0].geometry);
  }
  const shell=truck.getObjectByName('vehicle-shell');
  truck.updateMatrixWorld();
  const size=new Box3().setFromObject(shell,true).getSize(new Vector3());
  for(const [i,length] of size.toArray().entries()){
    assert.ok(Math.abs(length-spec.size[i])<.35);
  }
  const cargo=truck.getObjectByName('suspension').children.filter(m=>m.material.map&&Math.abs(m.rotation.y)>1&&Math.abs(m.rotation.y)<2);
  assert.equal(cargo.length,2);
  assert.equal(cargo[0].material,cargo[1].material);
});

test('luz da cidade • grade de sombras estável e postes com queda suave à noite',async()=>{
  const {createCityLighting}=await vite.ssrLoadModule('/src/game/city-lighting.ts');
  const scene=new Scene();
  const {sun,followLight,lampPositions}=createCityLighting(scene,400);
  const lamp=scene.children.find(o=>o.isPointLight);
  const point=new Vector3();
  lampPositions.push(new Vector3(0,4,0));
  followLight(point,80);
  assert.equal(lamp.intensity,0);
  const direction=sun.position.clone().sub(sun.target.position);
  const axis=new Vector3().crossVectors(sun.up,direction).normalize();
  const texel=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;
  for(const [fraction,expected] of [[.25,0],[.75,1],[-.78,-1]]){
    followLight(point.copy(axis).multiplyScalar(fraction*texel),80);
    assert.ok(Math.abs(sun.target.position.dot(axis)-expected*texel)<1e-8);
    assert.ok(sun.position.clone().sub(sun.target.position).distanceTo(direction)<1e-8);
  }
  followLight(point.set(0,0,0),230);
  assert.ok(lamp.intensity>0);
  followLight(point.set(22.6,0,0),231);
  assert.ok(lamp.intensity<.01);
});

test('caixas instanciadas preservam as dimensões e a visibilidade independente',async()=>{
  const {createStreetCombat}=await vite.ssrLoadModule('/src/game/street-combat.js');
  const scene=new Scene();
  createStreetCombat({scene,profile:{data:{}},mission:{friend:{}},
    player:{m:{hdR:new Group()}},physics:{solidBox:()=>({set(){}})}});
  assert.equal(scene.children.length,8);
  const [first,second]=scene.children;
  assert.equal(first.geometry,second.geometry);
  assert.equal(first.count,15);
  first.visible=false;
  assert.ok(second.visible);
  const size=new Box3().setFromObject(second).getSize(new Vector3());
  assert.ok(Math.abs(size.x-.859)<.001&&Math.abs(size.z-1.02)<.001);
  assert.ok(size.y>.8&&size.y<.9);
});
