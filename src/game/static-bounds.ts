import {Box3, InstancedMesh, Sphere} from 'three';

// Street tiles are wide and almost flat. Test the actual box for both the
// camera and the light instead of the loose sphere around the longest axis.
export function staticBounds(mesh:InstancedMesh, padding=0) {
  mesh.computeBoundingBox();
  const bounds=mesh.boundingBox!.expandByScalar(padding);
  const world=new Box3();
  mesh.boundingSphere ??= bounds.getBoundingSphere(new Sphere());
  mesh.intersectsFrustum=frustum=>frustum.intersectsBox(world.copy(bounds).applyMatrix4(mesh.matrixWorld));
  mesh.matrixAutoUpdate=false;
}
