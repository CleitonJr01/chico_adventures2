import { Sphere, BufferGeometry, Color, Mesh, BoxGeometry, MeshStandardMaterial } from 'three';
import { createCastRig } from './rig';
import { sheetGeometry, outfits } from './sheet-models';

const wardrobe={
  adulto:['citizen','worker','vendor','delivery','tourist','ragged','curly','band'],
  adulta:['resident','curly','band','student','delivery','worker','tourist','citizen'],
  idoso:['elder','ragged','vendor','tourist','elder','worker','citizen','vendor'],
  idosa:['band','resident','curly','vendor','tourist','worker','band','citizen'],
  menino:['boy','citizen','worker','curly','boy','tourist','delivery','student'],
  menina:['student','band','curly','citizen','tourist','student','worker','delivery'],
};
const skins=[0xb46b4e,0xb16949,0x904d38,0xcf8257,0x8c4937,0xd49469,0x78402f];
const shirts=[0x94364a,0x685384,0x486d76,0xc57d40,0xa04775,0xcdbfc5,0x537f83,0xad5a3f];
const pants=[0x38304a,0x313551,0x553b4a,0x734452,0x453942];
const locks=[0x24182d,0x332033,0x402633,0x251b2b,0x572e28];

// Share positions, normals and joints across the crowd. Keep the reference
// palette on the first pass, then vary fabrics without repainting the ink.
export function pedestrianFactory(cast,scene,heights){
  const templates=new Map(),counts=new Map();
  return kind=>{
    const n=counts.get(kind)??0;
    counts.set(kind,n+1);
    const style=wardrobe[kind][n%8];
    const rig=createCastRig(cast,kind,1,scene,true);
    const mesh=rig.g.getObjectByProperty('isSkinnedMesh',true);
    if(!templates.has(style))templates.set(style,sheetGeometry(style));
    const template=templates.get(style),geo=new BufferGeometry();
    for(const [name,attr] of Object.entries(template.attributes))geo.setAttribute(name,name==='color'?attr.clone():attr);
    geo.boundingBox=template.boundingBox;
    geo.boundingSphere=template.boundingSphere;
    mesh.geometry=geo;
    // A conservative local envelope covers strides, falls and gestures.
    // Avoid CPU skinning to recompute bounds in each camera/shadow pass.
    mesh.boundingSphere=geo.boundingBox.getBoundingSphere(new Sphere());
    mesh.boundingSphere.radius+=geo.boundingBox.max.y*1.5;
    mesh.frustumCulled=true;
    const [shirt,pant]=outfits[style];
    const older=kind.startsWith('idos');
    const dyes=[null,new Color(n<8?shirt:shirts[(n+Math.floor(n/8))%shirts.length]),
      new Color(n<8?pant:pants[n%pants.length]),new Color(skins[n%skins.length]),
      new Color(older && style!=='ragged'?0xaba0ac:locks[n%locks.length])];
    const {color,_fabric}=geo.attributes;
    for(let i=0;i<color.count;i++){
      const dye=dyes[_fabric.getX(i)];
      if(dye)color.setXYZ(i,dye.r,dye.g,dye.b);
    }
    const h=heights[kind]*(1.04+(n*7%11)*.007)/geo.boundingBox.max.y;
    rig.g.scale.set(h*(.93+(n*5%9)*.023),h,h);
    rig.g.userData.variant=kind+'-'+n;
    rig.style=style;
    if(style==='elder'){
      rig.cane=new Mesh(new BoxGeometry(.025,.34,.025).translate(0,-.17,0),new MeshStandardMaterial({color:0x613a2b}));
      rig.cane.position.set(.008,-.018,.018);
      rig.hdR.add(rig.cane);
    }
    rig.ph=n*2.38;
    return rig;
  };
}
