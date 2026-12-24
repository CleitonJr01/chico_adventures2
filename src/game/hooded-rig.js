import { Color, CylinderGeometry, IcosahedronGeometry, SphereGeometry } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// Keep the 13-joint layout so the combat animations can use every uniform.
const profiles = {
  lia: { body:'adulta', shirt:0x178995, pants:0x29375c, hair:0x3c2240, skin:0xd58d57, trim:0xffc64e },
  gunner: { body:'adulto', shirt:0x30455d, pants:0x253347, hair:0x352335, skin:0xc97b4c, trim:0x53e4ff },
  guard: { body:'adulto', shirt:0x342939, pants:0x452838, hair:0x291c2c, skin:0xbb6142, trim:0xffb84d },
  pursuer: { body:'adulto', shirt:0xc71e43, pants:0x241d39, hair:0x602244, skin:0xf0a868, trim:0xff9953 },
};

export const uniformKinds=Object.keys(profiles);
// Widen the shoulder pivots along with the mesh to keep elbows and weapons aligned.
function fitBody(root,mesh,kind) {
  const big=kind==='guard';
  const arms=big?1.46:.8, legs=big?1.19:.78;
  const {position,skinIndex}=mesh.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const bone=skinIndex.getX(i), y=position.getY(i);
    if(bone===2) continue;
    const torso=bone===1;
    const width=torso ? (big?1.04+Math.min(1,(y-.35)/.21)*.43:.73) :
      bone===0 || (bone>=7 && bone<=10) ? legs : arms;
    position.setX(i,position.getX(i)*width);
    position.setZ(i,position.getZ(i)*(big ? (torso?1.32:1.16) : .84));
  }
  mesh.skeleton.bones.forEach((joint,i)=>{
    if(i>=3) joint.position.x*=i>=7 && i<=10 ? legs : arms;
  });
  root.updateMatrixWorld(true);
  // SkeletonUtils clones can share the civil's inverse matrices.
  mesh.skeleton.boneInverses=[];
  mesh.skeleton.calculateInverses();

}

export function createUniformSource(actors,kind) {
  const profile=profiles[kind];
  const root=clone(actors.get(profile.body));
  root.name=kind;
  const mesh=root.getObjectByProperty('isSkinnedMesh',true);
  mesh.name=kind+'_uniform';
  mesh.geometry=mesh.geometry.clone();
  if(kind==='guard' || kind==='pursuer')fitBody(root,mesh,kind);
  const {position,color,skinIndex}=mesh.geometry.attributes;
  const paint=new Color();
  for(let i=0;i<position.count;i++){
    const bone=skinIndex.getX(i), y=position.getY(i);
    const red=color.getX(i),green=color.getY(i),blue=color.getZ(i);
    const head=bone===2;
    const skin=red>.5 && green>.25 && blue<.24;
    let pigment;
    if(kind==='gunner' && head){
      if(y>.85)position.setY(i,.85+(y-.85)*.55);
      pigment=0x172235;
    } else if(kind==='guard' && head && y>.84 && !skin){
      position.setY(i,.84+(y-.84)*.47);
      pigment=profile.hair;
    } else if(kind==='guard' && bone>=3 && bone<=6) pigment=profile.skin;
    else if(kind==='gunner' && bone!==2 && skin) pigment=0x172235;
    else if(skin) pigment=profile.skin;
    else if(head){
      if(red<.015 || position.getZ(i)>.148)continue;
      pigment=profile.hair;
    } else if(bone===0||bone>=7&&bone<=10) pigment=y<.093?0x261c37:profile.pants;
    else pigment=profile.shirt;
    paint.setHex(pigment);
    color.setXYZ(i,paint.r,paint.g,paint.b);
  }
  if(kind!=='lia')mesh.geometry.computeVertexNormals();
  return root;
}

