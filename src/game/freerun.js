import * as T from 'three';
import {holdMeal} from './rig';
import {addCitySign} from './city-sign';

// Static traversal geometry is registered before Rapier builds the city.
export function prepareFreerun(layout){
  const parks=layout.cityPlan.blocks.filter(b=>b.kind!=='urban'&&b.name!=='Largo da Matriz');
  const bars=[],springs=[],facades=[],roofs=[];
  const solid=(x,z,w,d,h,base=0)=>layout.platforms.push({x,z,w,d,h,base,hidden:true,parkour:true,zone:0,surface:'metal'});
  for(const {x:cx,z} of parks){
    const x=cx-9;
    bars.push({x,z,y:3.34});
    for(const s of [-1,1])solid(x+s*1.93,z,.14,.14,3.52);
    springs.push({x,z:z-5,h:2.14});
    solid(x,z-5,2.45,2.45,2.14,1.89);
    // An open kiosk, with a real gap through the frame, not a teleport.
    const a=cx+7,b=z-6;
    if(cx>0&&cx<45&&z<35&&z>0)continue;
    facades.push({x:a,z:b});
    solid(a,b,6,.36,1);
    for(const side of [-1,1])solid(a+side*2.28,b,1.44,.36,4,1);
    solid(a,b,6,.36,4,3.36);
    solid(a,b+.6,6,1.78,4.22,4);
  }
  for(const b of layout.cityPlan.buildings){
    if(b.w<7||b.d<7||b.h<7||b.h>12||b.x<45||b.z<0)continue;
    if(layout.rails.some(r=>[r.start,r.end].some(([x,,z])=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2)))continue;
    roofs.push({x:b.x,z:b.z,w:b.w-.7,d:b.d-3.4,low:b.h+.05,high:b.h+2,axis:'z'});
  }
  layout.ramps=[...(layout.ramps||[]),...roofs];
  return {bars,springs,facades,roofs};
}

