import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function inRiver(x,z){
  return Math.abs(x)<137.5 && Math.abs(z-137)<5.9 && Math.abs(Math.abs(x)-24)>2;
}
export function swell(x,z,t){
  return .16+.049*Math.sin(x*1.6+z*.87-t*2.1)+.035*Math.sin(z*2-t*3+x*.62);
}

function fishingBoat(color){
  const pieces=[];
  function add(g,c,x,y,z,tilt=0){
    g.rotateZ(tilt).translate(x,y,z);
    const rgb=new T.Color(c), a=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3)rgb.toArray(a,i);
    g.setAttribute('color',new T.BufferAttribute(a,3));
    pieces.push(g);
  }
  const box=(c,x,y,z,w,h,d,r=0)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,r);
  const cream=0xffe7ad,wood=0x8a4435,navy=0x27213e;
  // Staggered planks taper at the prow and flare toward the gunwale.
  for(let i=0;i<18;i++){
    const x=(i-8.5)*.22, prow=Math.max(0,(i-11)/6), w=.82-.68*prow**1.6-.1*Math.max(0,3-i)/3;
    const lift=prow**2*.24;
    box(i%2?wood:0xb36238,x,.15+lift,0,.22,.1,2*w);
    for(const side of [-1,1]){
      box(navy,x,lift-.04,w*.82*side,.223,.26,.16);
      box(color,x,lift+.21,w*side,.223,.35,.12);
      box(cream,x,lift+.41,w*side,.223,.09,.15);
    }
  }
  for(const x of [-1.88,1.88,-1,.8])box(wood,x,x>1?.57:.31,0,.17,.17,x>1?.29:1.48);
  for(const z of [-.62,.62])for(const x of [-1.25,.23])box(navy,x,.98,z,.07,1.22,.07);
  for(let i=0;i<7;i++)box(i%2?cream:color,-.51,1.61,(i-3)*.25,1.94,.1,.25);
  box(navy,-2.09,.2,0,.38,.68,.48);
  box(cream,-2.09,.49,0,.4,.08,.5);
  box(navy,.71,.57,0,.43,.19,.91);
  box(cream,.71,.68,0,.43,.07,.92);
  box(navy,1.23,.66,0,.29,.78,.49);
  box(cream,1.16,1.04,0,.31,.091,.54);
  box(wood,1.08,1.08,0,.076,.064,.49);
  box(wood,.96,1.23,-.57,.07,1.93,.07);
  box(0xffb521,.58,1.95,-.57,.77,.39,.05);
  box(cream,.57,1.94,-.57,.29,.11,.057);
  add(new T.TorusGeometry(.22,.065,6,16),0xf85026,-.57,.77,.74);
  for(const x of [-.79,-.35])box(cream,x,.77,.74,.134,.11,.14);
  const hull=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,roughness:.75}));
  pieces.forEach(p=>p.dispose());
  hull.castShadow=hull.receiveShadow=true;
  return hull;
}

export function createRiver(scene,physics,fx){
  // Centre and half-extents used by the reflection pass, in world XZ.
  const bounds=scene.userData.riverBounds=new T.Vector4(0,137,137.5,5.9);
  const geo=new T.PlaneGeometry(2*bounds.z,2*bounds.w,440,22).rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  const colors=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  geo.setAttribute('color',colors);
  const surface=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.3}));
  scene.add(surface); surface.position.z=bounds.y;surface.receiveShadow=true;
  const boats=[-60,-14,18,52,-112,109].map((x,i)=>{
    const model=fishingBoat([0xd83941,0x2e71d9,0x169882,0xe64e29][i%4]);
    scene.add(model);
    model.position.set(x,.16,i%2?139:135);
    const solid=physics.solidBox([4.36,.72,1.8]);
    return {model,x,z:i%2?139:135,solid,probe:physics.chassis(1.8,.72,4.36,solid.handle)};
  });
  const shades=[0x125a91,0x127baa,0x159abe,0x38c9ce,0x96f4ed].map(c=>new T.Color(c));
  let time=0,frame=-1;
  function step(dt,p){
    time+=dt;
    if(Math.abs(p.pos.z-137)>65)return;
    for(const boat of boats){
      if(boat.occupied)continue;
      const {model,x,z,solid}=boat;
      const q=model.position;
      const drift=boat.yaw===undefined?Math.sin(time*.52+x):0;
      q.set(x+.52*drift,swell(x,z,time),z+(boat.yaw===undefined?.2*Math.cos(time*.7+x):0));
      model.rotation.set(.05*drift,(boat.yaw||0)+.03*drift,(swell(x+1,z,time)-swell(x-1,z,time))*.5);
      solid.set(q,model.rotation.y);
    }
    if(frame===Math.floor(time*24))return;
    frame=Math.floor(time*24);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),h=swell(x,z+137,time);
      const wake=p.swimming?Math.hypot(p.pos.x-x,p.pos.z-z-137):99;
      const ring=wake<2&&Math.cos(wake*10-time*9)>.78;
      pos.setY(i,h+(ring?.06:0));
      const band=ring||h>.235||Math.abs(z)>5.65?4:Math.floor((h-.074)*22);
      const c=shades[band];colors.setXYZ(i,c.r,c.g,c.b);
    }
    colors.needsUpdate=pos.needsUpdate=true;
  }
  function swim(dt,p,controls,yaw){
    const [x,z]=controls.movement(),s=Math.sin(yaw),c=Math.cos(yaw);
    const flow=1.6+.42*Math.cos(time+p.pos.z);
    p.vel.x+=(flow+4.5*(x*c-z*s)-p.vel.x)*(1-Math.exp(-5*dt));
    p.vel.z+=(-4.5*(x*s+z*c)-p.vel.z)*(1-Math.exp(-5*dt));
    // A damped float keeps the head above the crests while swimming.
    const target=swell(p.pos.x,p.pos.z-137,time)-.16;
    p.bobRate+=((target-p.bob)*68-p.bobRate*9)*dt;
    p.bob+=p.bobRate*dt;
    p.vel.y=0;
    physics.move(p,dt,1);
    p.yaw=Math.atan2(p.vel.x,p.vel.z);
    p.jumps=1;
    if(Math.floor(time*5)!==Math.floor((time-dt)*5))fx.burst(p.pos.x,.17,p.pos.z,2,fx.SM2);
  }
  step(0,{pos:{z:137}});
  return {step,swim,boats};
}