// Rigid pieces are merged into the skin by finishCharacter; no per-NPC accessory draws.
export function dressUniform(kind,tools) {
  if(kind==='guard')return dressGuard(tools);
  if(kind==='pursuer')return dressRunner(tools);
  if(kind==='gunner')return dressGunner(tools);
  const {band,plaque,gem}=tools;
  const {trim,shirt}=profiles[kind];
  const ink=0x201831;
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
}

const ink=0x191829, steel=0x526079, ivory=0xffebc6;
const sides=[-1,1];
function shell(width,height,depth,taper=1){
  return new CylinderGeometry(1,taper,height,10).scale(width,1,depth);
}
function facet(x,y,z){
  return new IcosahedronGeometry(1,1).scale(x,y,z);
}

function serial(plaque,bone,x,y,z,scale,color){
  for(const dx of [-1,0]){
    plaque(bone,color,x+dx*scale,y,z,.75*scale,scale,.004);
    plaque(bone,ink,x+dx*scale,y,z+.003,.33*scale,.6*scale,.004);
  }
  plaque(bone,color,x+scale,y+.4*scale,z,.75*scale,.21*scale,.004);
  plaque(bone,color,x+scale,y,z,.23*scale,.92*scale,.004,-.36);
}

function dressGuard({shape,band,plaque,gem}){
  const {skin,trim,hair,shirt}=profiles.guard;
  // A close crop, raised crest, heavy jaw and a split brow.
  band(2,hair,0,.875,0,.174,.078,.146);
  for(let i=0;i<5;i++)
    shape(2,facet(.051,.06,.064),i%2?0xc34325:0xf06b29,0,.917+.017*Math.sin(i*.9),.104-i*.055);
  shape(2,shell(.147,.103,.139,.83),hair,0,.665,.016);
  plaque(2,skin,0,.707,.153,.133,.032,.016);
  plaque(2,ink,0,.707,.164,.092,.016,.008);
  plaque(2,ivory,0,.71,.17,.068,.006,.004);
  for(const s of sides){
    const upper=s>0?3:5, fore=s>0?4:6, hand=s>0?11:12, shin=s>0?8:10;
    gem(2,ivory,s*.054-.004,.791,.152,.006,.008,.003);
    plaque(2,hair,s*.064,.821,.155,.091,.024,.014,s*.29);
    plaque(2,hair,s*.129,.729,.09,.038,.107,.066,-s*.2);
    gem(2,trim,s*.161,.715,.056,.016,.019,.012);
    // Twin chest panels over a tapered tank and bare, articulated arms.
    shape(1,facet(.113,.076,.069),0x463545,s*.092,.536,.085,s*.11);
    shape(upper,facet(.107,.093,.102),skin,s*.223,.574,.003,s*.25);
    shape(upper,facet(.086,.103,.082),skin,s*.248,.524,.03,s*.31);
    shape(fore,facet(.079,.093,.081),skin,s*.27,.463,.012,s*.29);
    band(upper,ink,s*.252,.508,.012,.092,.033,.099,s*.31);
    band(upper,trim,s*.252,.511,.012,.094,.01,.101,s*.31);
    plaque(1,0xb65424,s*.136,.516,.135,.051,.212,.028,-s*.16);
    plaque(1,trim,s*.139,.518,.152,.031,.21,.01,-s*.16);
    plaque(1,ink,s*.134,.49,.165,.058,.041,.015);
    plaque(1,steel,s*.134,.49,.174,.045,.012,.009);
    plaque(1,trim,s*.131,.503,-.116,.046,.211,.02,-s*.2);
    shape(fore,shell(.084,.081,.084,1.07),ink,s*.287,.422,.014,s*.23);
    band(fore,trim,s*.292,.407,.014,.092,.024,.092,s*.23);
    shape(hand,facet(.089,.085,.088),shirt,s*.308,.36,.023);
    for(let j=-1;j<=1;j++)plaque(hand,steel,s*.31+j*.037,.355,.1,.029,.04,.026);
    band(shin,ink,s*.125,.075,.02,.098,.119,.098);
    band(shin,0x956143,s*.125,.116,.02,.1,.026,.101);
    band(shin,ink,s*.125,.026,.036,.104,.05,.128);
    plaque(shin,steel,s*.125,.053,.131,.135,.046,.045);
  }
  plaque(2,skin,.075,.827,.166,.012,.046,.01,-.35);
  band(0,ink,0,.364,0,.155,.063,.121);
  plaque(0,trim,0,.361,.125,.091,.055,.016);
  plaque(0,ink,0,.361,.135,.076,.042,.009);
  serial(plaque,0,0,.361,.141,.023,trim);
  for(let i=0;i<3;i++)plaque(1,trim,0,.464+i*.022,.144,.074-i*.017,.011,.013);
}

