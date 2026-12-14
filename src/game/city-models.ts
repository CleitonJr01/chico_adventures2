import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

type ModelName = 'casa' | 'comercio' | 'predio' | 'calcada';
type Size = readonly [number, number, number];
type Part = { geometry:THREE.BufferGeometry; material:THREE.Material|THREE.Material[]; local:THREE.Matrix4; matrices:THREE.Matrix4[] };
type Asset = { size:THREE.Vector3; origin:THREE.Vector3; parts:Part[] };

const models = import.meta.glob<string>('../assets/urban/*.glb', { query:'?url', import:'default', eager:true });

export async function prepareCityModels() {
  const assets = new Map<ModelName,Asset>();
  const loader = new GLTFLoader();
  await Promise.all((['casa','comercio','predio','calcada'] as const).map(async name=>{
    const url=models[`../assets/urban/${name}.glb`];
    if(!url)return;
    try {
      const {scene}=await loader.loadAsync(url);
      scene.updateMatrixWorld(true);
      const bound=new THREE.Box3().setFromObject(scene);
      const size=bound.getSize(new THREE.Vector3());
      if(![size.x,size.y,size.z].every(value=>Number.isFinite(value)&&value>.001)) return;
      const origin=bound.getCenter(new THREE.Vector3());
      origin.y=bound.min.y;
      const parts:Part[]=[];
      scene.traverse(object=>{
        if(!(object instanceof THREE.Mesh)||object instanceof THREE.SkinnedMesh)return;
        parts.push({geometry:object.geometry,material:object.material,local:object.matrixWorld.clone(),matrices:[]});
      });
      if(parts.length) assets.set(name,{size,origin,parts});
    } catch(error) {
      console.warn('Falha ao carregar o modelo urbano '+name+'.glb',error);
    }
  }));
  const frame=new THREE.Object3D();
  const matrix=new THREE.Matrix4();
  return {
    queue(name:ModelName, at:Size, dimensions:Size, yaw=0) {
      const asset=assets.get(name);
      if(!asset)return false;
      frame.position.fromArray(at);
      frame.rotation.y=yaw;
      frame.scale.fromArray(dimensions).divide(asset.size);
      frame.updateMatrix();
      matrix.copy(frame.matrix).multiply(new THREE.Matrix4().makeTranslation(-asset.origin.x,-asset.origin.y,-asset.origin.z));
      for(const part of asset.parts) part.matrices.push(matrix.clone().multiply(part.local));
      return true;
    },
    addTo(scene:THREE.Scene) {
      for(const [name,asset] of assets) for(const part of asset.parts) {
        if(!part.matrices.length)continue;
        const model=new THREE.InstancedMesh(part.geometry,part.material,part.matrices.length);
        model.name='Modelo urbano · '+name;
        part.matrices.forEach((transform,i)=>model.setMatrixAt(i,transform));
        model.castShadow=name!=='calcada';
        model.receiveShadow=true;
        model.computeBoundingSphere();
        scene.add(model);
      }
    },
  };
}

export type CityModels = Awaited<ReturnType<typeof prepareCityModels>>;
