import {createMetro} from './metro';
import { createQuilt, furnitureBatch, furnishInterior, makeMeal, meals } from './interior-furniture';
import * as T from 'three';
import { addCitySign } from './city-sign';
import { createCastRig, animRig } from './rig';
import { homes } from './nerd-profile';
import { districts, districtAt } from './neighborhoods';

const sites = [
  ['mall','Shopping Cacau',1,3,3], ['market','Mercado da Feira',8,6,5],
  ['gym','Academia do Grau',2,5,1], ['police','Delegacia',0,0,1],
  ['clinic','Hospital Municipal',7,3,5], ['pizza','Pizzaria da Lua',4,4,4],
  ['cafe','Restaurante do Porto',7,3,5], ['lan','Lan house 64',1,4,1],
  ['ruin','Galpão abandonado',0,2,1], ['studio','Rádio Cacau',4,3,3],
  ['friend','Casa do Nox',2,5,0], ['subway','Estação Mangabinha',3,1,2],
  ['campus','Faculdade Grapiúna',1,3,1], ['tower','Torre 007',9,7,3],
  ['farm','Fazenda de cacau',6,0,5], ['workshop','Oficina de Matos',3,2,3],
  ...homes.map(([name],i)=>['home',name,[4,3,8,4,5,9][i],[3,1,6,4,5,7][i],[4,3,5,3,3,4][i],i]),
];
export function destinations(plan) {
  const used=new Set();
  return sites.map(([kind,name,district,ix,iz,tier])=>{
    const cx=(plan.axesX[ix]+plan.axesX[ix+1])/2, cz=(plan.axesZ[iz]+plan.axesZ[iz+1])/2;
    const distance=b=>Math.hypot(b.x-cx,b.z-cz)+(b.front==='south'?2:0);
    const b=plan.buildings.filter(b=>!used.has(b) && ['north','south'].includes(b.front) &&
      districtAt(plan,b.x,b.z)===district).sort((a,b)=>distance(a)-distance(b))[0];
    used.add(b);
    const side=b.front==='north'?-1:1;
    return {kind,name,tier,district,side,doorX:b.x,at:[b.x+(kind==='pizza'?3:tier===0?.7:0),.12,b.z+side*(b.d/2+1.42)]};
  });
}

