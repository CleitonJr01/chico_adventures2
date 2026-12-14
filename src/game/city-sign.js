import * as THREE from 'three';

export function addCitySign(scene, { name, detail, accent, at, width, height, yaw = 0 }) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(224, Math.round(width * 164));
  canvas.height = Math.max(106, Math.round(height * 164));
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height, pad = Math.round(h * .16);
  ctx.fillStyle = '#253149';
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(3,h*.043);
  ctx.strokeRect(3,3,w-6,h-6);
  let size = Math.round(h*.48);
  const headline = name.toLocaleUpperCase('pt-BR');
  ctx.font = `800 ${size}px system-ui`;
  while(ctx.measureText(headline).width > w-pad*2 && size>12) ctx.font = `800 ${--size}px system-ui`;
  ctx.fillStyle = '#fff4d6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(headline,w/2,h*.44);
  if(detail) {
    let small=Math.round(h*.18);
    const upper=detail.toLocaleUpperCase('pt-BR');
    ctx.font=`700 ${small}px system-ui`;
    while(ctx.measureText(upper).width>w-pad*2 && small>8) ctx.font=`700 ${--small}px system-ui`;
    ctx.fillStyle=accent;
    ctx.fillText(upper,w/2,h*.79);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width,height),
    new THREE.MeshBasicMaterial({ map, toneMapped:false, polygonOffset:true, polygonOffsetFactor:-2 }));
  sign.name='letreiro-'+name;
  sign.position.fromArray(at);
  sign.rotation.y=yaw;
  scene.add(sign);
  return sign;
}
