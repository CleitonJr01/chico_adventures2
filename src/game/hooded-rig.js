import { Color } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// All uniforms share the townspeople's proportions and 13-joint skeleton.
const profiles = {
  lia: { body:'adulta', shirt:0x178995, pants:0x29375c, hair:0x3c2240, skin:0xd58d57, trim:0xffc64e },
  gunner: { body:'adulto', shirt:0x285182, pants:0x242443, hair:0x352335, skin:0xc97b4c, trim:0x53e4ff },
  guard: { body:'adulto', shirt:0x784341, pants:0x352842, hair:0x422739, skin:0x99503c, trim:0xffb84d },
  pursuer: { body:'adulto', shirt:0xaf2a4f, pants:0x392442, hair:0x602244, skin:0xf0a868, trim:0xff7964 },
};

export const uniformKinds=Object.keys(profiles);
export function createUniformSource(actors,kind) {
  const profile=profiles[kind];
  const root=clone(actors.get(profile.body));
  root.name=kind;
  const mesh=root.getObjectByProperty('isSkinnedMesh',true);
  mesh.name=kind+'_uniform';
  mesh.geometry=mesh.geometry.clone();
  const {position,color,skinIndex}=mesh.geometry.attributes;
  const paint=new Color();
  for(let i=0;i<position.count;i++){
    const bone=skinIndex.getX(i), y=position.getY(i);
    const red=color.getX(i),green=color.getY(i),blue=color.getZ(i);
    const head=bone===2;
    const skin=red>.5 && green>.25 && blue<.24;
    let pigment;
    if(skin) pigment=profile.skin;
    else if(head){
      if(red<.015 || position.getZ(i)>.148)continue;
      pigment=profile.hair;
    } else if(bone===0||bone>=7&&bone<=10) pigment=y<.093?0x261c37:profile.pants;
    else pigment=profile.shirt;
    paint.setHex(pigment);
    color.setXYZ(i,paint.r,paint.g,paint.b);
  }
  return root;
}

// Rigid pieces are merged into the skin by finishCharacter; no per-NPC accessory draws.
export function dressUniform(kind,{band,plaque,gem}) {
  const {trim,shirt}=profiles[kind];
  const ink=0x201831;
  const police=kind==='lia';
  for(const s of [-1,1]){
    const left=s>0;
    band(left?8:10,ink,s*.105,.012,.03,.074,.019,.097);
    band(left?4:6,ink,s*.197,.437,.009,.044,.045,.05,s*.28);
    band(left?4:6,trim,s*.194,.452,.008,.045,.011,.051,s*.28);
    plaque(left?3:5,trim,s*.157,.536,.05,.066,.018,.02,s*.26);
    gem(2,0xfff4ee,s*.054-.004,.791,.152,.006,.008,.003);
  }
  band(0,ink,0,.363,0,.127,.041,.093);
  plaque(0,trim,0,.365,.094,.045,.025,.007);
  gem(2,0x652837,0,.691,.136,.024,.005,.004);
  if(police){
    band(2,shirt,0,.922,-.009,.177,.098,.149);
    band(2,ink,0,.88,-.009,.18,.028,.153);
    band(2,0x2a4057,0,.869,.127,.148,.018,.089);
    plaque(2,trim,0,.92,.145,.043,.043,.017,Math.PI/4);
    for(const s of [-1,1]){
      gem(2,trim,s*.169,.704,.04,.012,.017,.009);
      plaque(1,ink,s*.059,.481,.088,.024,.202,.024,-s*.16);
    }
    plaque(1,trim,.062,.517,.104,.03,.03,.01,Math.PI/4);
    plaque(0,0x614150,-.076,.349,.084,.078,.074,.054);
    plaque(0,0xd98b55,-.076,.36,.115,.076,.018,.009);
    return;
  }
  // A numbered chest plate, experiment collar and temple implant link the three variants.
  band(1,ink,0,.594,.01,.098,.039,.085);
  band(1,trim,0,.598,.01,.101,.012,.088);
  for(const side of [-1,1]){
    plaque(1,ink,0,.48,.086*side,.19,.126,.032);
    plaque(1,shirt,0,.44,.104*side,.165,.014,.007);
    for(const offset of [-.054,0]){
      plaque(1,trim,offset*side,.493,.106*side,.039,.055,.006);
      plaque(1,ink,offset*side,.493,.111*side,.017,.033,.006);
    }
    plaque(1,trim,.054*side,.515,.106*side,.039,.012,.006);
    plaque(1,trim,.057*side,.49,.106*side,.012,.05,.006,-side*.31);
  }
  plaque(2,ink,-.156,.793,.035,.046,.092,.083);
  for(let j=0;j<3;j++)plaque(2,trim,-.181,.766+j*.022,.038,.008,.012,.05);
  for(const s of [-1,1])plaque(2,ink,.054*s,.822,.153,.055,.013,.01,s*.33);
  if(kind==='gunner'){
    plaque(2,ink,-.058,.777,.156,.093,.06,.016);
    plaque(2,trim,-.06,.777,.167,.062,.019,.008);
  }else if(kind==='guard'){
    for(const side of [-1,1])gem(side>0?3:5,ink,.155*side,.573,0,.091,.061,.084);
    band(2,shirt,0,.92,-.01,.178,.122,.158);
    band(2,ink,0,.867,-.01,.182,.037,.161);
  }else{
    band(2,shirt,0,.867,.004,.18,.048,.158);
    band(2,trim,0,.867,.004,.182,.014,.16);
  }
}
