import { clone } from 'three/addons/utils/SkeletonUtils.js';

// Keep the 13-joint layout so the combat animations can use every uniform.
export const uniformKinds=['matos','besouro','gunner','guard','pursuer'];
// Widen the shoulder pivots along with the mesh to keep elbows and weapons aligned.
function fitBody(root,mesh,kind) {
  const arms=kind==='guard'?1.36:.85, legs=kind==='guard'?1.18:.84;
  mesh.skeleton.bones.forEach((joint,i)=>{
    if(i>=3) joint.position.x*=i>=7 && i<=10 ? legs : arms;
  });
  root.updateMatrixWorld(true);
  // SkeletonUtils clones can share the civil's inverse matrices.
  mesh.skeleton.boneInverses=[];
  mesh.skeleton.calculateInverses();

}

export function createUniformSource(actors,kind) {
  const root=clone(actors.get('adulto'));
  root.name=kind;
  const mesh=root.getObjectByProperty('isSkinnedMesh',true);
  mesh.name=kind+'_uniform';
  mesh.geometry=mesh.geometry.clone();
  if(kind==='guard' || kind==='pursuer')fitBody(root,mesh,kind);
  return root;
}