function dressRunner({shape,band,plaque,gem}){
  const {shirt,trim}=profiles.pursuer;
  const wine=0x741435;
  // Hood around an inset mask. Its rim leaves the eyes uncovered.
  shape(2,new SphereGeometry(1,12,8).scale(.212,.225,.185),wine,0,.808,-.04);
  shape(2,shell(.184,.069,.169,1.09),shirt,0,.893,.019);
  shape(2,facet(.192,.124,.164),shirt,0,.932,-.009);
  shape(2,shell(.159,.107,.129,.78),ink,0,.692,.05);
  band(1,wine,0,.599,.005,.149,.068,.13);
  band(1,shirt,0,.604,.01,.153,.033,.134,-.1);
  for(const s of sides){
    const fore=s>0?4:6, shin=s>0?8:10, thigh=s>0?7:9;
    shape(2,facet(.045,.139,.083),shirt,s*.162,.79,.077,-s*.13);
    plaque(2,ink,s*.059,.818,.154,.066,.015,.01,s*.31);
    gem(2,ivory,s*.054-.004,.791,.152,.006,.008,.003);
    plaque(2,trim,s*.027,.705,.18,.059,.011,.009,s*.42);
    plaque(1,ivory,s*.058,.525,.089,.066,.016,.012,s*.54);
    plaque(1,wine,s*.07,.446,.078,.033,.105,.016,-s*.4);
    band(fore,ink,s*.156,.439,.009,.05,.086,.05,s*.28);
    for(let j=0;j<2;j++)band(fore,trim,s*(.161-j*.006),.418+j*.023,.009,.052,.01,.053,s*.28);
    band(thigh,wine,s*.073,.247,0,.062,.032,.061);
    plaque(thigh,shirt,s*.107,.263,.046,.016,.134,.016,s*.13);
    plaque(shin,ink,s*.083,.179,.062,.067,.06,.019);
    band(shin,shirt,s*.082,.064,.012,.061,.063,.075);
    band(shin,ivory,s*.082,.017,.029,.063,.029,.099);
    plaque(shin,trim,s*.083,.051,.103,.074,.023,.029);
    for(let j=0;j<2;j++)plaque(shin,ivory,s*.083,.07+j*.015,.084,.053,.007,.009,s*.16);
  }
  // Scarf tails and diagonal sling read from behind during pursuit.
  for(const s of sides)
    shape(1,shell(.041,.309,.012,.53).rotateX(.81),s>0?shirt:wine,s*.083,.476,-.197,s*.47);
  plaque(1,ink,0,.49,.096,.038,.254,.015,-.68);
  plaque(1,steel,.032,.526,.107,.049,.033,.009,-.68);
  plaque(1,ink,0,.462,-.081,.137,.054,.008);
  for(let i=-1;i<=1;i++)plaque(1,ivory,i*.03,.462,-.089,.014,.035,.005,-.4);
  band(0,ink,0,.366,0,.102,.037,.081);
  plaque(0,trim,-.052,.37,.081,.052,.028,.008);
}

