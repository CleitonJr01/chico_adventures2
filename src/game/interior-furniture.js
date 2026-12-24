import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const wood=0x975033, oak=0xd18a50, honey=0xf6bc74, ink=0x302333,metal=0x38415a,
  cream=0xffedd2, paper=0xfff7ea, brass=0xf2ad42, mint=0x56cdc4,red=0xcc493d;
const block=new T.BoxGeometry(), soft=new RoundedBoxGeometry(1,1,1,1,.105);
const round=new T.CylinderGeometry(.5,.5,1,14).toNonIndexed();
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.83});

// Bake the small parts into a single draw per furnishing group.
export function furnitureBatch(){
  const positions=[],normals=[],colors=[],matrix=new T.Matrix4(),normal=new T.Matrix3();
  const v=new T.Vector3(),tone=new T.Color(),q=new T.Quaternion(),e=new T.Euler();
  function part(shape,x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
    matrix.makeRotationFromQuaternion(q.setFromEuler(e.set(rx,ry,rz))).scale(v.set(w,h,d)).setPosition(x,y,z);
    normal.getNormalMatrix(matrix);
    tone.setHex(c);
    const {position:p,normal:n}=shape.attributes;
    for(let i=0;i<(shape.index?.count??p.count);i++){
      const j=shape.index?shape.index.getX(i):i;
      v.fromBufferAttribute(p,j).applyMatrix4(matrix);
      positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(n,j).applyNormalMatrix(normal);
      normals.push(v.x,v.y,v.z);
      colors.push(tone.r,tone.g,tone.b);
    }
  }
  function finish(){
    const geometry=new T.BufferGeometry();
    for(const [name,values] of [['position',positions],['normal',normals],['color',colors]])
      geometry.setAttribute(name,new T.Float32BufferAttribute(values,3));
    const mesh=new T.Mesh(geometry,paint);
    mesh.receiveShadow=mesh.castShadow=true;
    return mesh;
  }
  return {box:part.bind(null,block),pad:part.bind(null,soft),disc:part.bind(null,round),finish};
}

export const meals={pizza:'pizza',cafe:'sandwich',market:'burger',mall:'burger',gym:'shake'};
export function makeMeal(type){
  const {box,pad,disc,finish}=furnitureBatch();
  if(type==='pizza'){
    // Triangular slice, point toward the diner.
    for(let i=0;i<8;i++){
      const w=.032+i*.033,z=.14-i*.04;
      box(0,-.016,z,w,.039,.042,oak);
      box(0,.01,z,w,.019,.042,0xffcd4a);
    }
    pad(0,.008,-.163,.29,.07,.057,0xc07131);
    for(const [x,z] of [[0,.05],[-.051,-.083],[.052,-.072]])disc(x,.024,z,.064,.012,.064,0xc52b25);
  }else if(type==='shake'){
    disc(0,0,0,.157,.225,.157,0x29b5aa);
    disc(0,.1,0,.18,.034,.18,paper);
    disc(0,-.028,0,.16,.044,.16,cream);
    disc(0,.171,0,.018,.14,.018,red,0,0,-.14);
  }else{
    const bun=type==='burger';
    for(const [y,h,width,c] of [[-.069,.04,.245,oak],[-.034,.038,.25,0x5a2921],[-.01,.018,.27,brass],[.011,.025,.246,red],[.032,.023,.27,0x65a93d],[.069,.061,.25,0xf1a44d]]){
      (bun?disc:pad)(0,y,0,width,h,bun?width:.17,c);
    }
    if(bun){
      disc(0,.101,0,.207,.023,.207,0xf1a44d);
      for(let i=0;i<7;i++)pad(.068*Math.cos(i*2),.114,.063*Math.sin(i*2),.019,.006,.01,cream);
    }
  }
  const mesh=finish();
  mesh.name=type;
  return mesh;
}

