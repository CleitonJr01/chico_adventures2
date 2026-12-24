import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three';

export function createLobsterModels() {
  const shell = new THREE.IcosahedronGeometry(1, 0);
  const cube = new THREE.BoxGeometry();
  const palette = [0xc94240,0xf36742,0xff9b62,0xffc282,0x322943];
  const colors = palette.map((color,index)=>new THREE.MeshStandardMaterial({
    color, roughness:.67, emissive:index===4?0:color, emissiveIntensity:.11,
  }));
  const ringGeometry = new THREE.TorusGeometry(.46,.019,5,26).rotateX(-Math.PI/2);
  const ringMetal = new THREE.MeshBasicMaterial({color:0xffc981,transparent:true,opacity:.82});
  const stick = (g,color,from,to,width) => {
    const a=new THREE.Vector3(...from);
    const b=new THREE.Vector3(...to);
    const vector=b.clone().sub(a);
    const rod=new THREE.Mesh(cube,colors[color]);
    rod.position.copy(a).lerp(b,.5);
    rod.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP,vector.clone().normalize());
    rod.scale.set(width,vector.length(),width);
    g.add(rod);
  };
  function append(g,color,position,scale,rotation=0) {
    const mesh=new THREE.Mesh(shell,colors[color]);
    mesh.position.fromArray(position);
    mesh.scale.fromArray(scale);
    mesh.rotation.y=rotation;
    g.add(mesh);
  }
  function buildModel(){
    const model = new THREE.Group();

    append(model,1,[0,.24,.08],[.236,.188,.29]);
    for(let i=0;i<4;i++) append(model,i%2,[0,.229-i*.017,-.13-i*.107],[.207-i*.021,.135-i*.017,.122]);
    for(const side of [-1,1]) {
      append(model,1,[side*.097,.161,-.558],[.151,.039,.13],side*.47);
      stick(model,0,[side*.14,.24,.10],[side*.32,.245,.232],.075);
      append(model,2,[side*.36,.25,.29],[.125,.087,.139],side*.32);
      const cuff=[side*.37,.278,.35];
      stick(model,1,cuff,[side*.47,.312,.48],.083);
      stick(model,2,cuff,[side*.345,.316,.516],.073);
      for(let i=0;i<3;i++) {
        const z=-i*.12;
        stick(model,1,[side*.104,.20,z],[side*(.29-i*.012),.139,z-.08],.041);
      }
      append(model,4,[side*.116,.375,.259],[.04,.043,.037]);
      stick(model,3,[side*.06,.33,.247],[side*.19,.46,.41],.026);
      stick(model,3,[side*.19,.46,.41],[side*.276,.45,.524],.017);
    }
    // All pieces move together. Bake one geometry per finish and share
    // those buffers across pickups, keeping the animated ring separate.
    const merged=new THREE.Group();
    for(const material of colors){
      const pieces=model.children.filter(m=>m.material===material).map(m=>{
        m.updateMatrix();
        const geometry=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
        return geometry.applyMatrix4(m.matrix);
      });
      merged.add(new THREE.Mesh(mergeGeometries(pieces),material));
      for(const piece of pieces)piece.dispose();
    }
    return merged;
  }
  const template=buildModel();
  return ()=>{
    const anchor=new THREE.Group();
    const model=template.clone();
    anchor.add(model);
    const ring=new THREE.Mesh(ringGeometry,ringMetal.clone());
    ring.position.y=.025;
    anchor.add(ring);
    anchor.name='lagosta-de-itabuna';
    return { anchor, model, ring };
  };
}
