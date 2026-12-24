import * as T from 'three';
import {animRig} from './rig';
import {cityGuide} from './planned-city';

export function createStreetCombat({scene,profile,player:p,physics,mission,hud,audio,fx,controls,playerController}){
  const data=profile.data;
  data.victories??=0;
  p.techniques=Number(data.victories>=3)+Number(data.victories>=8);
  const matos=mission.friend,home=new T.Vector3(...cityGuide);
  const offset=new T.Vector3();
  let allied=false,combo,cooldown=0;
  const stick=new T.Group();
  const add=(parent,c,x,y,z,w,h,d)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:c}));
    m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;
  };
  add(stick,0xb56c3b,0,-.19,0,.049,.62,.08);
  add(stick,0x60353b,0,-.08,0,.055,.19,.086);
  for(const y of [-.4,-.46])add(stick,0xffcc54,0,y,0,.055,.025,.089);
  p.m.hdR.add(stick);stick.visible=false;
  // Share one set of plank transforms and keep each crate breakable.
  const plank=new T.Object3D(),color=new T.Color();
  const template=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),15);
  template.castShadow=true;
  let index=0;
  function board(tint,x,y,z,w,h,d,roll=0){
    plank.position.set(x,y,z);
    plank.rotation.z=roll;
    plank.scale.set(w,h,d);
    plank.updateMatrix();
    template.setMatrixAt(index,plank.matrix);
    template.setColorAt(index++,color.setHex(tint));
  }
  board(0x774632,0,.4,0,.84,.8,.84);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++)board(i%2?0xbf7945:0xd58f51,0,.12+i*.19,s*.43,.85,.161,.06);
    board(0xffcd68,0,.4,s*.48,.1,1.07,.06,s*.79);
    for(const j of [-1,1])board(0x543342,s*.39,.4,j*.44,.079,.85,.08);
  }
  const crates=[[-9,31],[-30,-27],[28,18],[54,16],[-71,-2],[111,88],[34,86],[-17,27]].map(([x,z])=>{
    const g=template.clone();
    g.position.set(x,.12,z);
    scene.add(g);
    const solid=physics.solidBox([.9,.82,.92]);solid.set(g.position);
    return {g,solid,t:0};
  });
  const nearby=()=>crates.find(c=>c.g.visible&&c.g.position.distanceToSquared(p.pos)<3.7);
  function breakBox(c){
    c.g.visible=false;c.t=36;c.solid.set(c.g.position,0,false);
    const {x,y,z}=c.g.position;
    fx.burst(x,y+.44,z,18,fx.SM2);audio.play('breakGuard');
  }
  function dismiss(){
    allied=matos.joined=false;combo=null;
    matos.g.position.copy(home);matos.g.visible=true;
  }
  return {
    reset(){dismiss();stick.visible=false;p.club=0;cooldown=0;},
    invite(){
      if(allied){dismiss();return 'Matos voltou ao Centro.';}
      if(p.mounted||p.driving||p.swimming||p.pos.y>1)return 'Encontre Matos a pé na rua.';
      for(const sign of [-1,1]){
        offset.copy(p.pos);offset.x+=sign*1.8;
        if(!physics.freeToStand(offset)||!physics.unobstructed(p.pos,offset,.8))continue;
        allied=matos.joined=true;matos.g.position.copy(offset);
        return 'Matos chegou • ataque em dupla a cada 6 s';
      }
      return 'Procure um lugar com mais espaço.';
    },
    win(){
      data.victories++;
      if([3,8].includes(data.victories)){
        p.techniques++;
        const label=p.techniques===1?'Furacão • dois golpes leves e um forte':'Cometa • ataque durante corrida na parede';
        profile.message('Matos • Novo combo! '+label);
        hud.message(label);
      }
      profile.save();
    },
    pickup(){
      const c=nearby();
      if(!c||p.club||p.st!=='free')return false;
      breakBox(c);p.club=4;stick.visible=true;hud.message('Ripa de madeira • 4 golpes');return true;
    },
    hit(e){
      if(!allied||cooldown>0||combo||e.hp<=0||matos.g.position.distanceToSquared(e.pos)>20)return;
      cooldown=6;combo={e,t:0};
    },
    strike(a,yaw){
      const c=nearby();if(!c)return false;
      offset.subVectors(c.g.position,p.pos);
      if(!a.radial&&offset.x*Math.sin(yaw)+offset.z*Math.cos(yaw)<0)return false;
      breakBox(c);return true;
    },
    step(dt,outside){
      stick.visible=!!p.club&&!p.driving&&!p.mounted&&outside;
      for(const c of crates)if(!c.g.visible&&(c.t-=dt)<=0&&c.g.position.distanceToSquared(p.pos)>25){
        c.g.visible=true;c.solid.set(c.g.position);
      }
      if(!allied)return;
      const m=matos.g;
      m.visible=outside&&!p.driving&&!p.mounted&&!p.swimming;
      if(!m.visible){combo=null;return;}
      cooldown=Math.max(0,cooldown-dt);
      const goal=combo?combo.e.pos:p.pos;
      offset.subVectors(goal,m.position);offset.y=0;
      const d=offset.length();
      if(d>29||Math.abs(goal.y-m.position.y)>3){dismiss();return;}
      const speed=combo?12:Math.min(13,d*2);
      m.rotation.y=Math.atan2(offset.x,offset.z);
      const travel=Math.min(speed*dt,Math.max(0,d-(combo?1.45:2.2)));
      if(travel){
        offset.setLength(travel).add(m.position);
        if(physics.freeToStand(offset))m.position.copy(offset);
      }
      animRig(matos,{mode:'free',spd:travel/dt,air:false,vy:0,tw:1},dt);
      if(combo){
        combo.t+=dt;
        const {e,t}=combo;
        matos.sR.rotation.x=-1.72*Math.sin(Math.min(1,t/.55)*Math.PI);
        matos.torso.rotation.y=-.47*Math.sin(t*10);
        if(t>.27&&d<2.45&&e.active&&e.hp>0&&physics.unobstructed(m.position,e.pos,.9)){
          combo=null;playerController.assistHit(e,m.position);hud.message('CHICO + MATOS!');
        }else if(t>.65)combo=null;
      }
    },
    draw(){
      if(!p.club&&nearby()&&p.st==='free')hud.interact('ripa',controls.code('interact'),'Pegar');
      if(p.lock&&!p.lock.boss&&p.pos.distanceTo(p.lock.pos)<2.45&&(p.lock.stun>0||p.counter>0||p.lock.vulnerable>0))
        hud.interact('inimigo',controls.code('interact'),'Arremessar');
    }
  };
}