export function furnishInterior(batch,{kind,tier,half,accent,items,solid}){
  const {box,pad,disc}=batch;
  const sides=[-1,1], edge=half-1.32, home=kind==='home';
  const studio=['lan','studio','police','workshop','campus'].includes(kind);
  const fabric=home?[0x1c8689,0xad5167,0x524687,0x246e85,0x28546e,0x55305e][tier]:accent;
  function feet(x,z,w,d,y,c=wood){
    for(const a of sides)for(const b of sides)box(x+a*w/2,y/2,z+b*d/2,.105,y,.105,c);
  }
  function plant(x,y,z){
    disc(x,y+.16,z,.43,.32,.43,0xb45937);
    disc(x,y+.305,z,.47,.09,.47,oak);
    disc(x,y+.36,z,.405,.02,.405,ink);
    for(let i=0;i<7;i++){
      const a=i*2.4;
      pad(x+Math.sin(a)*.12,y+.57,z+Math.cos(a)*.12,.14,.49+i%3*.09,.09,i%2?0x358459:0x76b651,.42,a);
    }
  }
  function bed(x,clinic=false){
    const width=clinic?1.44:1.82,z=.48;
    const frame=clinic?metal:wood,cloth=clinic?mint:fabric;
    solid(x,0,z,width,.66,3.06);
    feet(x,z,width-.2,2.78,.25,frame);
    pad(x,.265,z,width,.22,3.06,frame);
    box(x,.377,z,width-.05,.04,3.01,clinic?paper:oak);
    pad(x,.84,-1.02,width+.04,1.44,.14,frame);
    for(const j of [-1,0,1]){
      pad(x+j*width*.31,.99,-.929,width*.29,.93,.102,clinic?mint:0xbd7954);
      disc(x+j*width*.31,1.11,-.871,.055,.022,.055,brass,Math.PI/2);
    }
    pad(x,.51,z,width-.08,.255,2.91,paper);
    pad(x,.672,-.47,width*.78,.165,.65,cream,-.1);
    pad(x,.733,-.56,width*.61,.07,.45,paper,-.1);
    pad(x,.614,.94,width-.045,.145,2.06,cloth);
    pad(x,.691,.012,width-.025,.083,.28,clinic?paper:0xffcd83);
    for(const a of sides){
      pad(x+a*(width/2-.033),.49,.95,.068,.37,2.04,cloth);
      box(x+a*(width/2-.174),.69,.98,.025,.012,1.66,cream);
    }
    for(const a of [1.49,1.58,1.72])box(x,.691,a,width-.1,.012,.038,cream);
    if(!clinic){
      const n=-1.74;
      solid(x,0,n,1,.8,.88);
      feet(x,n,.76,.67,.21);
      box(x,.44,n,.94,.59,.77,wood);
      pad(x,.768,n,1.04,.088,.89,oak);
      for(const y of [.302,.578]){
        pad(x,y,n+.405,.84,.24,.046,oak);
        disc(x,y,n+.456,.078,.07,.078,brass,Math.PI/2);
      }
      disc(x,.843,n,.34,.06,.34,metal);
      disc(x,1.067,n,.044,.46,.044,brass);
      disc(x,1.39,n,.53,.39,.53,0xffcc74);
      for(const y of [1.205,1.573])disc(x,y,n,.54,.035,.54,wood);
    }
  }
  function couch(x){
    solid(x,0,.48,1.54,.8,3.56);
    feet(x,.48,1.12,3.23,.23);
    pad(x,.334,.48,1.54,.368,3.55,0x8b3544);
    pad(x+.58,.91,.48,.38,1.24,3.48,0xa03946);
    for(const j of [-1,0,1]){
      pad(x-.16,.608,.48+j*1.02,1.17,.29,.994,0xe76552);
      pad(x+.369,1.103,.48+j*1.02,.27,.87,1.01,0xd95346,0,0,-.12);
    }
    for(const s of sides){
      pad(x,.742,.48+s*1.65,1.54,.63,.28,0xbf4246);
      pad(x+.083,1.046,.48+s*1.16,.265,.628,.61,s<0?brass:cream,.22*s,0,-.32);
    }
  }
  function monitor(x,z){
    pad(x,1.077,z,.59,.05,.4,metal);
    box(x,1.375,z,.114,.57,.108,ink);
    pad(x,1.824,z,1.43,.9,.109,ink);
    box(x,1.84,z+.06,1.32,.755,.022,0x21425d);
    for(let i=0;i<5;i++)box(x-.223+i%3*.07,2.11-i*.103,z+.075,.66-i%3*.15,.032,.009,[mint,brass,cream][i%3]);
    box(x+.54,1.414,z+.061,.041,.02,.01,mint);
    pad(x,1.091,z+.458,.97,.072,.302,metal);
    for(let i=-4;i<=4;i++)box(x+i*.097,1.134,z+.458,.073,.015,.192,0x9bbac7);
    pad(x+.611,1.123,z+.44,.144,.133,.231,ink);
  }
  function counter(z){
    solid(0,0,z,4.2,1.05,1.2);
    const food=meals[kind]&&kind!=='mall';
    box(0,.48,z,4,.94,1.09,home?wood:metal);
    box(0,.124,z,4.03,.114,1.12,ink);
    for(let j=-2;j<=2;j++){
      pad(j*.77,.542,z+.549,.713,.653,.056,food?red:home?oak:accent);
      box(j*.77,.744,z+.601,.286,.045,.06,brass);
    }
    pad(0,.988,z,4.26,.123,1.264,home?oak:cream);
    box(0,.901,z+.557,4.075,.05,.092,brass);
    if(studio || (home&&(items.includes(1)||tier>=3))){
      for(const a of sides)monitor(a*.81,z-.129);
    }else if(!home){
      pad(1.42,1.143,z,.69,.17,.49,ink);
      pad(1.42,1.386,z,.58,.37,.12,metal,-.19);
      box(1.42,1.395,z+.062,.476,.255,.025,mint,-.19);
      if(food)for(const x of [-1.85,-1.63,-1.41]){
        disc(x,1.253,z,.175,.41,.175,x===-1.63?brass:red);
        disc(x,1.49,z,.064,.088,.064,cream);
      }
    }else{
      plant(-1.55,1.05,z);
      for(let i=0;i<3;i++)pad(-.62,1.098+i*.093,z,.65,.082,.47,[mint,red,brass][i],0,i*.13);
    }
    if(home&&items.includes(4)){
      pad(1.72,1.24,z+.29,.5,.36,.253,ink);
      for(const [d,r,c] of [[.455,.278,metal],[.525,.208,ink],[.549,.128,0x459baf]])disc(1.72,1.24,z+d,r,.071,r,c,Math.PI/2);
    }
  }
  function shelf(x){
    const inward=-Math.sign(x);
    solid(x,0,.48,1.28,2.86,3.7);
    box(x-inward*.566,1.44,.48,.112,2.83,3.71,wood);
    for(const iz of [-1.31,2.27])box(x,1.42,iz,1.28,2.84,.114,oak);
    for(let j=0;j<4;j++){
      const y=.2+j*.884;
      box(x,y,.48,1.29,.112,3.72,oak);
      box(x+inward*.649,y,.48,.018,.068,3.73,honey);
      if(j===3)break;
      for(let k=0;k<7;k++){
        const z=-.98+k*.486,h=.47+.09*((j+k)%3),c=[0x398182,0xd95237,0xf5ad44,0x6875a0][(k+2*j)%4];
        if(kind==='market'||kind==='farm'||kind==='cafe'){
          disc(x+.26*inward,y+.255,z,.326,.399,.326,c);
          disc(x+.26*inward,y+.48,z,.308,.052,.308,brass);
          disc(x+.26*inward,y+.244,z,.33,.12,.33,cream);
        }else{
          box(x+.14*inward,y+.06+h/2,z,.71,h,.412,c);
          box(x+.50*inward,y+.06+h*.62,z,.018,.132,.23,cream);
          box(x+.14*inward,y+.065+h,z,.714,.018,.079,brass);
        }
      }
    }
  }
  function dining(x){
    solid(x,0,.48,1.57,.94,3.81);
    feet(x,.48,1.13,1.59,.84);
    pad(x,.865,.48,1.54,.115,1.95,oak);
    for(const s of sides){
      const z=.48+s*1.446;
      feet(x,z,.94,.57,.464);
      pad(x,.513,z,1.27,.205,.802,red);
      pad(x,1.027,z+s*.341,1.26,.953,.157,red);
      disc(x,.951,.48+s*.531,.582,.058,.582,cream);
      disc(x+.465,1.071,.48+s*.522,.185,.297,.185,mint);
    }
    disc(x,1.042,.48,.124,.256,.124,brass);
  }
  function backWall(){
    if(kind==='subway')return;
    const food=kind==='pizza'||kind==='cafe'||kind==='market';
    for(const s of sides){
      const x=s*(half-(home?1.35:1.63));
      if(home){
        // Framed dusk landscape above the desk.
        box(x,3.32,-6.29,1.29,1.65,.096,wood);
        box(x,3.32,-6.23,1.13,1.48,.04,cream);
        box(x,3.32,-6.2,.998,1.337,.04,s<0?0xf69162:0x66a5bd);
        disc(x-.18,3.65,-6.17,.348,.027,.348,0xffe8a1,Math.PI/2);
        for(const i of [-1,1])box(x+i*.15,3.07,-6.14,.59,.59,.024,i<0?0x2d5464:0x2f7779,0,0,.785);
        box(x,2.823,-6.107,.998,.351,.04,0x293f5d);
      }else if(food){
        box(x,3.17,-6.26,2.35,2.26,.174,honey);
        box(x,3.17,-6.16,2.13,2.06,.076,0x193b3d);
        disc(x,3.754,-6.105,.468,.044,.468,brass,Math.PI/2);
        for(let i=0;i<4;i++){
          box(x-.22,3.295-i*.274,-6.094,1.05-.23*(i%2),.052,.024,cream);
          box(x+.695,3.295-i*.274,-6.094,.297,.056,.024,brass);
        }
      }else if(kind==='clinic'){
        disc(x,3.31,-6.27,1.69,.104,1.69,paper,Math.PI/2);
        box(x,3.31,-6.18,.362,1.19,.085,red);
        box(x,3.31,-6.17,1.19,.362,.085,red);
      }else if(kind==='gym'){
        disc(x,4.881,-5.79,.052,1.84,.052,metal);
        disc(x,2.944,-5.79,.808,2.25,.808,red);
        for(const y of [1.97,3.901])disc(x,y,-5.79,.818,.184,.818,ink);
        solid(x,1.8,-5.79,.8,2.3,.8);
      }else{
        for(let i=0;i<5;i++){
          const h=1.08+Math.sin(i*2+s)*.77;
          pad(x+(i-2)*.33,3.32,-6.276,.139,h,.087,i%2?cream:brass);
        }
      }
    }
    if(food)for(let i=-9;i<=9;i++)pad(i*.634,4.826,-6.023,.637,.45,.883,i%2?cream:red,.18);
  }
  function workshop(x){
    solid(x,0,.48,1.34,2.88,3.7);
    for(const z of [-1.31,2.27])for(const s of sides)box(x+s*.583,1.44,z,.103,2.88,.12,metal);
    for(const y of [.18,1.481,2.781])box(x,y,.48,1.314,.125,3.74,brass);
    for(const y of [.821,2.12])for(const z of [-.696,.48,1.656]){
      disc(x,y,z,1.133,.71,1.133,ink,0,0,Math.PI/2);
      disc(x,y,z,.754,.745,.754,0xa5adb1,0,0,Math.PI/2);
      disc(x,y,z,.467,.778,.467,metal,0,0,Math.PI/2);
      disc(x,y,z,.207,.801,.207,brass,0,0,Math.PI/2);
    }
  }
  backWall();
  counter(kind==='subway'?-28:-3.6);
  if(home){
    bed(-edge);
    if(items.includes(0)||tier===0)couch(edge);
    else if(tier>=3)dining(edge);
    else shelf(edge);
    if(items.includes(2)){
      box(edge+.967,2.429,.48,.371,.26,.66,metal);
      box(edge+.833,2.429,.48,.111,1.52,2.53,ink);
      box(edge+.762,2.429,.48,.053,1.369,2.38,0x295878);
      for(let j=0;j<6;j++)box(edge+.721,2.08+j*.106,.48,.031,.071,1.49-j*.15,j%2?mint:brass);
      box(edge+.812,1.162,2.071,.607,.086,.597,wood);
      pad(edge+.731,1.617,2.071,.24,.815,.38,paper);
      box(edge+.601,1.694,2.071,.024,.416,.035,ink);
    }
    if(items.includes(3))for(const s of sides)box(s*(half-.164),4.82,0,.059,.065,12.67,s<0?0xe056b9:mint);
    if(tier>=4)for(const s of sides)for(const j of [2.27,4.25])box(s*j,2.67,6.25,1.86,4.36,.111,0x526f9d);
  }else for(const side of sides){
    const x=side*edge;
    if(kind==='workshop')workshop(x);
    else if(kind==='clinic')bed(x,true);
    else if(kind==='gym'){
      solid(x,0,.48,1.83,1.34,3.2);
      feet(x,.48,1.01,2.69,.54,metal);
      pad(x,.622,.48,1.082,.224,3.1,metal);
      for(const sign of sides){
        box(x+.55*sign,.697,-.46,.08,1.394,.095,metal);
        for(const n of [0,1])disc(x+sign*(.672+n*.107),1.399,-.46,.61,.097,.61,n?red:ink,0,0,Math.PI/2);
      }
      disc(x,1.399,-.46,.079,1.86,.079,cream,0,0,Math.PI/2);
    }else if(kind==='subway'){
      solid(x,0,.48,1.48,3.1,5.3);
      pad(x,1.611,.48,1.48,2.94,5.3,0xd39d42);
      for(const j of [-1,0,1]){
        pad(x,1.93,j*1.62+.48,1.53,1.12,1.36,ink);
        box(x,1.93,j*1.62+.48,1.56,.94,1.21,0x487394);
      }
    }else if(kind==='mall'&&side<0){
      solid(x,0,.48,1.4,1.05,3.74);
      pad(x,.51,.48,1.32,1,3.64,red);
      pad(x,.98,.48,1.4,.14,3.74,cream);
      for(const z of [-.71,1.7])disc(x,1.252,z,.244,.4,.244,mint);
    }else if(kind==='pizza'||kind==='cafe'||kind==='friend')dining(x);
    else shelf(x);
  }
  for(const s of sides){
    const x=s*(half-.88);
    plant(x,0,-4.88);
    solid(x,0,-4.88,.52,.67,.52);
  }
  if(meals[kind]){
    const mall=kind==='mall';
    const x=mall?-edge+.50:0,z=mall?.48:-3.169;
    disc(x,1.07,z,.51,.041,.51,metal);
    disc(x,1.096,z,.454,.019,.454,cream);
    return {x,z,y:1.11+(kind==='pizza'?.038:kind==='gym'?.115:.09),yaw:mall?-Math.PI/2:Math.PI};
  }
}

