import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Box3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createServer} from 'vite';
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
  ['lia','elenco'],['adulta','civis'],
]){
  test(kind+' • detalhes seguem o esqueleto em repouso, corrida e salto',async()=>{
    const scene=await asset(file);
    const name=kind==='chico'?'chiconerd':kind;
    const root=bind?(await vite.ssrLoadModule('/src/game/'+name+'-rig.js'))[bind](scene.getObjectByProperty('isMesh',true)):scene.getObjectByName(kind);
    const mesh=root.getObjectByProperty('isSkinnedMesh',true);
    const g=mesh.geometry;
    const count=g.attributes.position.count;
    finishCharacter(mesh,kind);
    const {position,skinIndex,skinWeight,normal}=g.attributes;
    assert.ok(position.count>count);
    assert.equal(skinIndex.count,position.count);
    for(let i=count;i<position.count;i++){
      assert.ok(skinIndex.getX(i)<mesh.skeleton.bones.length);
      assert.equal(skinWeight.getX(i),1);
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

test('escada, cabo e três andaimes do prólogo têm apoio e desligam juntos',async()=>{
  const {escapeCourse,makeScaffolds}=await vite.ssrLoadModule('/src/game/escape-course.js');
  const {createPlannedCity}=await vite.ssrLoadModule('/src/game/planned-city.ts');
  const {ladder,cable,stops}=escapeCourse(createPlannedCity());
  assert.equal(stops.length,10);
  for(const [at,i] of [[ladder.exit,0],[cable.end,1],[cable.start,2]]){
    const {x,h,z,w,d}=stops[i];
    assert.ok(Math.abs(x-at[0])<=w/2+.2 && Math.abs(z-at[2])<=d/2+.2 && Math.abs(h-at[1])<1.5);
  }
  const enabled=new Set();
  let mesh;
  const toggle=makeScaffolds({add:m=>mesh=m},{solidBox:()=>({set(at,yaw,on){if(on)enabled.add(at);else enabled.delete(at)}})},stops);
  toggle(true);
  assert.equal(enabled.size,3);
  assert.ok(mesh.visible);
  toggle(false);
  assert.equal(enabled.size,0);
  assert.ok(!mesh.visible);
});

test('Lia e cobaias 007 compartilham os ossos civis sem repintar os moradores',async()=>{
  const {createUniformSource,uniformKinds}=await import('../src/game/hooded-rig.js');
  const source=await asset('civis');
  const actors=new Map(source.children.map(root=>[root.name,root]));
  for(const kind of uniformKinds){
    const civilian=actors.get(kind==='lia'?'adulta':'adulto').getObjectByProperty('isSkinnedMesh',true);
    const colors=civilian.geometry.attributes.color.array.slice();
    const root=createUniformSource(actors,kind);
    const mesh=root.getObjectByProperty('isSkinnedMesh',true);
    finishCharacter(mesh,kind);
    assert.deepEqual(civilian.geometry.attributes.color.array,colors);
    assert.notEqual(mesh.geometry,civilian.geometry);
    assert.deepEqual(mesh.skeleton.bones.map(b=>b.name),civilian.skeleton.bones.map(b=>b.name));
    assert.ok(mesh.geometry.attributes.position.count>civilian.geometry.attributes.position.count);
    const rig=createCastRig(new Map([[kind,root]]),kind,1.7);
    animRig(rig,{mode:'free',spd:6,air:false,vy:0,tw:1},1/60);
    rig.g.updateMatrixWorld(true);
    assert.ok(new Box3().setFromObject(rig.g,true).max.y>1.4);
  }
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
    solidBox(){const q=new Vector3();boats.push(q);return {set:pos=>q.copy(pos)}},
    move(p,dt){p.pos.addScaledVector(p.vel,dt)}
  };
  const river=createRiver(scene,physics,{burst(){}});
  assert.equal(boats.length,4);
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
