import { staticBounds } from './static-bounds';
import { cityPaint } from './city-pixels';
import { districts } from './neighborhoods';
import * as THREE from 'three';
import { addCitySign } from './city-sign';
import type { CityPlan, CityBlock, CityStreet } from './planned-city';
import type { ClimbRoute } from './signal-hub';

export function buildPublicSpace(scene: THREE.Scene, plan: CityPlan,
  climbs: readonly ClimbRoute[], lamps: THREE.Vector3[], glowing: THREE.MeshStandardMaterial[]) {
  const obstacles: number[][] = [];
  scene.userData.obstacles = obstacles;
  const group = new THREE.Group();
  group.name = 'Itabuna · ruas, passeios e praças';
  scene.add(group);
  const blockMesh = new THREE.BoxGeometry(1, 1, 1);
  const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 10);
  const canopy = new THREE.IcosahedronGeometry(.7, 1);
  const foliage = new THREE.IcosahedronGeometry(.72, 1);
  const paint = cityPaint('street');
  const leaf = new THREE.MeshStandardMaterial({ roughness: .81 });
  const wind = {value:0};
  const shake = {value:new THREE.Vector3(0,0,-20)};
  scene.userData.shakeTree=(x:number,z:number)=>{
    shake.value.set(x,z,performance.now()*.0016);
  };
  leaf.onBeforeCompile = shader => {
    shader.uniforms.wind = wind;
    shader.uniforms.shake=shake;
    shader.vertexShader = 'uniform vec3 shake; uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float age=max(0.,wind-shake.z);
      float impulse=1.-smoothstep(1.,2.,distance(instanceMatrix[3].xz,shake.xy));
      transformed.xz+=impulse*exp(-3.8*age)*vec2(.24*sin(20.*age),.12*sin(26.*age));
      transformed.x += .037*sin(wind+instanceMatrix[3].x+position.y)*max(0.,position.y+.5);
    `);
  };
  leaf.onBeforeRender = () => { wind.value = performance.now()*.0016; };
  const lampMaterial = new THREE.MeshStandardMaterial({ roughness: .64, color: 0xffdeb0, emissive: 0xe17c33 });
  glowing.push(lampMaterial);
  const batches = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material; shadow: boolean;
    pieces: { matrix: THREE.Matrix4; color: number }[] }>();
  const dummy = new THREE.Object3D();

  function add(geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number,
    w: number, h: number, d: number, shadow = false, yaw = 0, roll = 0, material: THREE.Material = paint) {
    // Keep full-length roads out of local batches. A city-wide bounding
    // sphere would submit every tree and pavement tile to both cameras.
    const cell = Math.max(w,d)>72 ? 'span' : Math.floor(x/72)+','+Math.floor(z/72);
    const key = geometry.id + '/' + material.id + '/' + shadow + '/' + cell;
    let batch = batches.get(key);
    if (!batch) {
      batch = { geometry, material, shadow, pieces: [] };
      batches.set(key, batch);
    }
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, yaw, roll);
    dummy.updateMatrix();
    batch.pieces.push({ matrix: dummy.matrix.clone(), color });
  }
  const box = (color: number, x: number, y: number, z: number, w: number, h: number, d: number, shadow = false) =>
    add(blockMesh, color, x, y, z, w, h, d, shadow);
  const xStreets = plan.streets.filter(({axis}) => axis === 'x');
  const zStreets = plan.streets.filter(({axis}) => axis === 'z');

  const hillsGeometry = new THREE.PlaneGeometry(720, 630, 64, 54);
  hillsGeometry.rotateX(-Math.PI / 2);
  const vertices = hillsGeometry.attributes.position;
  const hillsColors = [];
  const lowland = new THREE.Color(0x8a9f75), woodland = new THREE.Color(0x567d69);
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i);
    const out = Math.max((Math.abs(x) - 206) / 42, (Math.abs(z) - 148) / 40);
    const fade = THREE.MathUtils.smoothstep(out, .04, 1.7);
    const ripple = .47 + Math.sin(x * .043 + z * .027) * .23 + Math.cos(z * .078 - x * .015) * .21;
    vertices.setY(i, -.27 + fade * (9 + ripple * 24));
    const color = lowland.clone().lerp(woodland, fade * (.52 + ripple * .45));
    hillsColors.push(color.r, color.g, color.b);
  }
  hillsGeometry.computeVertexNormals();
  hillsGeometry.setAttribute('color', new THREE.Float32BufferAttribute(hillsColors, 3));
  const hills = new THREE.Mesh(hillsGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }));
  hills.name = 'Mata Atlântica no horizonte';
  group.add(hills);

  function slab(street: CityStreet, color: number, start: number, end: number, offset: number, width: number,
    top: number, depth = .06) {
    if (end <= start) return;
    const center = (start + end) / 2, length = end - start;
    const east = street.axis === 'x';
    box(color, east ? center : street.at + offset, top - depth / 2, east ? street.at + offset : center,
      east ? length : width, depth, east ? width : length);
  }

  const asphalt = 0x48435f;
  const avenueAsphalt = 0x534f69;
  const stripe = 0xeee8d6;
  for (const street of plan.streets) {
    const crossing = street.axis === 'x' ? zStreets : xStreets;
    const roadColor = street.width > 8 ? avenueAsphalt : asphalt;
    for (const cross of crossing) {
      if (street.axis === 'x') slab(street, cross.width > 8 ? avenueAsphalt : roadColor,
        cross.at - cross.width / 2, cross.at + cross.width / 2, 0, street.width, .012);
      for (const side of [-1, 1]) {
        if ((side < 0 && cross === crossing[0]) || (side > 0 && cross === crossing.at(-1))) continue;
        const crosswalk = cross.at + side * (cross.width / 2 + 1.775);
        const count = Math.floor((street.width - .58) / .67);
        for (let i = 0; i < count; i++) slab(street, stripe, crosswalk - 1.075, crosswalk + 1.075,
          (i - (count - 1) / 2) * .67, .33, .023, .014);
        const stop = crosswalk + side * 1.68;
        slab(street, stripe, stop - .10, stop + .1, -side * (street.axis === 'x' ? 1 : -1) * street.width / 4,
          street.width / 2 - .44, .022, .013);
      }
    }
    for (let i = 0; i < crossing.length - 1; i++) {
      const a = crossing[i], b = crossing[i + 1];
      const start = a.at + a.width / 2, end = b.at - b.width / 2;
      slab(street, roadColor, start, end, 0, street.width, .012);
      for (const side of [-1, 1]) {
        slab(street, 0x625e76, start, end, side * (street.width / 2 - .25), .50, .014);
        if (street.width > 8) slab(street, 0xcbc7b6, start + 4.5, end - 4.5,
          side * (street.width / 2 - .54), .086, .023, .012);
      }
      if (street.width > 8) {
        for (const side of [-1, 1]) slab(street, 0xffbb34, start + 4.7, end - 4.7, side * .141, .086, .022, .012);
      } else {
        for (let t = start + 5; t < end - 6; t += 5) slab(street, 0xd0aa64, t, t + 2.35, 0, .13, .022, .012);
      }
    }
    const peripheral = street.axis === 'x' ? (street.at === plan.axesZ[0] ? -1 : street.at === plan.axesZ.at(-1) ? 1 : 0)
      : (street.at === plan.axesX[0] ? -1 : street.at === plan.axesX.at(-1) ? 1 : 0);
    if (peripheral) {
      slab(street, 0xcec6b8, street.min, street.max, peripheral * (street.width / 2 + 1.24), 2.48, .12, .12);
      slab(street, 0x9b9b90, street.min, street.max, peripheral * (street.width / 2 + .095), .19, .143, .145);
      slab(street, 0xa4ae80, street.min, street.max, peripheral * (street.width / 2 + 7), 9, .026, .037);
    }
  }

  function tree(x: number, z: number, y: number, seed: number, scale = 1) {
    if (Math.abs(x)<138 && z>131 && z<143) return;
    // Solid trunks and the dense core of each crown. Leave loose leaves passable.
    const crownY=Math.max(2.33,3.20*scale);
    obstacles.push([x,y,z,.46*scale,crownY,.46*scale,1],
      [x,y+crownY,z,1.06*scale,0,0,2]);
    const bark = 0x6b5040;
    const tones = [0x627c52, 0x789453, 0x507962, 0x839b59, 0x5b8058];
    add(cylinder, bark, x, y + 1.25 * scale, z, .27 * scale, 2.5 * scale, .28 * scale, true);
    for(const side of [-1,1]){
      add(cylinder,bark,x+side*.29*scale,y+2.04*scale,z,.135*scale,1.14*scale,.135*scale,true,0,-side*.68);
      add(foliage,tones[(seed+3+side)%5],x+side*.86*scale,y+(2.79+side*.19)*scale,z+.22*scale,
          1.42*scale,1.56*scale,1.28*scale,false,seed+side,side*.25,leaf);
    }
    add(canopy, tones[seed % 5], x, y + 2.92 * scale, z, 2.14 * scale, 2.2 * scale, 2.15 * scale, true, seed, 0, leaf);
    add(canopy, tones[(seed + 2) % 5], x - .47 * scale, y + 3.28 * scale, z + .27 * scale,
      1.62 * scale, 1.8 * scale, 1.66 * scale, true, seed / 2, 0, leaf);
    add(foliage, tones[(seed + 4) % 5], x + .61 * scale, y + 2.75 * scale, z - .24 * scale,
      1.44 * scale, 1.38 * scale, 1.46 * scale, false, seed, 0, leaf);
  }

  for (const sign of [-1, 1]) {
    for (let i = 0; i < 41; i++) tree(-193 + i * 9.8, sign * (139.5 + (i * 13 % 9) * .68),
      0, i, 1.0 + (i * 13 % 8) * .16);
    for (let i = 0; i < 27; i++) tree((sign < 0 ? -185 : 191) + sign * ((i * 13 % 9) * .67),
      -137 + i * 10.2, 0, i + 5, 1.0 + (i * 7 % 8) * .14);
  }

  function lamppost(x: number, z: number, base: number, facing: number) {
    obstacles.push([x,base,z,.24,4.1,.24]);
    const iron = 0x414d4e, dx = Math.sin(facing), dz = Math.cos(facing);
    add(cylinder, iron, x, base + .18, z, .37, .36, .37, true);
    add(cylinder, iron, x, base + 2.08, z, .105, 4.14, .105, true);
    add(blockMesh, iron, x + dx * .41, base + 4.10, z + dz * .41, .13, .12, .86, false, facing);
    add(blockMesh, iron, x + dx * .83, base + 4.065, z + dz * .83, .34, .15, .63, false, facing);
    add(blockMesh, 0xffffff, x + dx * .83, base + 3.975, z + dz * .83, .28, .055, .54, false, facing, 0, lampMaterial);
    lamps.push(new THREE.Vector3(x + dx * .83, base + 3.92, z + dz * .83));
  }

  function bench(x: number, z: number, base: number, sign: number) {
    obstacles.push([x,base,z,1.95,.52,.49],[x,base+.52,z+sign*.19,1.95,.4,.09]);
    const iron = 0x4c5452, timber = 0x94624a;
    for (const edge of [-.78, .78]) {
      box(iron, x + edge, base + .24, z, .095, .48, .46, true);
      box(iron, x + edge, base + .58, z + sign * .19, .09, .69, .09, true);
    }
    for (const rail of [-.155, 0, .155]) box(timber, x, base + .48, z + rail, 1.95, .08, .128, true);
    for (const tier of [.67, .80]) box(timber, x, base + tier, z + sign * .21, 1.94, .092, .083, true);
  }

  function civic(block: CityBlock) {
    const {x, z, w, d, kind, name, ix, iz} = block;
    const green = kind === 'garden';
    const court = green ? 0xafb786 : 0xc8b4a0;
    box(court, x, .021, z, w - 5.4, .043, d - 5.4);
    box(0xd3c5b0, x, .048, z, 3.35, .058, d - 5.32);
    box(0xdad0b9, x, .052, z, w - 5.32, .056, 3.35);
    if (!green) {
      box(0xd2c5ac, x, .065, z, 11.4, .045, 11.4);
      for (const side of [-1, 1]) {
        box(0xb19980, x, .09, z + side * 5.36, 11.1, .015, .10);
        box(0xb19980, x + side * 5.36, .09, z, .10, .015, 11.1);
      }
      obstacles.push([x,0,z,3.55,.64,3.55]);
      if(name==='Praça da Rádio') obstacles.push([x,.64,z,1.24,7.22,1.24]);
      else if(name==='Praça do Cacau') obstacles.push([x,.64,z,1.65,2.3,1.45]);
      else obstacles.push([x,.64,z,1.68,.62,1.68]);
      add(cylinder, 0xb7a38b, x, .15, z, 4.2, .3, 4.2, true);
      box(0xc6b195, x, .413, z, 3.55, .455, 3.55, true);
      if (name === 'Praça do Cacau') {
        box(0x58695c, x, .71, z, 1.5, .18, 1.34, true);
        add(foliage, 0xa97d43, x, 1.84, z, 1.52, 2.42, 1.42, true, .32, -.17, leaf);
        for (const yaw of [0, 1.065, 2.13, 3.2, 4.25, 5.28]) {
          add(foliage, 0xc39150, x + Math.cos(yaw) * .47, 1.82, z + Math.sin(yaw) * .47,
            .34, 1.73, .44, true, yaw, -.1, leaf);
        }
        add(foliage, 0x64805a, x + .09, 2.81, z, .85, .33, .47, true, .6, -.42, leaf);
      } else if (name === 'Praça da Rádio') {
        const bronze = 0x6c765e, stucco = 0xb89472;
        box(stucco, x, 3.38, z, 1.16, 5.48, 1.16, true);
        for (const side of [-1, 1]) for (const edge of [-1, 1])
          box(0xd1b795, x + side*.49, 3.45, z + edge*.49, .21, 5.56, .21, true);
        box(0x987b5f, x, 6.24, z, 1.61, .35, 1.60, true);
        box(stucco, x, 7.11, z, 1.63, 1.45, 1.64, true);
        for (const yaw of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
          const dx = Math.sin(yaw), dz = Math.cos(yaw);
          const cx = x + dx*.855, cz = z + dz*.855;
          const face = new THREE.Mesh(new THREE.CircleGeometry(.553, 24), new THREE.MeshStandardMaterial({color:0xe6dab7}));
          face.position.set(cx, 7.17, cz);
          face.rotation.y = yaw;
          group.add(face);
          for (let tick = 0; tick < 12; tick++) {
            const bearing = tick * Math.PI / 6;
            const offset = Math.cos(bearing) * .45;
            add(blockMesh, 0x545848, cx + Math.cos(yaw)*offset + dx*.012, 7.17 + Math.sin(bearing)*.45,
              cz - Math.sin(yaw)*offset + dz*.012, .029, .029, .026);
          }
          add(blockMesh, 0x41463c, cx - Math.cos(yaw)*.105 + dx*.023, 7.22,
            cz + Math.sin(yaw)*.105 + dz*.023, .245, .044, .025, false, yaw, -.45);
          add(blockMesh, 0x41463c, cx + Math.cos(yaw)*.13 + dx*.025, 7.28,
            cz - Math.sin(yaw)*.13 + dz*.025, .35, .033, .025, false, yaw, .81);
        }
        box(0xac9779, x, 7.971, z, 1.94, .29, 1.92, true);
        add(new THREE.ConeGeometry(.5, 1, 4), bronze, x, 8.49, z, 2.34, .85, 2.34, true, Math.PI / 4);
        add(cylinder, bronze, x, 9.03, z, .085, .39, .085, true);
        add(foliage, 0xb6a06d, x, 9.26, z, .14, .14, .14, true);
      } else {
        add(cylinder, 0x657f82, x, .667, z, 3.15, .053, 3.15);
        add(cylinder, 0x929e93, x, .89, z, .98, .55, .98, true);
        add(cylinder, 0xc7beb1, x, 1.17, z, 1.73, .16, 1.73, true);
        add(cylinder, 0x9cc8cb, x, 1.29, z, .23, .20, .23);
      }
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const px = x + a * (w * .25 + 1.2), pz = z + b * (d * .26 + .75);
      box(green ? 0x84965d : 0x9ca77b, px, .064, pz, w * .27, .083, d * .23);
      for (const n of [-1, 1]) tree(px + n * 1.75, pz + n * .76, .10, ix + iz + n + 2, green ? 1.07 : .95);
      bench(x + a * 4.05, z + b * (d * .29), .051, b);
    }
    if (name) {
      const sx = x + 4.8, sz = z + d / 2 - 3.58;
      for (const side of [-1, 1]) box(0x455752, sx + side * 1.20, .69, sz, .095, 1.38, .10, true);
      if (typeof document !== 'undefined') addCitySign(group, { name, detail: green ? 'PARQUE MUNICIPAL' : 'PRAÇA PÚBLICA',
        accent: '#ecd5a6', at: [sx, 1.16, sz + .066], width: 2.92, height: .75, yaw: 0 });
    }
    if (name === 'Parque das Mangueiras') {
      const px = x + 5.8, pz = z - 5.5;
      box(0xbd987b, px, .069, pz, 5.5, .092, 4.25);
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) add(blockMesh, 0x586e62, px + 1.56 * a, 1.15, pz + b * .62, .13, 2.3, .16, true, 0, a * .07);
        box(0x9f694d, px + a * .65, .61, pz, .46, .1, .42, true);
        for (const c of [-1, 1]) box(0x46494a, px + a * .65 + c * .18, 1.48, pz, .029, 1.65, .029);
      }
      box(0x57685f, px, 2.39, pz, 3.33, .17, .19, true);
    }
  }

  for (const block of plan.blocks) {
    const {x,z,w,d,ix,iz} = block;
    const curb = 0xb9b7ab, paving = 0xcfc8ba;
    const lot = block.kind === 'urban' ? [0xc5b79c, 0xb7b7a1, 0xc5bcab][block.district % 3] : 0xb7ba98;
    box(lot, x, .006, z, w - .015, .042, d - .015);
    const west = zStreets[ix], east = zStreets[ix + 1], north = xStreets[iz], south = xStreets[iz + 1];
    for (const side of [-1, 1]) {
      const sideX = side < 0 ? west : east;
      const sideZ = side < 0 ? north : south;
      const widthX = sideX.sidewalk, widthZ = sideZ.sidewalk;
      const bx = x + side * (w / 2 - widthX / 2), bz = z + side * (d / 2 - widthZ / 2);
      const depth = d - north.sidewalk - south.sidewalk;
      const centerZ = z + (north.sidewalk - south.sidewalk) / 2;
      box(paving, bx, .061, centerZ, widthX, .118, depth);
      box(paving, x, .061, bz, w, .118, widthZ);
      box(curb, x + side * (w / 2 - .08), .068, z, .16, .135, d - .32);
      box(curb, x, .068, z + side * (d / 2 - .08), w, .135, .16);
      for (let t = -w / 2 + 1.45; t < w / 2 - 1.1; t += 2.15)
        box(0xb5b0a4, x + t, .121, bz, .022, .008, widthZ - .24);
      for (let t = -depth / 2 + 1.25; t < depth / 2 - .8; t += 2.15)
        box(0xb5b0a4, bx, .121, centerZ + t, widthX - .24, .008, .022);

      const streetZ = z + side * (d / 2 - .49);
      lamppost(x + (side > 0 ? 1 : -1) * w * .28, streetZ, .121, side > 0 ? 0 : Math.PI);
      if ((ix + iz) % 3 === 0 || sideZ.width > 8) {
        const tx = x + side * w * .29;
        const tz = z + side * (d / 2 - widthZ + .61);
        box(0x999487, tx, .125, tz, 1.58, .022, 1.05);
        box(0x8f8169, tx, .142, tz, 1.35, .022, .84);
        tree(tx, tz, .144, ix + iz + (side > 0 ? 1 : 3), .83);
      }
    }
    if (block.kind !== 'urban') civic(block);
    if (ix === 3 && iz === 4) {
      // The prologue house occupies the open lot during the cutscene.
      for (const [tx, tz] of [[-40, 57], [-30, 58.5], [-42.5, 48]])
        tree(tx, tz, .026, ix + iz, .74);
    }
  }

  for (const {foot, top, exit} of climbs) {
    const [x, y, z] = foot;
    const eastWest = Math.abs(exit[0] - x) > Math.abs(exit[2] - z);
    const towardX = Math.sign(exit[0] - x), towardZ = Math.sign(exit[2] - z);
    for (const side of [-1, 1]) {
      const sx = x + (eastWest ? 0 : side * .39), sz = z + (eastWest ? side * .39 : 0);
      box(0x48504f, sx, (top[1] + y + .52) / 2, sz, .085, top[1] - y + .52, .09, true);
      for (let support = y + .52; support < top[1]; support += 1.78)
        box(0x48504f, sx + towardX * .22, support, sz + towardZ * .22,
          eastWest ? .54 : .080, .095, eastWest ? .08 : .54, true);
    }
    for (let at = y + .29; at <= top[1]; at += .32)
      box(at > top[1] - 1.08 ? 0xdba956 : 0x8c9188, x, at, z, eastWest ? .078 : .8, .062, eastWest ? .8 : .078, true);
  }

  // Landmarks share the pavement batches, including the supports and produce stalls.
  for(const x of [-24,24]) {
    box(0x8d533d,x,.21,137,4,.42,11);
    for(let i=0;i<20;i++) box(0xedba74,x,.424,131.8+i*.55,3.93,.02,.54);
    for(const dx of [-1.93,1.93]) {
      box(0xcc5940,x+dx,1.18,137,.09,.11,11);
      for(let i=0;i<7;i++) box(0x423951,x+dx,.76,131.6+i*1.8,.12,.89,.12);
    }
  }
  const posted = new Set<number>();
  for(const block of plan.blocks) {
    const {x,z,w,d,district:id,ix,iz}=block;
    const [name,theme,color] = districts[id];
    // Pontos cobertos para os dois sentidos da linha circular.
    if((ix+iz)%2===0) {
      const bx=x-w/2+1.25,bz=z-d/2+1.25;
      obstacles.push([bx,2.88,bz,2.42,.14,2.42]);
      for(const side of [-1,1])obstacles.push([bx+side,0,bz+1.06,.12,2.97,.12]);
      box(color,bx,2.95,bz,2.42,.14,2.42);
      for(const offset of [-1,1])box(0x344360,bx+offset,1.5,bz+1.06,.09,2.97,.09);
      box(0xf9eac9,bx,1.91,bz+1.06,2,.55,.09);
      box(0x344360,bx,1.91,bz+1.06,1.36,.14,.12);
    }
    if(!posted.has(id)) {
      posted.add(id);
      const sx=x-w/2+1.3,sz=z+d/2-2.1;
      obstacles.push([sx,0,sz,.16,2.72,.16]);
      box(0x283654,sx,1.36,sz,.13,2.72,.13);
      if (typeof document !== 'undefined') addCitySign(group,{name,detail:theme,accent:'#ffd274',at:[sx,2.5,sz+.1],width:3.55,height:1.12});
    }
    if(id===6 && block.kind==='garden') {
      for(let row=0;row<4;row++) for(let n=0;n<4;n++) {
        const px=x-6+4*n, pz=z-6+4*row;
        tree(px,pz,.06,row+n,.65);
        add(foliage,0xff9b24,px+.17,1.02,pz,.22,.54,.24);
        add(foliage,0xbd4934,px-.14,.86,pz+.1,.22,.48,.24);
      }
    }
    if(id===8 && block.kind==='garden') {
      for(let n=-2;n<=2;n++) {
        const px=x+n*4.3,pz=z+3;
        obstacles.push([px,0,pz,3,1.02,1.3],[px,2.56,pz,3.5,.2,2.3]);
        box(0x9c583a,px,.53,pz,3,.98,1.3);
        for(const dx of [-1.46,1.46]) box(0x55455d,px+dx,1.33,pz,.09,2.6,.09);
        for(let j=-3;j<=3;j++) {
          box(j%2?0xfff3c1:color,px+j*.5,2.66,pz,.5,.2,2.3);
          add(foliage,[0x79af50,0xf6ba48,0xf04d39][n+2>2?1:n+2],px+j*.38,1.17,pz,.45,.45,.5);
        }
      }
    }
    if(id===0 && iz===0) {
      const cx=x-w/2+2.1;
      obstacles.push([cx,0,z,.65,12,.65]);
      box(0x374760,cx,6,z,.65,12,.65);
      box(0xf69a2b,cx+3,12,z,12,.55,.56);
      box(0x2a384c,cx+7,10,z,.05,4,.05);
      box(0xfcd166,cx+7,8,z,1.4,.87,1.4);
    }
    if(id===9 || id===2 || id===1) {
      const edge=z-d/2+1;
      for(let n=0;n<12;n++) {
        const px=x-8+n*1.45, py=5+Math.abs(n-5.5)*.16;
        box(n%2?color:0xffdf8a,px,py,edge,.53,.65,.045);
        add(blockMesh,0x43435d,px,py+.34,edge,1.5,.038,.035,false,0,n<6?-.11:.11);
      }
    }
  }
  for (const [i,{kind,x,z,w,d,h,base=0}] of plan.landings.entries()) {
    const accent = [0x00a9a5,0xf44858,0x5b45aa,0xff932e][i%4];
    const steel = 0x30284a;
    // The collision height h is the only upper face. Splitting the cap from
    // its support avoids coincident surfaces across the entire landing.
    const cap = .065;
    box(kind==='penthouse'?0xffedce:steel,x,(h-cap+base)/2,z,w,h-cap-base,d,true);
    box(accent,x,h-cap/2,z,w+.04,cap,d+.04);
    if(kind==='awning') {
      for(let j=0;j<8;j+=2) box(0xfff2d5,x+w*((j+.5)/8-.5),h-.032,z,w/8,.098,d+.06);
    } else if(kind==='balcony' || kind==='bridge') {
      const bridge=kind==='bridge';
      for(const side of [-1,1]) {
        const px=bridge?x:x+side*(w/2-.08);
        const pz=bridge?z+side*(d/2-.08):z;
        for(const end of [-.32,.32])
          box(steel,px+(bridge?w*end:0),h+.34,pz+(bridge?0:d*end),.07,.68,.07);
        box(0xffcf54,px,h+.68,pz,bridge?w*.76:.09,.09,bridge?.09:d*.76);
      }
    } else {
      box(0x324663,x,h-1,z,w+.04,.86,d+.04);
      box(0x384157,x,h+1.1,z,.05,2.2,.05);
      for(const y of [1.65,2]) box(0x384157,x,h+y,z,1,.04,.04);
    }
  }
  for(const [i,b] of plan.buildings.entries()) {
    if(b.front==='west') continue;
    const side=b.front==='north'?-1:1;
    const wall=b.z+side*b.d/2;
    // Use the solid spandrel above the windows on the side clear of the awning.
    const awning=plan.landings.find(l=>l.kind==='awning' && Math.abs(l.z-wall-side*.92)<.01 && Math.abs(l.x-b.x)<b.w/2);
    const x=b.x+(awning && awning.x>b.x?-1:1)*(b.w/2-.68);
    const y=2.78;
    box(0xfff4da,x,y,wall+side*.19,.84,.49,.42);
    box(0x38334f,x,y-.26,wall+side*.22,.92,.078,.51);
    for(let j=0;j<4;j++) box(0x495463,x,y-.14+.09*j,wall+side*.405,.62,.04,.035);
    if(b.style==='rowhouse') {
      box(0xfadba8,b.x,.05,wall+side*.42,1.4,.06,.84);
      for(const sign of [-1,1]) {
        const gx=b.x+sign*b.w*.32;
        box(0x54874d,gx,.22,wall+side*.38,b.w*.31,.4,.54);
        for(let j=-2;j<=2;j++) box(0xffedd2,gx+j*b.w*.06,.38,wall+side*.72,.09,.76,.06);
        box(0xfce1ba,gx,.55,wall+side*.72,b.w*.31,.08,.08);
      }
    }
    if(b.style==='rowhouse'||b.style==='apartment') {
      const mx=b.x+(i%2?1:-1)*b.w*.24;
      box(0x38334f,mx,.58,wall+side*.35,.085,1,.085);
      box(0xd53f38,mx,1.18,wall+side*.35,.66,.46,.38);
      box(0x282838,mx,1.24,wall+side*.55,.47,.08,.03);
    }
  }
  for(const {x,z,w,d,ix,iz} of plan.blocks) {
    const bx=x-w/2+.64, bz=z+3;
    obstacles.push([bx,.12,bz,.57,.9,.57]);
    add(cylinder,0x127568,bx,.56,bz,.56,.88,.56);
    box(0x293c42,bx,1,bz,.61,.08,.61);
    add(foliage,0x3f3a4c,bx,.34,bz+.63,.56,.6,.5);
    box(0xffe4af,bx+.38,.13,bz+.84,.18,.01,.28);
    if((ix+iz)%3===1) {
      bench(bx+1,z,.12,1);
      obstacles.push([bx+1,2.57,z,3.55,.16,1.36]);
      for(const side of [-1,1])obstacles.push([bx+1+side*1.55,.12,z,.12,2.5,.12]);
      for(const end of [-1,1]) box(0x263858,bx+1+end*1.55,1.37,z,.09,2.5,.09);
      box(0x0d9299,bx+1,2.65,z,3.55,.16,1.36,true);
      box(0xffcc47,bx+1,2.31,z,3.15,.39,.1);
    }
    const wireZ=z-d/2+.49;
    // Leave the initial camera sightline open between Chico and the street.
    const span=ix===3&&iz===4?w*.77:w*.56;
    for(const sign of [-1,1])obstacles.push([x+sign*span*.5,0,wireZ,.13,5.2,.13]);
    box(0x333143,x,5.1,wireZ,span,.035,.035);
    for(const sign of [-1,1]) box(0x54474b,x+sign*span*.5,2.6,wireZ,.09,5.2,.09);
  }
  const color = new THREE.Color();
  for (const { geometry, material, shadow, pieces } of batches.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, pieces.length);
    pieces.forEach(({matrix, color: hex}, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setHex(hex));
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    // Allow the leaf shader to move vertices sideways on impact.
    staticBounds(mesh,material===leaf?.3:0);
    group.add(mesh);
  }
}
