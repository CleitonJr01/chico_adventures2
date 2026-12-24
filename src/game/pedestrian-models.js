import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BufferGeometry, Color, Float32BufferAttribute, TorusGeometry } from 'three';
import { finishCharacter } from './model-finish';
import { createCastRig } from './rig';

const cloth=[0xf07546,0x337c99,0x792d60,0xf7bb38,0x3a9776,0x6152bc,0xdc527b,0x89c8ed,0x317164,0xcb393b,0xeddbaf,0x485077];
const skin=[0x9c5037,0xf9b37e,0xb97046,0xffcb9e,0x794332,0xe59462];
const hair=[0x31243b,0x622f26,0x241c25,0xab5837,0xe2a052];
const offsets={adulto:0,adulta:52,idoso:43,idosa:17,menina:62,menino:31};
const ink=0x241f37, white=0xffefce;

// Measure each shirt directly on its rest mesh. The same seams then fit both
// shoulder widths, even when a body gets a different height or build.
function shirtSections(geometry){
  const {position,skinIndex,_fabric}=geometry.attributes;
  const rows=new Map();
  for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==1 || _fabric.getX(i)!==1)continue;
    const y=position.getY(i);
    if(!rows.has(y))rows.set(y,{y,x:0,z:0});
    const row=rows.get(y);
    row.x=Math.max(row.x,Math.abs(position.getX(i)));
    row.z=Math.max(row.z,Math.abs(position.getZ(i)));
  }
  return [...rows.values()].sort((a,b)=>a.y-b.y);
}

