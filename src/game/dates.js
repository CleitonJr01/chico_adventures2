import {Color,Vector3,Mesh,RingGeometry,MeshBasicMaterial} from 'three';
import {lerpAngle} from "../engine/math";
import {createCastRig,animRig} from './rig';
import {sheetGeometry} from './sheet-models';

export const matches=[
  {name:'Dani, 24',style:'resident',colors:[0xe23970,0x34304e,0xbb714c,0x27172a],height:1.68,
    bio:'Dançar forró e descobrir bandas novas.',hello:'Tá ouvindo a sanfona? Quero ver se você acompanha meu passo!',bye:'Na próxima eu te ensino a girar.'},
  {name:'Alex, 27',style:'curly',colors:[0x267e82,0xe5be91,0x884634,0x301b29],height:1.78,
    bio:'Fotografia de rua e viagens.',hello:'Essa luz tá linda pra foto. Vamos levar uma lembrança daqui?',bye:'Vou colocar essa foto no meu mural!'},
  {name:'Bia, 25',style:'band',colors:[0xffcd60,0x793254,0xe6a27a,0x85372a],height:1.72,
    bio:'Shows, vídeos e poses engraçadas.',hello:'Chico! Bora improvisar uma coreografia pra nossa foto?',bye:'A gente devia gravar um clipe juntos.'}
];
const plaza=[30,.12,13],dance=[31,.12,21],photo=[37,.12,10];
export function matchRig(cast,scene,match){
  const m=createCastRig(cast,'adulta',1,scene);
  const geo=sheetGeometry(match.style);
  const {color,_fabric}=geo.attributes;
  const palette=[null,...match.colors.map(c=>new Color(c))];
  for(let i=0;i<color.count;i++){
    const c=palette[_fabric.getX(i)];
    if(c)color.setXYZ(i,c.r,c.g,c.b);
  }
  m.g.getObjectByProperty('isSkinnedMesh',true).geometry=geo;
  m.g.scale.setScalar(match.height/geo.boundingBox.max.y);
  m.g.visible=false;
  m.date=true;
  m.style=match.style;
  return m;
}