export function createFreerun({bars,springs,facades,roofs},{scene,player:p,controls,physics,hud,audio,style,layout,playerController}){
  const steel=0x253450,paint=0xffb62c,mint=0x40efcd;
  const group=new T.Group();scene.add(group);
  // Instance fixed props by shape and street sector. Keep the signs
  // separate because their textures are unique.
  const box=new T.BoxGeometry(),rail=new T.CylinderGeometry(.069,.069,3.9,12);
  const wedge=new T.CylinderGeometry(.07,1.59,.38,3,1,true,0,Math.PI/6);
  const paintMaterial=new T.MeshStandardMaterial({roughness:.68});
  const batches=new Map();
  function mesh(geo,c,x,y,z){
    const key=geo.id+':'+Math.floor(x/48)+','+Math.floor(z/48);
    if(!batches.has(key))batches.set(key,{geo,parts:[]});
    const m=new T.Object3D();
    m.position.set(x,y,z);
    batches.get(key).parts.push({m,c});
    return m;
  }
  function part(c,x,y,z,w,h,d){const m=mesh(box,c,x,y,z);m.scale.set(w,h,d);return m;}
  for(const {x,z,y} of bars){
    for(const s of [-1,1]){
      part(steel,x+s*1.93,y/2,z,.14,y,.14);
      part(paint,x+s*1.93,.4,z,.22,.8,.22);
      part(mint,x+s*1.93,y,z,.23,.28,.23);
    }
    mesh(rail,paint,x,y,z).rotation.z=Math.PI/2;
    for(const s of [-1,1])part(steel,x+s*.86,y,z,.49,.154,.154);
  }
  for(const {x,z,h} of springs){
    part(steel,x,1,z,.09,2,.09);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      mesh(wedge,i%2?0xff584e:0xffeee0,x,h-.1,z).rotation.y=a;
      const edge=part(i%2?0xff584e:0xffeee0,x+1.54*Math.sin(a+.262),h-.35,z+1.54*Math.cos(a+.262),.83,.19,.06);
      edge.rotation.y=a+.262;
    }
    part(mint,x,h+.14,z,.17,.1,.17);
  }
  for(const {x,z} of facades){
    part(0x296677,x,.5,z,6,1,.36);
    for(const s of [-1,1]){
      part(0x296677,x+s*2.28,2.5,z,1.44,3,.36);
      for(let k=0;k<8;k++)part(0x347f88,x+s*2.28,1.29+k*.25,z+.21,1.13,.13,.08);
      part(paint,x+s*1.56,2.18,z,.1,2.36,.54);
    }
    part(0xffedc7,x,1,z,3.4,.1,.55);
    part(steel,x,3.68,z,6,.64,.39);
    part(paint,x,4.11,z+.6,6,.22,1.78);
    addCitySign(group,{name:'Voa Cacau',detail:'PASSE PELA JANELA',at:[x,3.68,z+.21],width:3.9,height:.61,accent:'#6bfbd0'});
  }
  for(const {x,z,w,d,low,high} of roofs){
    const a=Math.atan2(high-low,d),y=(low+high)*.5;
    for(let i=0;i<12;i++){
      const offset=(i-5.5)*d/12;
      part(i%2?0xb44935:0xc75537,x,y-offset*Math.tan(a)-.05,z+offset,w,.11,d/12/Math.cos(a)+.016).rotation.x=a;
    }
    for(const side of [-1,1])part(paint,x+side*(w/2-.06),y,z,.13,.13,d/Math.cos(a)).rotation.x=a;
  }
  const color=new T.Color();
  for(const {geo,parts} of batches.values()){
    const batch=new T.InstancedMesh(geo,paintMaterial,parts.length);
    parts.forEach(({m,c},i)=>{
      m.updateMatrix();
      batch.setMatrixAt(i,m.matrix);
      batch.setColorAt(i,color.setHex(c));
    });
    batch.castShadow=batch.receiveShadow=true;
    batch.matrixAutoUpdate=false;
    batch.computeBoundingBox();
    batch.boundingSphere=batch.boundingBox.getBoundingSphere(new T.Sphere());
    group.add(batch);
  }
  batches.clear();
  const awnings=layout.cityPlan.landings.filter(a=>a.kind==='awning');
  let swing,cool=0;
  const next=new T.Vector3(),pivot=new T.Vector3();
  const reach=1.37;
  function detach(jump){
    const {w}=swing;
    swing=null;cool=.48;p.m.g.rotation.x=0;
    p.st='free';p.grounded=false;p.coy=0;p.jumps=1;p.jumpHeld=false;
    p.vel.set(0,jump?12:2,Math.sign(w||1)*Math.max(9,Math.abs(w)*2));
    p.yaw=w<0?Math.PI:0;p.gesture='swing';p.takeoff=.29;
    p.parkourTime=2;p.boostTime=.44;
    if(jump){audio.play('wallJump');style.award('balanço',45);}
  }
  function step(dt){
    cool=Math.max(0,cool-dt);
    if(swing){
      if(p.st!=='swing'){swing=null;p.m.g.rotation.x=0;return false;}
      const s=swing;
      s.w+=(-5.5*Math.sin(s.a)+controls.movement()[1]*4-s.w*.12)*dt;
      s.a+=s.w*dt;
      if(Math.abs(s.a)>1.32){s.a=Math.sign(s.a)*1.32;s.w*=-.84;}
      next.set(s.x,s.y-reach*Math.cos(s.a),s.z+reach*Math.sin(s.a));
      if(!physics.traversalClear(p,p.pos,next)){detach(false);return false;}
      p.pos.copy(next);p.yaw=s.yaw;
      return true;
    }
    if(p.st!=='free'&&p.st!=='slide')return false;
    const {x,y,z}=p.pos;
    if(!p.grounded&&!cool&&controls.held('interact')){
      const bar=bars.find(b=>Math.abs(x-b.x)<1.43&&Math.abs(z-b.z)<1.15&&Math.abs(y+reach-b.y)<.86);
      if(bar){
        swing={...bar,x,yaw:p.vel.z<0?Math.PI:0,a:Math.asin((z-bar.z)/reach),w:Math.sign(p.vel.z||1)*3.2};
        p.t=0;p.st='swing';p.vel.setScalar(0);p.lock=null;
        audio.play('wallGrab');hud.message('Balanço • pule para soltar');return true;
      }
    }
    if(p.grounded&&controls.held('jump')&&!cool){
      const over=a=>Math.abs(x-a.x)<(a.w||2.5)/2&&Math.abs(z-a.z)<(a.d||2.5)/2&&Math.abs(y-a.h)<.13;
      if(springs.some(over)||awnings.some(over)){
        playerController.launch([p.vel.x,21,p.vel.z]);p.gesture='spring';cool=.32;style.award('trampolim',30);
      }
    }
    if(p.grounded&&controls.held('slide')&&roofs.some(r=>Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2&&y>=r.low-.1&&y<=r.high+.12)){
      p.vel.z=Math.max(13,p.vel.z);p.boostTime=.32;p.parkourTime=1;
    }
    return false;
  }
  return {step,reset(){swing=null;cool=0;p.m.g.rotation.x=0;},
    press(action){if(!swing)return false;if(action==='jump'||action==='slide')detach(action==='jump');return true;},
    draw(){
      if(!swing)return;
      hud.objective({chapter:'Parkour • barra',title:'Balanço',hint:'Frente e trás para embalar • salto para lançar • deslizar para soltar',seconds:null,count:null,progress:null});
      const m=p.m;
      m.g.rotation.x=-swing.a;
      m.g.position.y=swing.y-reach*Math.cos(swing.a);
      m.g.position.z=swing.z+reach*Math.sin(swing.a);
      pivot.set(swing.x,swing.y,swing.z+.068*Math.cos(p.yaw));
      holdMeal(m,pivot,1,.24);
    }};
}
