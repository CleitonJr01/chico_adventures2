import * as THREE from 'three';
import { cityLobsters, localParks, localShops, parkBlocks, parkBenches, parkTrees, plannedShopBlocks, shopBlocks } from './city-places';
import { makeMeal } from './interior-furniture';
import { animRig, createCastRig } from './rig';
import { restoreDash } from './dash';
import { addCitySign } from './city-sign';
import { createLobsterModels } from './lobster';

const WALLET_KEY = 'chico.origens.carteira.v1';

export function createCityAttractions({ scene, cast, player, audio, hud, cityPlan }) {
  const shops = cityPlan?.shops ?? localShops;
  const parks = cityPlan ? [] : localParks;
  const collectibles = cityPlan?.lobsters ?? cityLobsters;
  let balance = 24, ledger = [];
  const collected = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(WALLET_KEY) ?? '{}');
    if (Array.isArray(saved?.ledger)) ledger = saved.ledger.slice(0,25);
    if (Number.isInteger(saved?.balance) && saved.balance >= 0) balance = saved.balance;
    for (const {id} of collectibles) if (saved?.lobsters?.includes(id)) collected.add(id);
  } catch { /* A carteira funciona durante a sessão. */ }
  const store = () => {
    try { localStorage.setItem(WALLET_KEY, JSON.stringify({ balance, ledger, lobsters:[...collected] })); }
    catch { /* A carteira funciona durante a sessão. */ }
    hud.wallet(balance,collected.size,collectibles.length);
  };

  function transact(amount, label) {
    if (!Number.isSafeInteger(amount) || balance+amount<0) return false;
    if (amount) {
      balance+=amount;
      ledger.unshift({amount,label});
      ledger.length=Math.min(25,ledger.length);
    }
    store();
    return true;
  }

  const boxModel = new THREE.BoxGeometry();
  const foliage = new THREE.IcosahedronGeometry(1, 0);
  const round = new THREE.CylinderGeometry(1, 1, 1, 12);
  const pod = new THREE.LatheGeometry([new THREE.Vector2(.02,0),new THREE.Vector2(.25,.12),new THREE.Vector2(.47,.48),
    new THREE.Vector2(.44,.96),new THREE.Vector2(.28,1.27),new THREE.Vector2(.04,1.46)],12);
  const groups = new Map();
  const dummy = new THREE.Object3D();
  const actors = [];
  const orders=new Map();
  function prop(color, x, y, z, w, h, d, geometry = boxModel, rotation = 0) {
    const key = color + '/' + geometry.id;
    if (!groups.has(key)) groups.set(key, { color, geometry, matrices: [] });
    dummy.position.set(x,y,z);
    dummy.scale.set(w,h,d);
    dummy.rotation.set(0,rotation,0);
    dummy.updateMatrix();
    groups.get(key).matrices.push(dummy.matrix.clone());
  }

  function sign(name, detail, accent, x,y,z,width,height,yaw) {
    return addCitySign(scene,{name,detail,accent,at:[x,y,z],width,height,yaw});
  }

  for (const shop of shops) {
    const {x,z,color,accent} = shop;
    const drink=shop.id==='pique';
    const meal=makeMeal(drink?'shake':'sandwich');
    const plate={x:x+1.036,y:drink?1.182:1.153,z:z+.22,yaw:Math.PI/2};
    meal.position.copy(plate);
    meal.rotation.y=-Math.PI/2;
    scene.add(meal);
    orders.set(shop,{plate,meal,floor:0});
    prop(0x56353a,x+1.21,1.008,z+.09,.781,.066,3.68);
    prop(0xffefd6,plate.x,1.053,plate.z,.232,.023,.232,round);
    for(const i of [-1,0,1]){
      prop(0xce8644,x+.862,.493,z+.09+i*1.14,.068,.73,1.04);
      prop(0xffcd74,x+.815,.735,z+.09+i*1.14,.036,.046,.34);
    }
    if (cityPlan) {
      prop(0xc6b6a2, x - 3.82, .044, z, 1.76, .09, 2.78);
      prop(0xb8a58f, x - 3.17, .052, z, .96, .105, 1.90);
    } else prop(0xe0ac79, 25.95, .035, z, 2.3, .06, 2.26);
    prop(cityPlan ? 0xd7c6ad : 0xf9d69e,x,.032,z,6,.065,6);
    for (const block of cityPlan ? plannedShopBlocks : shopBlocks) {
      const base = block.base ?? 0;
      prop([color,0xf6e5bd,accent][block.zone],x+block.x,(block.h+base)/2,z+block.z,block.w,block.h-base,block.d);
    }
    for(let i=0;i<6;i++) {
      prop(i%2?0xffe2a2:accent,x-3.16,2.35,z-1.2+i*.48,.74,.103,.47);
      prop(i%2?0xd5846d:0x69bed2,x+2.32,.25+i*.28,z+1.76,.34,.15,.4);
    }
    for(const row of [-1,1]) {
      prop(0x9a6e68,x+.92,1.88,z+row*2.7,2.6,.15,.28);
      for(let i=0;i<4;i++) prop(i%2?0xe05a67:0x52aebc,x-0.07+i*.59,2.08,z+row*2.7,.31,.28,.23);
    }
    for (const side of [-1,1]) {
      prop(accent,x-2.99,1.64,z+side*2.12,.09,.87,1.03);
      prop(0x96d5dd,x-3.047,1.65,z+side*2.12,.026,.65,.79);
    }
    if (cityPlan) {
      for (const y of [4.3, 5.50]) for (const side of [-1, 1]) {
        prop(0xe9d9bd, x-3.055, y, z+side*1.41, .135, .86, 1.10);
        prop(0x58766e, x-3.137, y, z+side*1.41, .038, .66, .92);
        prop(0xe9d9bd, x-3.16, y-.33, z+side*1.41, .084, .09, 1.15);
      }
      prop(accent, x-3.218, 2.79, z, .315, .84, 3.47);
    }
    prop(0x644660,x+1.22,1.13,z+.88,.34,.27,.36);
    prop(0x82e3b9,x+1.02,1.18,z+.88,.035,.13,.23);
    sign(shop.name, shop.style.toUpperCase(), shop.id === 'cacau'?'#ffd575':'#92f6d5',x-(cityPlan ? 3.38 : 3.17),2.79,z,3.4,.78,-Math.PI/2);
    sign(shop.item, shop.cost + ' fichas', '#ffe082',x+2.72,1.85,z,2.9,.76,-Math.PI/2);
    const rig = createCastRig(cast,shop.id === 'cacau'?'adulta':'adulto',1.68,scene);
    rig.g.position.set(x+1.9,0,z-.49);
    rig.g.rotation.y = -Math.PI/2;
    actors.push(rig);
  }

  for (const park of parks) {
    const {x,z,w,d,grass,shade,paving} = park;
    prop(grass,x,.029,z,w,.057,d);
    for(let i=0;i<6;i++) prop(i%2?grass:shade,x-w/2+(i+.5)*w/6,.066,z,w/6,.01,d);
    prop(paving,x,.088,z,w,.041,2.6);
    prop(paving,x,.086,z,2.62,.041,d);
    prop(0xd68e76,x,.10,z,9.6,.044,6.26);
    prop(0xf1c38d,x,.127,z,4.2,.04,3.86,round);
    for(let i=-5;i<=5;i++) for(let j=-3;j<=3;j++) {
      if(Math.hypot(i*.9,j*.9)<2.4) continue;
      const px=x+i*.85,pz=z+j*.87;
      prop((i-j)%2?0xffd7a4:0xeab394,px,.131,pz,.814,.027,.824);
    }
    for(const side of [-1,1]) {
      prop(0xc98877,x,.175,z+side*(d/2-.21),w*.96,.27,.31);
      for(const corner of [-1,1]) {
        const px=x+corner*(w/2-.57),pz=z+side*(d/2-1.75);
        prop(0xeab597,px,.215,pz,1.2,.41,1.2,round);
        prop(0x69a864,px,.48,pz,.58,.44,.58,foliage);
      }
    }
    if (park.landmark === 'statue') {
      prop(paving,25.49,.053,77.2,4.32,.11,1.38);
      prop(0xd29f75,25.5,.046,71.37,1.45,.089,11.3);
    } else prop(paving,-40.05,.054,54,3.9,.1,1.4);
    for (const [tx,tz] of parkTrees) {
      prop(0x9a644a,x+tx,1.04,z+tz,.43,2.09,.43);
      prop(0x2a954d,x+tx,2.73,z+tz,1.51,1.53,1.38,foliage,.3);
      prop(0x73c65b,x+tx+.44,3.3,z+tz-.15,1.14,1.11,1.21,foliage,1);
      prop(0xc7dc70,x+tx-.47,2.8,z+tz-.29,.81,.91,.86,foliage,.7);
    }
    for (const [bx,bz] of parkBenches) {
      prop(0xffac60,x+bx,.57,z+bz,2,.15,.57);
      prop(0xe47558,x+bx,.84,z+bz+.235,2,.45,.10);
      for (const a of [-.69,.69]) prop(0x4e5380,x+bx+a,.27,z+bz,.12,.54,.48);
    }
    for (const [i, block] of parkBlocks.slice(-3).entries())
      prop([0x56b9b9,0xfa8267,0xefbe62][i],x+block.x,block.h/2,z+block.z,block.w,block.h,block.d);
    prop(0xffd071,x+3.15,.165,z+2.6,.69,.21,1.97);
    for (const side of [-1,1]) {
      prop(0xe56468,x+3.15+side*1.0,.91,z+2.6,.115,1.82,.14);
      prop(0x5eb2c6,x+3.15+side*1.35,1.61,z+2.6,.115,1.2,.12);
    }
    prop(0x5eb2c6,x+3.15,2.25,z+2.60,2.8,.14,.14);
    prop(0x625387,x+3.15,.88,z+2.60,.74,.14,.47);
    for (const side of [-1,1]) prop(0xfec261,x+3.15+side*.29,1.55,z+2.6,.052,1.3,.048);
    prop(0x99706c,x,.29,z,1.32,.54,1.19,round);
    if (park.landmark === 'statue') {
      prop(0xe2a776,x,.64,z,1.09,.11,.99,round);
      prop(0xd97743,x,.73,z,.95,1.02,1.0,pod,.16);
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        prop(0xf3aa51,x+Math.sin(a)*.42,1.46,z+Math.cos(a)*.43,.091,.65,.097,foliage,a);
      }
      prop(0x7a794c,x,2.19,z,.15,.28,.16,foliage);
      prop(0x89b86b,x+.26,2.11,z,.47,.15,.25,foliage,.49);
      sign('CACAU','ITABUNA CITY','#f8db9a',x,.47,z+1.22,1.05,.31,0);
    } else {
      prop(0x57bad4,x,.59,z,1.19,.094,1.06,round);
      prop(0xf5c99d,x,.7,z,.18,.27,.18,round);
      prop(0xf4d4ae,x,.87,z,.56,.12,.56,round);
      prop(0xa9eaff,x,.94,z,.44,.05,.43,round);
      prop(0xa7e6fb,x,1.09,z,.08,.34,.08,round);
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3;
        prop(0x90d1ec,x+Math.cos(a)*.53,.73,z+Math.sin(a)*.53,.058,.29,.058,round);
      }
    }
    for(let i=0;i<8;i++) prop(i%2?0xf4777c:0xffd765,x-5.5+i*1.52,.21,z+5.75,.31,.37,.33,foliage);
    for(const post of [-.98,.98]) prop(0x805e67,x-4.45+post,.69,z+4.79,.11,1.39,.11);
    sign(park.name,'PRAÇA PÚBLICA','#ffda84',x-4.45,1.37,z+4.86,2.85,.83,0);
    const model = park.landmark === 'statue' ? 'idosa' : 'idoso';
    const rig=createCastRig(cast,model,1.62,scene);
    rig.g.position.set(x+3.22,0,z-3.0);
    actors.push(rig);
  }

  for (const {color, geometry, matrices} of groups.values()) {
    const batch = new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.86}),matrices.length);
    matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));
    batch.castShadow = batch.receiveShadow = true;
    batch.computeBoundingSphere();
    scene.add(batch);
  }

  const createLobster = createLobsterModels();
  const lobsters = collectibles.map((spec) => {
    const { anchor, model, ring } = createLobster();
    anchor.position.fromArray(spec.at);
    anchor.visible = !collected.has(spec.id);
    anchor.userData.title=spec.name;
    scene.add(anchor);
    return { spec,anchor,model,ring };
  });

  function closest() {
    return player.pos.y < 1 && shops.find(({x,z})=>Math.hypot(player.pos.x-(x+.52),player.pos.z-z)<1.46);
  }

  return {
    closest,
    get balance() { return balance; },
    get ledger() { return ledger; },
    pay(amount,label='Trabalho') { return transact(amount,label); },
    spend(price,label) { return price>=0 && transact(-price,label); },
    showWallet(active) { hud.wallet(active ? balance : null,collected.size,collectibles.length); },
    update(dt, time, collecting) {
      for (const [i, lobster] of lobsters.entries()) {
        const {spec,anchor,model,ring}=lobster;
        if (!anchor.visible || anchor.position.distanceToSquared(player.pos)>39**2) continue;
        model.rotation.y=time*1.65+i*.45;
        model.position.y=.18+Math.sin(time*3.8+i)*.061;
        ring.material.opacity=.61+Math.sin(time*3.8+i)*.18;
        if (!collecting || anchor.position.distanceToSquared(player.pos) > .82**2) continue;

        collected.add(spec.id);
        anchor.visible = false;
        audio.cue('secret');
        hud.message(spec.name.toUpperCase() + ' · LAGOSTA ' + collected.size + '/' + collectibles.length);
        transact(spec.reward,spec.name);
      }
      for (const rig of actors)
        if (rig.g.position.distanceToSquared(player.pos) < 42 ** 2)
          animRig(rig,{mode:'free',spd:0,air:false,vy:0},dt);
    },
    offer(shop,serve) {
      return {
        label: `Comprar · ${shop.cost} fichas`,
        select() {
          if (balance < shop.cost) { hud.message('FICHAS INSUFICIENTES'); return; }
          if (shop.id === 'cacau') {
            if (player.hp >= player.mhp) { hud.message('VIDA CHEIA'); return; }
            player.hp = Math.min(player.mhp,player.hp+45);
          } else {
            player.fieldBoost = 10;
            restoreDash(player.dash);
          }
          transact(-shop.cost,shop.item);
          serve?.(orders.get(shop));
          audio.play('checkpoint');
          hud.message(shop.item.toUpperCase()+' · COMPRADO');
        },
        speaker:shop.name, role:shop.style,
        text:`${shop.item} · ${shop.effect}. Você tem ${balance} fichas.`,
      };
    },
  };
}