function dressGunner({shape,band,plaque,gem}){
  const {trim,shirt}=profiles.gunner;
  const navy=0x182338, slate=0x415871, webbing=0x807055;
  // Sidearm follows the palm in the same skinned draw as the uniform.
  plaque(12,ink,-.207,.344,-.035,.048,.059,.147);
  plaque(12,navy,-.207,.309,.035,.067,.252,.077);
  plaque(12,steel,-.207,.307,.061,.072,.221,.038);
  plaque(12,ink,-.207,.273,.088,.033,.061,.019);
  band(12,ink,-.207,.183,.044,.032,.071,.032);
  band(12,0xff9f39,-.207,.163,.044,.034,.016,.034);
  for(const s of sides)plaque(12,trim,-.207+s*.037,.299,.055,.004,.064,.009);
  // Ballistic helmet, paired lenses, respirator and radio headset.
  shape(2,new SphereGeometry(1,12,6,0,Math.PI*2,0,Math.PI/2).scale(.2,.156,.188),slate,0,.857,0);
  band(2,navy,0,.859,0,.205,.049,.192);
  plaque(2,shirt,0,.857,.168,.333,.026,.088);
  plaque(2,ink,0,.915,.181,.074,.074,.031);
  plaque(2,steel,0,.915,.201,.049,.05,.012);
  shape(2,shell(.162,.127,.142,.83),navy,0,.7,.028);
  shape(2,facet(.082,.063,.052),steel,0,.7,.152);
  for(let i=-1;i<=1;i++)plaque(2,ink,i*.024,.693,.201,.012,.045,.01);
  for(const s of sides){
    const fore=s>0?4:6, arm=s>0?3:5, thigh=s>0?7:9, shin=s>0?8:10;
    plaque(2,ink,s*.075,.791,.155,.155,.093,.045,s*.08);
    plaque(2,0x127399,s*.075,.791,.181,.123,.065,.012,s*.08);
    plaque(2,trim,s*.075,.801,.19,.116,.029,.006,s*.08);
    plaque(2,ivory,s*.075-.026,.804,.195,.012,.036,.003,-.4);
    plaque(2,navy,s*.18,.766,.006,.065,.119,.104);
    plaque(2,slate,s*.217,.766,.006,.016,.083,.069);
    plaque(1,webbing,s*.091,.548,.094,.045,.117,.039,s*.14);
    plaque(1,navy,s*.09,.542,.122,.055,.029,.018);
    plaque(arm,navy,s*.159,.558,.054,.073,.061,.029,s*.21);
    plaque(arm,trim,s*.159,.56,.072,.047,.014,.006,s*.21);
    band(fore,navy,s*.196,.428,.012,.057,.052,.056,s*.24);
    band(thigh,ink,s*.091,.257,0,.081,.041,.076);
    plaque(thigh,slate,s*.148,.266,.017,.054,.097,.093);
    plaque(thigh,webbing,s*.15,.29,.068,.053,.022,.01);
    plaque(shin,ink,s*.104,.181,.068,.102,.081,.034);
    plaque(shin,steel,s*.104,.18,.089,.071,.055,.018);
    band(shin,navy,s*.105,.065,.018,.081,.083,.097);
    band(shin,ink,s*.105,.015,.034,.082,.026,.107);
  }
  plaque(1,navy,0,.47,0,.257,.173,.207);
  plaque(1,slate,0,.513,.11,.148,.049,.013);
  plaque(1,ink,0,.514,.119,.121,.045,.006);
  serial(plaque,1,0,.514,.124,.032,trim);
  for(let i=-1;i<=1;i++){
    plaque(1,shirt,i*.078,.433,.117,.069,.094,.049);
    plaque(1,slate,i*.078,.456,.146,.071,.029,.013);
    plaque(1,webbing,i*.078,.429,.146,.019,.038,.009);
    plaque(1,steel,0,.457+i*.041,-.137,.179,.015,.011);
  }
  plaque(1,navy,0,.47,-.106,.221,.199,.056);
  plaque(1,ink,.122,.565,-.091,.06,.094,.048);
  band(1,ink,.124,.655,-.092,.007,.129,.007);
  band(0,ink,0,.362,0,.139,.046,.095);
  plaque(0,webbing,0,.362,.098,.057,.033,.015);
}
