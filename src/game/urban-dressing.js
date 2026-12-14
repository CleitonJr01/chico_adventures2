import * as THREE from 'three';
import { seededRandom } from '../engine/random';
import { signalHub } from './signal-hub';
import { streetSize } from './street-vehicles';
import { districtRoads } from './city-districts';
import { avenueSegments, avenueWalk } from './city-connections';
import { addCitySign } from './city-sign';

const tileWidth = 256;
const tileHeight = 128;

function mural(ctx, { text, color, seed }) {
  const random = seededRandom(seed);
  ctx.translate(13, 13);
  ctx.rotate(-0.085);
  ctx.fillStyle = '#252746';
  ctx.beginPath();
  ctx.moveTo(4, 60);
  ctx.lineTo(27, 24);
  ctx.lineTo(222, 8);
  ctx.lineTo(244, 53);
  ctx.lineTo(218, 93);
  ctx.lineTo(6, 100);
  ctx.fill();
  for (let index = 0; index < 25; index++) {
    ctx.fillStyle = index % 2 ? color : '#8a4a79';
    const x = random() * 235;
    const y = 9 + random() * 94;
    ctx.fillRect(x, y, 2 + random() * 13, 2 + random() * 6);
  }
  ctx.transform(1, 0, -0.13, 1, 0, 0);
  ctx.strokeStyle = '#131626';
  ctx.lineWidth = 8;
  ctx.font = seed % 2 ? '900 italic 40px system-ui' : '900 43px monospace';
  ctx.strokeText(text, 19, 66, 222);
  ctx.fillStyle = color;
  ctx.fillText(text, 19, 66, 222);
  ctx.fillStyle = '#f8e9cf';
  ctx.font = '800 11px monospace';
  ctx.fillText('BAIXA DO SINAL', 59, 86);
}