// Sew a strip between two angular boundaries on the elliptical shirt.
function panel(rows,low,high,left,right,offset,back){
  const pos=[],indices=[],columns=16;
  const levels=[low,...rows.map(r=>r.y).filter(y=>y>low && y<high),high];
  for(const [j,y] of levels.entries()){
    const k=rows.findIndex(r=>r.y>=y);
    const a=rows[k-1],b=rows[k],f=(y-a.y)/(b.y-a.y);
    const rx=a.x+f*(b.x-a.x)+offset,rz=a.z+f*(b.z-a.z)+offset;
    const t=(y-low)/(high-low);
    const start=left[0]+t*(left[1]-left[0]),end=right[0]+t*(right[1]-right[0]);
    for(let i=0;i<=columns;i++){
      const angle=start+(end-start)*i/columns+(back?Math.PI:0);
      pos.push(Math.sin(angle)*rx,y,Math.cos(angle)*rz);
      if(i && j){
        const v=j*(columns+1)+i;
        indices.push(v-columns-2,v-columns-1,v,v-columns-2,v,v-1);
      }
    }
  }
  const mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(pos,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function fitTemplate(geometry,kind,style){
  const {position,skinIndex,skinWeight,_fabric}=geometry.attributes;
  const skirt=['adulta','idosa','menina'].includes(kind);
  for(let i=0;i<position.count;i++){
    const bone=skinIndex.getX(i),y=position.getY(i),x=position.getX(i);
    const part=_fabric.getX(i);
    if(bone===2 && (part===4 || part===5) && y>.866 && [0,2,3,6].includes(style)){
      // Tuck the bun and top locks under the headwear.
      position.setY(i,.866+(y-.866)*.45);
    }
    if(part===5 && (style===4 || style===5)){
      position.setXYZ(i,x*.5,.88+(y-.96)*.45,position.getZ(i)*.45);
    }
    if(skirt && bone===0 && y<.33){
      const weight=Math.min(.99,(.33-y)*15);
      const left=Math.max(0,Math.min(1,.5+x/.082));
      const l=Math.round(255*weight*left),r=Math.round(255*weight)-l;
      skinIndex.setXYZ(i,0,7,9);
      skinWeight.setXYZ(i,(255-l-r)/255,l/255,r/255);
    }
  }
}

function outfit(style,rows,{band,plaque,gem,shape}){
  const accent=[0xffba32,0x353253,0xd34236,0x235672,0xe06643,0x35223f,0x387559,0x964631][style];
  const sew=(tint,low,high,left,right,offset=.004,back=false)=>
    shape(1,panel(rows,low,high,left,right,offset,back),tint,0,0,0);
  const pouch=(bone,tint,x,y,z,w,h,d,r)=>
    shape(bone,new RoundedBoxGeometry(w,h,d,1,r),tint,x,y,z);
  const straps=(tint,back=false)=>{
    for(const s of [-1,1])sew(tint,.383,.592,[s*.65-.13,s*.84-.15],[s*.65+.13,s*.84+.15],.005,back);
  };
  if(style===0){
    gem(2,accent,0,.91,0,.194,.111,.172);
    band(2,accent,0,.908,0,.194,.054,.172);
    band(2,ink,0,.887,.105,.164,.014,.136);
    plaque(2,white,0,.943,.168,.041,.041,.012,.7);
    gem(2,ink,0,1.022,0,.018,.009,.018);
    for(const y of [.463,.493])sew(white,y,y+.014,[-Math.PI,-Math.PI],[Math.PI,Math.PI]);
  }else if(style===1){
    shape(2,new TorusGeometry(.19,.017,10,36,Math.PI),ink,0,.785,0);
    for(const s of [-1,1]){
      gem(2,ink,s*.176,.771,.006,.055,.083,.061);
      gem(2,0x6ee9df,s*.215,.771,.006,.023,.052,.042);
    }
    sew(ink,.39,.592,[.53,-1.09],[.9,-.7]);
    sew(ink,.39,.592,[-.9,.7],[-.53,1.09],.004,true);
    pouch(1,accent,.031,.425,.099,.161,.084,.056,.018);
    plaque(1,0x6ee9df,.031,.44,.128,.126,.007,.005);
    plaque(1,white,-.018,.432,.132,.009,.016,.005);
  }else if(style===2){
    gem(2,white,0,.944,0,.193,.1,.165);
    band(2,white,0,.912,0,.187,.063,.163);
    band(2,accent,0,.89,0,.189,.012,.165);
    straps(white);
    straps(white,true);
    sew(accent,.354,.539,[-1.36,-1.36],[1.36,1.36],.01);
    sew(white,.398,.454,[-.54,-.54],[.54,.54],.014);
    sew(accent,.404,.444,[-.47,-.47],[.47,.47],.017);
    band(0,accent,0,.337,0,.135,.078,.101);
    band(0,white,0,.36,0,.136,.014,.103);
  }else if(style===3){
    band(2,0xe6ae52,0,.91,0,.234,.024,.214);
    gem(2,0xf3c875,0,.967,0,.182,.07,.166);
    band(2,0xf3c875,0,.947,0,.181,.07,.16);
    band(2,accent,0,.938,0,.185,.027,.164);
    plaque(2,ink,0,.79,.16,.063,.013,.012);
    for(const s of [-1,1]){
      gem(2,ink,s*.064,.789,.151,.061,.045,.016);
      plaque(2,0x8195b4,s*.064-.017,.802,.166,.012,.021,.004,-.6);
      plaque(2,ink,s*.142,.797,.079,.013,.012,.14);
    }
  }else if(style===4){
    for(const s of [-1,1])gem(2,0x542e32,s*.152,.945,-.034,.096,.091,.098);
    shape(1,new TorusGeometry(.103,.033,12,32).rotateX(Math.PI/2),accent,0,.591,0);
    sew(accent,.433,.59,[.22,.05],[.8,.64],.012);
    sew(white,.447,.461,[.205,.19],[.785,.77],.015);
  }else if(style===5){
    for(let i=-2;i<=2;i++)gem(2,ink,i*.067,.95-.015*i*i,0,.091,.11,.154);
    for(const s of [-1,1])gem(2,0xffc436,s*.162,.71,.026,.014,.024,.013);
    sew(accent,.376,.59,[-1.6,-1.6],[-.17,-.61]);
    sew(accent,.376,.59,[.17,.61],[1.6,1.6]);
    sew(accent,.376,.59,[-1.6,-1.6],[1.6,1.6],.005,true);
    for(const s of [-1,1])sew(white,.391,.578,[s*.2-.03,s*.59-.03],[s*.2+.03,s*.59+.03],.008);
  }else if(style===6){
    gem(2,accent,0,.919,0,.193,.126,.17);
    band(2,0x244839,0,.903,0,.199,.052,.175);
    gem(2,white,0,1.052,0,.042,.042,.042);
    pouch(1,accent,0,.48,-.12,.22,.209,.109,.034);
    pouch(1,0x244839,0,.45,-.169,.173,.088,.052,.014);
    straps(ink);
    for(const s of [-1,1])plaque(1,white,s*.089,.491,.075,.025,.019,.014);
  }else{
    sew(white,.405,.588,[-.17,-.62],[.17,.62]);
    sew(accent,.45,.582,[-.09,-.135],[.09,.135],.008);
    sew(ink,.369,.59,[-1.62,-1.62],[-.035,-.59]);
    sew(ink,.369,.59,[.035,.59],[1.62,1.62]);
    sew(ink,.369,.59,[-1.6,-1.6],[1.6,1.6],.005,true);
    for(const y of [.39,.423])gem(1,white,0,y,.094,.007,.007,.006);
    pouch(11,accent,.242,.265,.017,.079,.132,.211,.016);
    for(const z of [-.022,.056])plaque(11,ink,.224,.354,z,.018,.061,.015);
    plaque(11,ink,.224,.38,.017,.019,.016,.089);
    plaque(11,white,.283,.275,.017,.006,.022,.038);
  }
}

// Keep one set of vertex positions and bone weights per cut. Only the colour
// buffer is private to each walker, including walkers using the same outfit.
export function pedestrianFactory(cast,scene,heights){
  const templates=new Map(), counts=new Map();
  return kind=>{
    const n=counts.get(kind)??0;
    counts.set(kind,n+1);
    const variant=(n*29+offsets[kind])%96;
    const style=variant%8, key=kind+style;
    const rig=createCastRig(cast,kind,1,scene);
    const mesh=rig.g.getObjectByProperty('isSkinnedMesh',true);
    const base=mesh.geometry;
    if(!templates.has(key)){
      mesh.geometry=base.clone();
      fitTemplate(mesh.geometry,kind,style);
      const rows=shirtSections(base);
      finishCharacter(mesh,kind,tools=>outfit(style,rows,tools));
      templates.set(key,mesh.geometry);
    }
    const template=templates.get(key);
    const geo=new BufferGeometry();
    for(const [name,attr] of Object.entries(template.attributes))geo.setAttribute(name,name==='color'?attr.clone():attr);
    geo.setIndex(template.index);
    geo.boundingBox=template.boundingBox;
    geo.boundingSphere=template.boundingSphere;
    mesh.geometry=geo;
    const {color,_fabric}=geo.attributes;
    const top=new Color(cloth[Math.floor(variant/8)]), pants=new Color(cloth[(variant*5+3)%12]).multiplyScalar(.33);
    const tone=new Color(skin[(n+Math.floor(variant/8)+style*2)%skin.length]);
    const locks=new Color(kind.startsWith('idos')?0xb9b1b8:hair[variant%hair.length]);
    const dyes=[null,top,pants,tone,locks,locks];
    for(let i=0;i<base.attributes.position.count;i++){
      const dye=dyes[_fabric.getX(i)];
      if(dye)color.setXYZ(i,dye.r,dye.g,dye.b);
    }
    const h=heights[kind]*(1.04+(n*7%11)*.009)/base.boundingBox.max.y;
    rig.g.scale.set(h*(.87+(n*5%9)*.05),h,h);
    rig.g.userData.variant=kind+'-'+variant;
    rig.ph=n*2.38;
    return rig;
  };
}