export function createDates({scene,cast,player,profile,hud,mission,controls},capture){
  const zones=[dance,photo].map((at,i)=>{
    const ring=new Mesh(new RingGeometry(1.73,1.92,48),new MeshBasicMaterial({color:i?0x6eeaff:0xff77a8}));
    ring.rotation.x=-Math.PI/2;ring.position.fromArray(at);ring.position.y+=.035;
    ring.visible=false;scene.add(ring);return ring;
  });
  const rigs=matches.map(m=>matchRig(cast,scene,m));
  let farewell,match,rig,walking,stage,spot,beat,hits,last;
  const delta=new Vector3(),point=new Vector3();
  const near=at=>player.pos.distanceTo(point.fromArray(at))<2;
  const together=()=>player.pos.distanceTo(rig.g.position)<2.25;
  const target=()=>stage===0?plaza:stage===1?(near(photo)?photo:dance):spot;
  const cancel=()=>{
    player.datePartner=null;
    if(farewell){farewell.rig.g.visible=false;farewell=null;}
    if(rig)rig.g.visible=false;
    for(const ring of zones)ring.visible=false;
    match=rig=null;
  };
  const onBeat=()=>Math.abs(beat%1-.5)<2.5/11;
  return {
    get active(){return match?.name;},
    get target(){return match&&target();},
    invite(name){
      cancel();
      match=matches.find(m=>m.name===name);
      if(!match)return 'Perfil indisponível';
      rig=rigs[matches.indexOf(match)];
      rig.g.position.fromArray(plaza);
      zones.forEach((zone,i)=>{
        zone.scale.setScalar(1);
        zone.material.color.setHex(i?0x6eeaff:0xff77a8);
      });
      stage=hits=beat=walking=0;last=-1;
      profile.message(name+' • Te espero na praça do Centro!');
      return 'Encontro marcado • Praça do Centro';
    },
    cancel,
    interact(){
      if(!player.grounded||player.st!=='free')return false;
      if(!stage){
        if(!together())return false;
        stage=1;
        const speaker=match.name.split(',')[0],role='Praça do Centro';
        hud.dialog([{speaker,role,text:(profile.data.friends[match.name]?'Bom te ver de novo! ':'')+match.hello},
          {speaker,role,text:'Vamos até a pista ao sul ou pro cantinho das fotos a leste? Eu te sigo.'}]);
        return true;
      }
      if(!together()){hud.message('Espere por '+match.name.split(',')[0]+' na praça');return true;}
      if(stage===1){
        spot=near(photo)?photo:near(dance)?dance:null;
        if(!spot){hud.message('Vá até a pista ou o cantinho das fotos');return true;}
        stage=2;beat=0;return true;
      }
      if(!near(spot))return true;
      if(last===Math.floor(beat))return true;
      last=Math.floor(beat);
      if(!onBeat()){hud.message('Quase! Espere o próximo centro');return true;}
      hits++;
      if(hits<(spot===dance?3:2)){hud.message(spot===dance?'Belo passo!':'Agora outra pose!');return true;}
      const {name,bye}=match;
      const friends=profile.data.friends;
      friends[name]=(friends[name]||0)+1;
      profile.message(name+' • '+bye);
      for(const ring of zones)ring.visible=false;
      const result=capture(true,rig);
      const companion=rig;
      cancel();
      farewell={rig:companion,time:0};
      companion.g.visible=true;
      hud.message('Encontro concluído • '+result);
      return true;
    },
    step(dt){
      player.datePartner=null;
      if(farewell){
        farewell.time+=dt;
        if(farewell.time<2.4 && farewell.rig.g.position.distanceTo(player.pos)<2.5)
          player.datePartner=farewell.rig.g.position;
        if(farewell.time>2.4&&farewell.rig.g.position.distanceTo(player.pos)>12)cancel();
      }
      if(!match)return;
      const p=rig.g.position;
      delta.subVectors(player.pos,p);delta.y=0;
      const dist=delta.length();
      rig.g.rotation.y=Math.atan2(delta.x,delta.z);
      walking=0;
      if(stage&&dist>1.28&&player.pos.y<1&&player.pos.x>27&&player.pos.x<40&&player.pos.z>4&&player.pos.z<26){
        walking=Math.min(4,(dist-1.28)/dt);
        p.addScaledVector(delta,walking*dt/dist);
      }
      if(stage===2&&near(spot)&&together()){
        player.datePartner=p;
        if(player.st==='free'&&player.vel.lengthSq()<.25)
          player.yaw=lerpAngle(player.yaw,rig.g.rotation.y+Math.PI,1-Math.exp(-9*dt));
        beat+=dt*(spot===dance?.98:.69);
      }
    },
    draw(now,visible,dt){
      if(farewell&&visible){
        animRig(farewell.rig,{mode:'free',spd:0,air:false,vy:0,tw:1,greeting:farewell.time<2.4},dt);
      }
      if(!match)return;
      rig.g.visible=true;
      zones.forEach((ring,i)=>ring.visible=stage===1||stage===2&&spot===[dance,photo][i]);
      if(!visible)return;
      const ready=stage===2&&near(spot)&&together();
      animRig(rig,{mode:'free',spd:walking,air:false,vy:0,tw:1,greeting:!stage||ready&&onBeat()},dt);
      if(ready){
        const circle=zones[spot===dance?0:1];
        circle.material.color.setHex(onBeat()?0x76ff95:spot===dance?0xff77a8:0x6eeaff);
        circle.scale.setScalar(.85+.15*Math.sin(beat%1*Math.PI));
        const sway=Math.sin(beat*2*Math.PI);
        rig.torso.rotation.z=.22*sway;
        if(spot===dance){
          player.m.torso.rotation.z=-.19*sway;
          player.m.sL.rotation.z=1+.55*sway;
          player.m.sR.rotation.z=-1+.55*sway;
        }else player.m.sL.rotation.z=1.3+.25*sway;
      }
      const dest=target();
      mission.guideTo(dest,now);
      const label=!stage?'Cumprimentar':stage===1?(dest===dance?'Dançar':'Posar'):(spot===dance?'Marcar passo':'Fazer pose');
      const can=together()&&(!stage||near(dest));
      if(can)hud.interact(match.name,controls.code('interact'),label);
      else if(stage)hud.interact(null);
      const bar=Array.from({length:11},(_,i)=>i===Math.floor(beat%1*11)?'◆':'─');
      const meter=bar.slice(0,3).join('')+'['+bar.slice(3,8).join('')+']'+bar.slice(8).join('');
      hud.objective({chapter:'NerdMatch • '+match.name,title:!stage?'Praça do Centro':stage===1?'Escolha o passeio':label,
        hint:!stage?'Encontre seu par na praça':ready?meter+'  '+controls.code('interact').replace('Key','')+' no centro':
          stage===1?'Entre no círculo rosa para dançar ou azul para posar':'Voltem juntos ao ponto marcado',
        progress:stage===2?hits+'/'+(spot===dance?3:2):null,seconds:null,count:null});
    }
  };
}