export function createUrbanDressing(scene, { districts = [], avenues = [], climbs = [], frontageWalks = [] }, models) {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const objects = new Map();
  const dummy = new THREE.Object3D();
  function prop(color, x, y, z, w, h, d, turn = 0) {
    const key = color + '/' + Math.floor(x/40) + '/' + Math.floor(z/40);
    const group = objects.get(key)?.transforms ?? [];
    if (!objects.has(key)) objects.set(key, { color, transforms: group });
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.y = turn;
    dummy.updateMatrix();
    group.push(dummy.matrix.clone());
  }

  const road = signalHub.road;
  for(const {from:[x,z],to:[tx,tz],width} of frontageWalks) {
    const dx=tx-x,dz=tz-z,length=Math.hypot(dx,dz),turn=Math.atan2(dx,dz);
    prop(0xd3ad90,(tx+x)/2,.059,(tz+z)/2,width,.10,length+.26,turn);
    for(let i=.44; i<length-.11; i+=.72) {
      const px=x+dx*i/length,pz=z+dz*i/length;
      if(!models?.queue('calcada',[px,.108,pz],[width-.08,.025,.68],turn))
        prop(0xe5c8a8,px,.111,pz,width-.1,.012,.66,turn);
    }
  }
  const neighborhoods = [{road, paving:0xe0c2a0}, ...districts];
  const branches = avenues.flatMap((avenue) => avenueSegments(avenue.points).map((segment) => ({ ...segment, width:avenue.width })));
  const junctions = avenues.flatMap(({points,width})=>[points[0],points.at(-1)].map(([x,z])=>({x,z,width})));
  const atJunction = (x,z) => junctions.some((point) => Math.abs(point.x-x)<point.width*.65 && Math.abs(point.z-z)<point.width*.65);
  for (const segment of branches) {
    const {x,z,length,horizontal,width}=segment;
    const axis = (long,wide)=>horizontal?[long,wide]:[wide,long];
    const walkWidth=width+avenueWalk*2;
    const [sw,sd]=axis(length+walkWidth,walkWidth);
    const [rw,rd]=axis(length+width,width);
    prop(0xd7bc9e,x,.062,z,sw,.108,sd);
    prop(0x4a596a,x,.107,z,rw,.026,rd);
    for(let offset=-length/2+1.5;offset<length/2-1.1;offset+=3.05) {
      const nx=x+(horizontal?offset:0),nz=z+(horizontal?0:offset);
      const crossing=branches.some((other)=>other.horizontal!==horizontal && Math.abs(other.x-nx)<(other.horizontal?other.length:other.width)/2+1 &&
        Math.abs(other.z-nz)<(other.horizontal?other.width:other.length)/2+1);
      if(crossing||atJunction(nx,nz)) continue;
      const [mw,md]=axis(1.02,.08);
      if(width>4.4) prop(0xeed09a,nx,.126,nz,mw,.009,md);
      for(const side of [-1,1]) {
        const curb=side*(width/2+.055);
        const [cw,cd]=axis(2.98,.135);
        prop(0xf1dfc8,nx+(horizontal?0:curb),.129,nz+(horizontal?curb:0),cw,.12,cd);
        const paving=side*(width/2+.66);
        const [pw,pd]=axis(.038,.93);
        prop(0xa29391,nx+(horizontal?0:paving),.127,nz+(horizontal?paving:0),pw,.009,pd);
      }
    }
  }
  for(const {points,width} of avenues) for(const end of [0,points.length-1]) {
    const [x,z]=points[end];
    const [nearX,nearZ]=points[end===0?1:end-1];
    const dx=Math.sign(nearX-x),dz=Math.sign(nearZ-z);
    const stripes=Math.floor((width-.82)/1.06);
    for(let stripe=-stripes;stripe<=stripes;stripe++) {
      const sx=x+dx*3.75+dz*stripe*.53,sz=z+dz*3.75+dx*stripe*.53;
      prop(0xf7eddd,sx,.128,sz,dx?1.14:.27,.01,dz?1.14:.27);
    }
  }
  for (const { road:loop, paving, name, subtitle, accent } of neighborhoods) {
    for (const [i, segment] of districtRoads({road:loop}).entries()) {
      const {x,z,length,horizontal} = segment;
      const axis = (s,w)=>horizontal?[s,w]:[w,s];
      const [sw,sd] = axis(length + streetSize.sidewalks, streetSize.sidewalks + 1.04);
      const [rw,rd] = axis(length + streetSize.roadWidth, streetSize.roadWidth);
      prop(paving,x,.067,z,sw,.102,sd);
      prop(0x4a596a,x,.105,z,rw,.025,rd);
      for (const side of [-1,1]) {
        const border=side*(streetSize.roadWidth/2+.065);
        const cuts=junctions.filter(({x:px,z:pz})=>horizontal ? Math.abs(pz-z)<.1 && Math.abs(px-x)<length/2 : Math.abs(px-x)<.1 && Math.abs(pz-z)<length/2)
          .map(({x:px,z:pz,width})=>[(horizontal?px-x:pz-z)-width*.64,(horizontal?px-x:pz-z)+width*.64]);
        cuts.sort((a,b)=>a[0]-b[0]);
        let left=-length/2+3.1;
        for(const [from,to] of [...cuts,[length/2-3.1,length/2]]) {
          const span=from-left;
          if(span>.1) {
            const mid=(from+left)/2;
            const [cw,cd]=axis(span,.16);
            prop(0xf4e1c1,x+(horizontal?mid:border),.128,z+(horizontal?border:mid),cw,.13,cd);
          }
          left=Math.max(left,to);
        }
        for(let j=-length/2+2;j<length/2-1;j+=2.12) {
          const joint=side*(streetSize.sidewalks/2-.20);
          const [jw,jd]=axis(.044,1.05);
          prop(0xad9488,x+(horizontal?j:joint),.126,z+(horizontal?joint:j),jw,.005,jd);
        }
      }
      for (let j=-length/2+3;j<length/2-2.35;j+=3.7) {
        if(atJunction(x+(horizontal?j:0),z+(horizontal?0:j))) continue;
        const [mw,md]=axis(1.14,.095);
        prop(0xf1c486,x+(horizontal?j:0),.124,z+(horizontal?0:j),mw,.009,md);
      }
      if(name && i===0) {
        const signZ=z-streetSize.sidewalks/2-.28;
        prop(0x785e64,x-1.35,.96,signZ,.105,1.93,.105);
        prop(0x785e64,x+1.35,.96,signZ,.105,1.93,.105);
        addCitySign(scene,{name,detail:subtitle,accent,at:[x,1.81,signZ+.063],width:3.1,height:.88});
      }
      if(name && i%2===1) {
        const q = streetSize.sidewalks/2+.13;
        prop(0x6e647a,x+q,1.43,z,.128,2.83,.128);
        prop(0xffd99b,x+q-.32,2.76,z,.78,.153,.255);
      }
    }
  }
  prop(0x525f6f,0,.102,40.7,3.8,.016,4.6);
  for (const [x,z] of signalHub.crossings) {
    const horizontal=z===road[0][1]||z===road[2][1];
    for(let k=-4;k<=4;k++) prop(0xf6ecd6,x+(horizontal?0:k*.68),.126,z+(horizontal?k*.68:0),
      horizontal?1.7:.29,.009,horizontal?.29:1.7);
  }

  const rail = 0x263e57,
    amber = 0xe4b353;
  for (const {
    foot: [x, y, z],
    top, exit,
  } of climbs) {
    const onEastWestFace = Math.abs(exit[0]-x) > Math.abs(exit[2]-z);
    for (const sign of [-1, 1])
      prop(rail,x+(onEastWestFace?0:sign*.44),(y+top[1])/2,z+(onEastWestFace?sign*.44:0),.097,top[1]-y+.48,.11);
    for(let h=y+.27;h<top[1]+.1;h+=.32)
      prop(amber,x,h,z,onEastWestFace?.081:.86,.081,onEastWestFace?.86:.081);
  }
  for (const [x, z] of [
    [-11, 47.1],
    [0.35, 51.8],
    [-16, 60.2],
    [7.3, 55],
  ]) {
    prop(0x683d49, x, 0.16, z, 1.4, 0.32, 0.7);
    prop(0x288289, x, 0.38, z, 1.3, 0.13, 0.65);
    prop(0x58aa81, x - 0.28, 0.65, z, 0.46, 0.4, 0.44, 0.35);
    prop(0x337e78, x + 0.26, 0.59, z, 0.49, 0.37, 0.39, -0.34);
  }
  for (const [x, z] of [
    [-7.9, 49.5],
    [-4.1, 49.5],
  ]) {
    prop(0xcb955b, x, 2.56, z, 1.15, 0.085, 0.52);
    prop(0x33475b, x, 2.49, z, 0.94, 0.071, 0.38);
  }
  for (const shop of signalHub.shops) {
    const [x, y, z] = shop.at;
    const accent = new THREE.Color(shop.color).getHex();
    prop(0x24223a, x, 0.85, z - 0.068, 1.55, 1.7, 0.12);
    prop(accent, x, 1.03, z - 0.14, 1.15, 0.78, 0.05);
    for (let s = -2; s <= 2; s++)
      prop(s % 2 ? 0xe9dacf : accent, x + s * 0.338, y + 0.54, z - 0.37, 0.34, 0.09, 0.87);
  }
  for (let i = 0; i < 8; i++) {
    const x = 9.9 + i * 0.67,
      z = 49.063;
    prop(0xffbc57, x, 1.23 + i * 0.12, z, 0.38, 0.09, 0.03);
  }
  const materials = new Map();
  for (const {color, transforms} of objects.values()) {
    if (!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.93}));
    const material = materials.get(color);
    const mesh = new THREE.InstancedMesh(unit, material, transforms.length);
    transforms.forEach((value, index) => mesh.setMatrixAt(index, value));
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }

  const graphics = [
    ...signalHub.shops.map((shop) => ({
      ...shop,
      width: 3.24,
      height: 0.87,
      board: true,
      at: [shop.at[0], shop.at[1] + 0.13, shop.at[2] - 0.09],
    })),
    ...signalHub.spots,
    {
      name: 'Baixa do Sinal',
      type: 'PRAÇA / PASSAGEM DE SERVIÇO',
      at: [-5.7, 3.2, 46.24],
      width: 5.9,
      height: 1.22,
      color: '#d6f272',
      board: true,
    },
    {
      name: 'Virada de Rua',
      type: 'ENCONTRO • COBERTURAS',
      at: [14.5, 1.88, 49.07],
      width: 2.25,
      height: 1.17,
      color: '#69dcea',
      board: true,
    },
    {
      name: 'Concreto Fino',
      type: 'OFICINA ABERTA',
      at: [-10.2, 1.14, 64.24],
      width: 2.15,
      height: 1.18,
      color: '#f59e80',
      board: true,
      reverse: true,
    },
  ];
  for(const {name,type,color,at,width,height,reverse} of graphics.filter(graphic=>graphic.board)) {
    addCitySign(scene,{name,detail:type,accent:color,at,width,height,yaw:reverse?0:Math.PI});
  }
  const paintings = graphics.filter(graphic=>!graphic.board);
  const atlas = document.createElement('canvas');
  const columns = 4;
  const rows = Math.ceil(paintings.length / columns);
  atlas.width = columns * tileWidth;
  atlas.height = rows * tileHeight;
  const ctx = atlas.getContext('2d');
  paintings.forEach((graphic, index) => {
    ctx.save();
    ctx.translate((index % columns) * tileWidth, Math.floor(index / columns) * tileHeight);
    ctx.beginPath();
    ctx.rect(0, 0, tileWidth, tileHeight);
    ctx.clip();
    mural(ctx, graphic);
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(atlas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  const material = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const vertices = [],
    uv = [],
    indices = [];
  for (const [i, graphic] of paintings.entries()) {
    const [x, y, z] = graphic.at;
    const w = graphic.width / 2,
      h = graphic.height / 2;
    const d = graphic.reverse ? 1 : -1;
    const base = vertices.length / 3;
    vertices.push(x - w * d, y - h, z, x + w * d, y - h, z, x + w * d, y + h, z, x - w * d, y + h, z);
    const u = ((i % columns) * tileWidth + 0.5) / atlas.width;
    const v = 1 - ((Math.floor(i / columns) + 1) * tileHeight - 0.5) / atlas.height;
    const endU = u + (tileWidth - 1) / atlas.width,
      endV = v + (tileHeight - 1) / atlas.height;
    uv.push(u, v, endU, v, endU, endV, u, endV);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  scene.add(new THREE.Mesh(geometry, material));
}