// Quilt rows follow the mattress at both edges. Only the middle rises over
// the sleeper, so a raised cover never exposes a hollow box at the sides.
export function createQuilt(){
  const rows=[0,.047,.096,.13,.19,.39,.63,.91,1.15,1.33,1.52,1.72,1.82];
  const columns=[-.89,-.73,-.58,-.46,-.28,0,.28,.46,.58,.73,.89];
  const meshGeo=new T.BufferGeometry(),colors=[],rowIndex=[],indices=[];
  const positions=new T.Float32BufferAttribute(new Float32Array(rows.length*columns.length*3),3);
  for(const [j,z] of rows.entries())for(const [i,x] of columns.entries()){
    const k=j*columns.length+i;
    rowIndex.push([x,z]);
    const c=new T.Color(j===1||j===2||j===10?0xffd395:0x327b86);
    colors.push(c.r,c.g,c.b);
    if(i&&j)indices.push(k-columns.length-1,k-1,k,k-columns.length-1,k,k-columns.length);
  }
  meshGeo.setIndex(indices);
  meshGeo.setAttribute('position',positions);
  meshGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const cloth=new T.Mesh(meshGeo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
  cloth.frustumCulled=false;
  cloth.visible=false;
  cloth.drape=(amount,breath)=>{
    cloth.visible=amount>0;
    if(!cloth.visible)return;
    rowIndex.forEach(([x,z],k)=>{
      const cross=1-T.MathUtils.smoothstep(Math.abs(x),.5,.888);
      const depth=1.95-(1.82-z)*(.24+.76*amount);
      const rise=T.MathUtils.smoothstep(amount,0,.13);
      const arch=(.47+.055*Math.exp(-50*(depth-1.15)**2)+.012*breath)*cross;
      positions.setXYZ(k,x,.708+rise*arch*(1-T.MathUtils.smoothstep(depth,1.27,1.91)),depth);
    });
    positions.needsUpdate=true;
    meshGeo.computeVertexNormals();
  };
  return cloth;
}