// Only one room exists at a time. Its collision shell sits above the tallest rooftop.
const floor=62;
export function createVenues({scene,cast,plan,physics,player,placePlayer,profile}) {
  const locations=destinations(plan);
  const room=new T.Group();
  scene.add(room);
  room.position.y=floor;
  room.visible=false;
  const metro=createMetro(room,physics);
  const attendant=createCastRig(cast,'adulta',1.68/cast.get('adulta').getObjectByProperty('isSkinnedMesh',true).geometry.boundingBox.max.y,room);
  const dishes=new Map();
  const props=new T.Group();
  const matos=createCastRig(cast,'matos',1.72,room);
  let actor=attendant;
  matos.g.visible=false;
  const quilt=createQuilt();
  room.add(props,quilt);
  // Rapier boxes have immutable dimensions. Reuse only matching footprints.
  const solids=new Map();
  let active,sign,built,meal,plate,bedX;
  function solid(x,y,z,w,h,d){
    const key=[w,h,d].join('/');
    if(!solids.has(key))solids.set(key,{pool:[],used:0});
    const group=solids.get(key);
    const body=group.pool[group.used++]??=physics.solidBox([w,h,d]);
    body.set(new T.Vector3(x,floor+y,z));
  }
  function release(){
    metro.release();
    for(const group of solids.values()){
      for(let i=0;i<group.used;i++)group.pool[i].set(room.position,0,false);
      group.used=0;
    }
  }
  for(const v of locations) {
    const [x,,z]=v.at;
    const yaw=v.side>0?0:Math.PI;
    const detail=v.kind==='home'?'MORADIA':districts[v.district][0];
    const label=addCitySign(scene,{name:v.name,detail,accent:'#f7ca66',width:2.2,height:.68,yaw,at:[v.doorX,1.85,z-v.side*1.22]});
    const pad=new T.Mesh(new T.RingGeometry(.63,.75,8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffdd72}));
    pad.position.set(x,.15,z);
    scene.add(pad);
    v.label=label; v.pad=pad;
  }
  const light=new T.PointLight(0xffecd2,43,15);
  light.position.set(0,4,0);
  room.add(light);
  const accentLamp=new T.PointLight(0x9672ff,26,10);
  accentLamp.position.set(3,2,-3);
  room.add(accentLamp);

  function furnish() {
    const {kind,name,district,tier}=active;
    const {items,paint}=profile.data;
    const home=kind==='home';
    const extension=kind==='subway'?24:0;
    const studio=['lan','studio','police','workshop','campus'].includes(kind);
    const accent=home?[0x186a75,0xbd516c,0x624999,0x42793b][paint]:districts[district][2];
    props.clear();
    release();
    built?.geometry.dispose();
    const batch=furnitureBatch();
    function box(x,y,z,w,h,d,c,collide=false){
      batch.box(x,y,z,w,h,d,c);
      if(collide)solid(x,y-h/2,z,w,h,d);
    }
    if(sign) {sign.material.map.dispose();sign.material.dispose();sign.geometry.dispose();}
    const half=home?4.5+tier*.65:7;
    solid(0,-.36,0,18,.36,14);
    for(let row=0;row<20;row++){
      const z=-6.65+row*.7;
      for(let j=-3;j<=2;j++){
        const color=home?[0xb37351,0xb97c56,0xa6684d][(j+row+2)%3]:((j+row)%2?0xbeb1a1:0xd3c6b4);
        box(j*4+(row%2)*2,-.18,z,3.99,.36,.692,color);
      }
    }
    box(0,-.195,0,18,.36,14,0x704132);
    box(0,5.9,0,18,.24,14,0xe8dabb,true);
    for(const s of [-1,1]) {
      box(s*half,2.9,0,.28,6,14,0xffdfb3,true);
      box(0,2.9,s*6.6-(s<0?extension:0),18,6,.28,s<0?accent:0xeebd88,true);
      box(s*(half-.18),.35,0,.08,.7,13,accent);
      for(let j=-1;j<=1;j++) {
        box(s*(half-.16),2.75,j*3.9,.07,2.6,2.9,0x293750);
        box(s*(half-.21),2.77,j*3.9,.05,2.35,2.64,0x91cfdf);
        box(s*(half-.26),2.76,j*3.9,.06,2.44,.08,0xffedd2);
        box(s*(half-.26),2.82,j*3.9,.06,.08,2.67,0xffedd2);
        box(s*(half-.29),1.45,j*3.9,.36,.12,3.16,0x8c5239);
        if(home)for(const side of [-1,1])for(let k=0;k<3;k++)
          batch.pad(s*(half-.32-.042*(k%2)),2.71,j*3.9+side*(1.13+k*.15),.132,2.92,.18,k===1?0xe5b676:0xf7d19e);
      }
    }
    box(0,1.38,6.37,2,2.76,.16,0x2a354a);
    for(const y of [.73,2.03])box(0,y,6.271,1.65,1.07,.06,0x394663);
    box(.67,1.27,6.25,.17,.17,.17,0xffda72);
    box(0,.025,4.94,2.4,.05,1.5,0x42bb97);
    const rug=home?half*1.02:half*1.25;
    box(0,.012,.32,rug,.024,4.41,accent);
    for(const a of [-1,1])for(const inset of [.125,.204]){
      box(a*(rug/2-inset),.026,.32,.036,.005,4.21,0xffce89);
      box(0,.026,.32+a*(2.205-inset),rug-.21,.005,.036,0xffce89);
    }
    for(const s of [-1,1]) box(s*1.9,5.69,0,2,.12,.56,0xffef9c);
    sign=addCitySign(props,{name,detail:home?(tier===0?'MATOS • ITABUNA':'CHICONERD • ITABUNA'):districts[district][0],accent:'#ffca48',at:[0,3.37,-6.37-extension],width:home?Math.min(5.6,2*half-5.22):5.6,height:1.46});
    bedX=home?1.32-half:null;
    quilt.position.x=bedX??0;
    quilt.visible=false;
    plate=furnishInterior(batch,{kind,tier,half,accent,items,solid});
    meal=null;
    if(plate){
      const type=meals[kind];
      if(!dishes.has(type))dishes.set(type,makeMeal(type));
      meal=dishes.get(type);
      meal.position.copy(plate);
      meal.rotation.set(0,plate.yaw-Math.PI,0);
      meal.scale.setScalar(1);
      meal.visible=true;
      props.add(meal);
    }
    actor.g.visible=false;
    actor=kind==='workshop'||(home && tier===0)?matos:attendant;
    actor.g.visible=actor===matos || (!home && kind!=='ruin');
    actor.g.position.set(home?2.32:.9,0,-4.87-extension);
    metro.group.visible=!!extension;
    if(extension){
      metro.update(0);
      for(const z of [-10,-16,-22]){
        box(1.78,.04,z,1.21,.045,1.9,0xffcc53);
        box(.44,4.14,z,2.4,.065,.28,0xfff5c0);
      }
      box(0,-.18,-18.8,14,.36,24.4,0x506176,true);
      box(0,5.9,-18.8,14,.24,24.4,0x283654,true);
      for(const side of [-1,1]){
        box(side*7,2.9,-18.8,.28,6,24.4,0x243451,true);
        box(side*2,.01,-18.8,.16,.02,24.4,0xffba38);
        box(side*6.8,1.3,-18.8,.14,.53,24.4,0x36b2b4);
        for(let j=0;j<6;j++){
          const z=-8-j*3.9;
          box(side*6.67,2.9,z,.38,5.8,.27,0x8492a0);
          box(side*3.34,5.46,z,6.65,.32,.27,0x8492a0);
          box(side*1.54,5.22,z,2.28,.13,.43,0xffeda3);
        }
      }
    }
    accentLamp.visible=home?items.includes(3):studio;
    built=batch.finish();
    props.add(built);
    physics.step();
  }
  function teleport(at,yaw) {
    const hp=player.hp;
    placePlayer(at,yaw);
    player.hp=hp;
  }
  function enter(v) {
    active=v;
    furnish();
    room.visible=true;
    teleport([0,floor+.03,3.44],Math.PI);
  }
  function exit(to=active?.at) {
    if(!active) return;
    const yaw=active.side>0?0:Math.PI;
    room.visible=false;
    active=null;
    release();
    physics.step();
    teleport(to,yaw);
  }
  return {metro,quilt,locations,enter,exit,furnish,get current(){return active;},
    get bedX(){return bedX;}, get plate(){return plate;}, get meal(){return meal;}, floor,
    update(dt,visible) {
      for(const v of locations) v.label.visible=v.pad.visible=visible && !active && v.pad.position.distanceToSquared(player.pos)<58**2;
      if(active && actor.g.visible) animRig(actor,{mode:'free',spd:0,vy:0,tw:1},dt);
    },
    nearby() {
      return locations.find(v=>v.pad.position.distanceToSquared(player.pos)<2.25);
    },
  };
}
