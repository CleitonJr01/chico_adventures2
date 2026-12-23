import * as T from 'three';
import {dressUniform, uniformKinds} from './hooded-rig.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Blend only neighbouring facets of the same joint. Preserve creases, seams and silhouettes.
function polish(geometry) {
  const {position:p, normal:n, skinIndex:j}=geometry.attributes;
  const buckets=new Map();
  const original=n.clone();
  for(let i=0;i<p.count;i++){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*10000)).join('/')+'/'+j.getX(i);
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(i);
  }
  const a=new T.Vector3(),b=new T.Vector3(),sum=new T.Vector3();
  for(const group of buckets.values()){
    if(group.length<2)continue;
    for(const i of group){
      a.fromBufferAttribute(original,i);
      sum.set(0,0,0);
      for(const k of group){
        b.fromBufferAttribute(original,k);
        if(a.dot(b)>.52)sum.add(b);
      }
      a.lerp(sum.normalize(),.76).normalize();
      n.setXYZ(i,a.x,a.y,a.z);
    }
  }
}

// Bake trim into the existing skinned draw, once per source, before cloning pedestrians.
export function finishCharacter(mesh,kind) {
  const geometry=mesh.geometry;
  polish(geometry);
  const add=[];
  const cream=0xffefcc, ink=0x211933, gold=0xffc43b, rose=0xd83447;
  function shape(bone,geo,color,x,y,z,angle=0) {
    geo.rotateZ(angle).translate(x,y,z);
    add.push({bone,geo,tint:new T.Color(color)});
  }
  function plaque(bone,color,x,y,z,w,h,d,angle=0) {
    shape(bone,new T.BoxGeometry(w,h,d),color,x,y,z,angle);
  }
  function gem(bone,color,x,y,z,w,h,d){
    shape(bone,new T.SphereGeometry(1,8,5).scale(w,h,d),color,x,y,z);
  }
  function band(bone,color,x,y,z,w,h,d,angle=0) {
    shape(bone,new T.CylinderGeometry(1,1,h,12).scale(w,1,d),color,x,y,z,angle);
  }
  const hero=kind==='chico', boss=kind==='levi';
  const civil=['menino','menina','adulto','adulta','idoso','idosa'].includes(kind);
  if(uniformKinds.includes(kind))dressUniform(kind,{band,plaque,gem});
  else if(hero||boss){
    for(const s of [-1,1]){
      const leg=s>0?8:10,arm=s>0?4:6;
      const x=s*(hero?.15:.133);
      const trim=hero?0x84749c:0x624543;
      band(leg,ink,x,.017,.03,.108,.032,.121);
      band(leg,trim,x,.034,.03,.108,.009,.12);
      for(let k=0;k<3;k++)plaque(leg,hero?0xbaafc5:0x786865,x,.068+k*.012,.131-k*.012,.077,.007,.009,s*.045);
      band(arm,hero?cream:0x6f1f36,s*.202,hero?.368:.395,0,.054,.032,.052,s*.36);
      band(arm,hero?0x72608d:gold,s*.207,hero?.358:.389,.001,.055,.009,.054,s*.36);
      if(hero){
        gem(s>0?11:12,0xf5ad21,s*.196,.327,.043,.022,.03,.019);
        plaque(1,0x53415b,s*.062,.397,.082,.04,.036,.012);
        plaque(1,gold,s*.062,.399,.09,.029,.019,.007);
        plaque(1,ink,s*.062,.399,.095,.016,.008,.003);
        // Glints stay on the glasses when the head tilts.
        plaque(2,0xfffbf4,s*.112+.023,.805,.177,.009,.048,.003,-.48);
      }else{
        gem(1,gold,s*.071,.421,.108,.009,.009,.005);
        gem(2,gold,s*.157,.737,.038,.012,.016,.009);
        plaque(2,0xffebd1,s*.066+.018,.814,.162,.005,.023,.002,-.52);
      }
    }
    if(hero){
      gem(1,0xff4343,0,.551,.119,.022,.025,.018);
      for(const y of [.438,.472,.5])gem(1,ink,0,y,.082,.007,.007,.005);
      shape(1,new RoundedBoxGeometry(.184,.136,.054,2,.019),0x453560,0,.446,-.16);
      plaque(1,0xb79270,0,.481,-.188,.156,.009,.004);
      plaque(1,gold,.057,.467,-.192,.009,.028,.006);
      gem(1,0xffcd38,-.025,.435,-.19,.033,.032,.005);
      for(const s of [-1,1])plaque(1,ink,-.025+s*.013,.439,-.196,.022,.014,.003);
    }else{
      gem(1,gold,0,.503,.118,.031,.032,.01);
      gem(1,0x9e163c,0,.503,.129,.018,.019,.006);
      plaque(1,rose,.095,.528,.101,.055,.02,.01,.23);
      for(const y of [.44,.477])gem(1,gold,0,y,.114,.008,.008,.004);
    }
  } else if(civil){
    const accent=kind==='adulto'?0x9be0c2:0xffdeb2;
    if(kind!=='menino'){
      for(const s of [-1,1]){
        gem(2,0xfffaf4,s*.054-.004,.791,.152,.006,.008,.003);
        gem(2,0xe48d5c,s*.093,.732,.118,.018,.008,.004);
      }
      gem(2,0x873f41,0,.688,.136,.027,.006,.004);
    }
    for(const s of [-1,1]){
      band(s>0?8:10,0x272337,s*.105,.014,.029,.074,.018,.096);
      band(s>0?4:6,accent,s*.202,.435,.008,.046,.014,.049,s*.22);
    }
    if(kind==='adulta'||kind==='menina'){
      for(const s of [-1,1])gem(2,gold,s*.167,.703,.045,.014,.025,.012);
      band(0,accent,0,.369,0,.121,.02,.093);
      gem(1,gold,0,.529,.092,.015,.018,.007);
    }else{
      plaque(1,accent,.068,.504,.082,.056,.011,.012);
      for(const y of [.458,.499,.542])gem(1,cream,0,y,.092,.006,.006,.004);
    }
  } else if(['dora','nox'].includes(kind)){
    for(const s of [-1,1]){
      gem(2,cream,s*.044,.762,.115,.004,.005,.002);
      band(s>0?4:6,ink,s*.201,.439,0,.048,.022,.049,s*.2);
      band(s>0?8:10,ink,s*.107,.012,.029,.077,.017,.114);
    }
    gem(2,0x632f32,0,.693,.112,.025,.006,.003);
    band(0,0x333147,0,.37,0,.14,.036,.1);
    plaque(0,gold,0,.373,.103,.055,.027,.006);
  }
  if(!add.length)return;
  const count=geometry.attributes.position.count;
  const size=count+add.reduce((n,a)=>n+a.geo.attributes.position.count,0);
  // Repack the two GLB skin formats without quantising weights or modifying skeletons.
  const index=geometry.index?Array.from(geometry.index.array):Array.from({length:count},(_,i)=>i);
  for(const [key,attr] of Object.entries(geometry.attributes)){
    const next=new T.BufferAttribute(new attr.array.constructor(size*attr.itemSize),attr.itemSize,attr.normalized);
    next.array.set(attr.array);
    geometry.setAttribute(key,next);
  }
  const {position,normal,color,skinIndex,skinWeight}=geometry.attributes;
  let offset=count;
  for(const {geo,bone,tint} of add){
    const n=geo.attributes.position.count;
    for(let i=0;i<n;i++){
      position.copyAt(offset+i,geo.attributes.position,i);
      normal.copyAt(offset+i,geo.attributes.normal,i);
      color.setXYZW(offset+i,tint.r,tint.g,tint.b,1);
      skinIndex.setX(offset+i,bone);
      skinWeight.setX(offset+i,1);
    }
    for(let j=0;j<(geo.index?.count??n);j++)index.push(offset+(geo.index?.getX(j)??j));
    offset+=n;
    geo.dispose();
  }
  geometry.setIndex(index);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}
