import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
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
  ['farm','Fazenda de cacau',6,0,5], ['workshop','Oficina de Lia',3,2,3],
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
  const actor=createCastRig(cast,'adulta',1.68/cast.get('adulta').getObjectByProperty('isSkinnedMesh',true).geometry.boundingBox.max.y,room);
  const unit=new RoundedBoxGeometry(1,1,1,1,.044), paints=new Map();
  const props=new T.Group();
  room.add(props);
  const solids=[];
  let active, sign, count=0;
  function box(x,y,z,w,h,d,color,solid=false) {
    if(!paints.has(color)) paints.set(color,new T.MeshStandardMaterial({color,roughness:.85}));
    const m=new T.Mesh(unit,paints.get(color));
    m.scale.set(w,h,d); m.position.set(x,y,z); m.receiveShadow=true; m.castShadow=solid&&h<2; props.add(m);
    if(solid) {
      const body=solids[count]??=physics.solidBox([w,h,d]);
      body.set(new T.Vector3(x,floor+y-h/2,z));
      count++;
    }
    return m;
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
    count=0;
    if(sign) {sign.material.map.dispose();sign.material.dispose();sign.geometry.dispose();}
    const half=home?4.5+tier*.65:7;
    box(0,-.18,0,18,.36,14,0x9c6956,true);
    box(0,5.9,0,18,.24,14,0xe8dabb,true);
    for(const s of [-1,1]) {
      box(s*half,2.9,0,.28,6,14,0xffdfb3,true);
      box(0,2.9,s*6.6-(s<0?extension:0),18,6,.28,s<0?accent:0xeebd88,true);
      box(s*(half-.18),.35,0,.08,.7,13,accent);
      for(let j=-1;j<=1;j++) {
        box(s*(half-.16),2.75,j*3.9,.07,2.6,2.9,0x293750);
        box(s*(half-.21),2.77,j*3.9,.05,2.35,2.64,0x91cfdf);
      }
    }
    box(0,1.38,6.37,2,2.76,.16,0x2a354a);
    box(.67,1.27,6.25,.17,.17,.17,0xffda72);
    box(0,.025,4.94,2.4,.05,1.5,0x42bb97);
    box(0,.018,-.35,half*1.35,.035,4.4,accent);
    for(let j=-5;j<6;j++) box(0,.004,j*1.15,half*2,.008,.022,0x614454);
    for(const s of [-1,1]) box(s*1.9,5.69,0,2,.12,.56,0xffef9c);
    sign=addCitySign(props,{name,detail:home?'CHICONERD • ITABUNA':districts[district][0],accent:'#ffca48',at:[0,3.37,-6.37-extension],width:5.6,height:1.46});
    box(0,.47,-3.6-extension,4,.94,1.1,0x2b3e55,true);
    box(0,.99,-3.6-extension,4.28,.11,1.23,0xf9b768);
    // Fixed collision footprints for the two side displays, even when the room changes.
    for(const s of [-1,1]) box(s*(half-1.16),.32,.48,1.36,.64,3.8,0x503951,true);
    actor.g.visible=!home && kind!=='ruin';
    actor.g.position.set(.9,0,-4.87-extension);
    if(extension){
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
    if(home) {
      const l=half-1.16;
      box(-l,.78,.48,1.4,.32,3.74,0xefe7c9);
      box(-l,1,-.9,1.16,.24,.6,0xf9a672);
      box(-l,.95,1,1.41,.09,2.66,accent);
      if(items.includes(0)||tier===0) {
        box(l,.91,.48,1.4,.58,3.8,0xe66c58);
        box(l+.5,1.33,.48,.42,.82,3.83,0xc15352);
      }
      if(items.includes(2)) {
        box(l-.52,2.22,.5,.12,1.47,2.36,0x112642);
        box(l-.59,2.22,.5,.05,1.25,2.12,0x4783be);
        box(l-.31,1.39,1.9,.43,.21,.63,0xeee4ff);
      }
      if(items.includes(4)) box(1.42,1.31,-3.54,.53,.52,.42,0x293249);
      if(tier>=4) for(let i=-2;i<=2;i++) box(i*1.53,2,6.25,1.32,2.2,.1,0x526f9d);
    }
    if(studio || (home && (tier>=3 || items.includes(1)))) {
      for(const x of [-.82,.82]) {
        box(x,1.37,-3.68,.15,.73,.13,0x24304a);
        box(x,1.85,-3.68,1.49,.9,.1,0x152039);
        box(x,1.85,-3.61,1.33,.74,.04,0x58ddb3);
        box(x,1.08,-3.17,1,.07,.29,0x25324e);
      }
    }
    if(!home) for(const side of [-1,1]) {
      const x=side*(half-1.16);
      if(kind==='clinic'||kind==='gym') {
        box(x,.8,.5,1.34,.27,3.7,kind==='clinic'?0xbde6e3:0x292d39);
        box(x,1.1,-.75,1.2,.34,.61,0xf5f3ed);
        if(kind==='gym') for(const z of [0,1]) {
          box(x,1.25,z,1.72,.08,.08,0xd6d6d3);
          for(const a of [-.63,.63]) box(x+a,1.25,z,.3,.64,.64,0x242233);
        }
      } else if(kind==='subway') {
        box(x,1.82,.5,1.48,2.4,5.3,0xd39d42);
        for(let j=-1;j<=1;j++) box(x,2,j*1.62+.5,1.53,.91,1.32,0x223656);
      } else if(kind==='pizza'||kind==='cafe'||kind==='friend') {
        for(const z of [-.66,.66,1.66]) {
          box(x,.85,z,1.47,.46,.83,0xffab54);
          box(x,1.15,z,.59,.1,.59,0xfff9da);
        }
      } else {
        for(let j=0;j<3;j++) {
          box(x,.7+j*.86,.48,1.32,.1,3.7,0xffdd9a);
          for(let k=0;k<6;k++) box(x,1.05+j*.86,-1+k*.57,.82,.6,.43,[0x368284,0xf2ab32,0xd45459,0xb9bade][(j+k)%4]);
        }
      }
    }
    for(let i=count;i<solids.length;i++)solids[i].set(room.position,0,false);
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
    solids.forEach(body=>body.set(room.position,0,false));
    physics.step();
    teleport(to,yaw);
  }
  return {locations,enter,exit,furnish,get current(){return active;},
    update(dt,visible) {
      for(const v of locations) v.label.visible=v.pad.visible=visible && !active && v.pad.position.distanceToSquared(player.pos)<58**2;
      if(active && actor.g.visible) animRig(actor,{mode:'free',spd:0,vy:0,tw:1},dt);
    },
    nearby() {
      return locations.find(v=>v.pad.position.distanceToSquared(player.pos)<2.25);
    },
  };
}
