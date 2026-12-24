import {cargoPaint,deliveryTruck} from './delivery-truck.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ink = 0x25203a;
const glass = 0x344b80;
const rubber = 0x282336;
const trim = 0x918590;
const cream = 0xffe6c6;

export function createVehicleWorkshop() {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const wheelShape = new THREE.CylinderGeometry(1, 1, 1, 20).rotateZ(Math.PI / 2);
  const plane = new THREE.PlaneGeometry(1, 1);
  const palette = new Map();
  const signs = new Map();
  const bodyMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.38,
    side: THREE.DoubleSide,
  });

  bodyMaterial.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 v=normalize(vViewPosition);
      float coat=pow(1.-clamp(dot(normal,v),0.,1.),3.);
      vec3 skyRay=transformDirectionByInverseViewMatrix(reflect(-v,normal),viewMatrix);
      float skyline=smoothstep(.01,.1,skyRay.y)*(1.-smoothstep(.16,.32,skyRay.y));
      outgoingLight+=vec3(.55,.72,.98)*(.08*coat+.064*skyline);
      #include <opaque_fragment>`);
  };
  function material(color, emissive = false) {
    const key = color + (emissive ? '/light' : '');
    if (!palette.has(key))
      palette.set(
        key,
        new THREE.MeshStandardMaterial({
          color,
          metalness: color===trim||color===0xaea2a5?.48:0,
          roughness: color===rubber?.92:.46,
          emissive: emissive ? color : 0,
          emissiveIntensity: emissive ? 0.64 : 0,
        }),
      );
    return palette.get(key);
  }

  function box(parent, color, w, h, d, x, y, z, emissive = false) {
    const mesh = new THREE.Mesh(unit, material(color, emissive));
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function surface(parent, color, points, faces) {
    const center = new THREE.Vector3();
    const vertices = points.map((point) => new THREE.Vector3(...point));
    for (const vertex of vertices) center.add(vertex);
    center.divideScalar(vertices.length);
    const out = [];
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      normal = new THREE.Vector3();
    for (const face of faces) {
      const [first, second, third] = face.map((index) => vertices[index]);
      a.subVectors(second, first);
      b.subVectors(third, first);
      normal.crossVectors(a, b);
      const reverse = face.length > 3 && normal.dot(a.copy(first).sub(center)) < 0;
      for (let i = 1; i < face.length - 1; i++) {
        const indices = reverse ? [face[0], face[i + 1], face[i]] : [face[0], face[i], face[i + 1]];
        for (const index of indices) out.push(...points[index]);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material(color));
    parent.add(mesh);
    return mesh;
  }

  // Each station describes the sculpted width of the lower sill and shoulder.
  function shell(parent, color, sections) {
    const points = [];
    for (const [z, width, floor, shoulder, top] of sections) {
      points.push(
        [-width * 0.84, floor, z],
        [width * 0.84, floor, z],
        [width, shoulder, z],
        [width * 0.83, top, z],
        [-width * 0.83, top, z],
        [-width, shoulder, z],
      );
    }
    const rings = sections.length;
    const faces = [[5, 4, 3, 2, 1, 0]];
    for (let row = 0; row < rings - 1; row++) {
      for (let edge = 0; edge < 6; edge++) {
        const index = row * 6 + edge;
        const next = row * 6 + ((edge + 1) % 6);
        faces.push([index, next, next + 6, index + 6]);
      }
    }
    faces.push([0, 1, 2, 3, 4, 5].map((index) => index + (rings - 1) * 6));
    return surface(parent, color, points, faces);
  }

  function panel(parent, color, corners) {
    return surface(parent, color, corners, [[0, 1, 2, 3]]);
  }

  function sign(parent, text, color, background, w, h, x, y, z, yaw = 0) {
    const key = text + color + background;
    if (!signs.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 40;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, 128, 40);
      ctx.font = '900 26px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(text, 64, 22, 119);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.magFilter = THREE.NearestFilter;
      signs.set(key, new THREE.MeshBasicMaterial({ map }));
    }
    const face = new THREE.Mesh(plane, signs.get(key));
    face.position.set(x, y, z);
    face.scale.set(w, h, 1);
    face.rotation.y = yaw;
    parent.add(face);
  }

  let cargoMaterial,truckWheel;
  // One shared wheel mesh, with a bevel on the rubber and a recessed hub.
  function makeTruckWheel(){
    const pieces=[];
    function cylinder(r,depth,x,color,y=0,z=0,segments=24){
      const geo=new THREE.CylinderGeometry(r,r,depth,segments).toNonIndexed()
        .rotateZ(Math.PI/2).translate(x,y,z);
      const tint=new THREE.Color(color);
      const colors=new Float32Array(geo.attributes.position.count*3);
      for(let j=0;j<colors.length;j+=3)tint.toArray(colors,j);
      geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
      pieces.push(geo);
    }
    cylinder(.435,.29,0,rubber);
    cylinder(.407,.332,0,0x302b3e);
    cylinder(.298,.34,0,ink);
    cylinder(.269,.35,0,0xb3b8c2);
    cylinder(.23,.356,0,0x697183);
    cylinder(.13,.38,0,0xb8bdc5);
    cylinder(.078,.396,0,ink);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      cylinder(.037,.008,.18,ink,.187*Math.cos(a),.187*Math.sin(a),8);
      cylinder(.014,.014,.195,cream,.105*Math.cos(a),.105*Math.sin(a),6);
    }
    const wheel=mergeGeometries(pieces);
    for(const piece of pieces)piece.dispose();
    return new THREE.Mesh(wheel,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.64}));
  }

  function addWheel(root, spec, side, forward, radius, wide) {
    const [w, , d] = spec.size;
    const hub = new THREE.Group();
    hub.position.set(side * w, radius, forward * d);
    root.add(hub);
    root.userData.wheels.push({ hub, radius });
    if(spec.model==='truck'){
      truckWheel??=makeTruckWheel();
      const wheel=truckWheel.clone();
      if(side<0)wheel.rotation.y=Math.PI;
      hub.add(wheel);
      return;
    }
    const tire = new THREE.Mesh(wheelShape, material(rubber));
    tire.scale.set(wide, radius, radius);
    hub.add(tire);
    const rim = new THREE.Mesh(wheelShape, material(0x595364));
    rim.scale.set(wide + 0.019, radius * 0.56, radius * 0.56);
    hub.add(rim);
    const center = new THREE.Mesh(wheelShape, material(0xaea2a5));
    center.scale.set(wide + 0.025, radius * 0.16, radius * 0.16);
    hub.add(center);
  }

  function lights(body, frontHeight, bumperColor = trim, frontZ = 0.485) {
    box(body, bumperColor, 0.935, 0.12, 0.038, 0, frontHeight - 0.112, frontZ - 0.005);
    box(body, ink, 0.39, 0.11, 0.026, 0, frontHeight, frontZ + 0.006);
    box(body, trim, 0.29, 0.016, 0.018, 0, frontHeight - 0.006, frontZ + 0.022);
    box(body,cream,.215,.06,.019,0,frontHeight-.108,frontZ+.024);
    for(const side of [-1,1]){
      box(body,0x85939e,.327,.009,.012,0,frontHeight+side*.031,frontZ+.024);
      box(body,0xffa23d,.041,.061,.03,side*.427,frontHeight,frontZ+.003);
      box(body,0xffd488,.054,.041,.021,side*.418,frontHeight,-.503);
      box(body, 0xc1b2b4, 0.19, 0.129, 0.029, side * 0.326, frontHeight, frontZ);
      box(body, 0xc6edf8, 0.155, 0.094, 0.025, side * 0.326, frontHeight, frontZ + 0.012, true);
      box(body, 0xb8254d, 0.152, 0.088, 0.025, side * 0.365, frontHeight, -0.487, true);
    }
  }

  function cab(body, color, rear, front, base, top) {
    const low = 0.403,
      high = 0.322;
    const topRear = rear + 0.05,
      topFront = front - 0.112;
    const points = [
      [-low, base, rear],
      [low, base, rear],
      [low, base, front],
      [-low, base, front],
      [-high, top, topRear],
      [high, top, topRear],
      [high, top, topFront],
      [-high, top, topFront],
    ];
    surface(body, color, points, [
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [0, 4, 5, 1],
      [3, 2, 6, 7],
      [0, 3, 7, 4],
      [1, 5, 6, 2],
    ]);
    for (const side of [-1, 1]) {
      const outer = low - 0.012;
      const inner = high + 0.011;
      const quad = [
        [outer * side, base + 0.064, rear + 0.043],
        [outer * side, base + 0.064, front - 0.043],
        [inner * side, top - 0.049, topFront - 0.018],
        [inner * side, top - 0.049, topRear + 0.018],
      ];
      panel(body, glass, side > 0 ? quad.reverse() : quad);
    }
    panel(body, glass, [
      [-0.342, base + 0.05, front - 0.008],
      [0.342, base + 0.05, front - 0.008],
      [0.281, top - 0.043, topFront + 0.014],
      [-0.281, top - 0.043, topFront + 0.014],
    ]);
    panel(body, 0x445884, [
      [0.306, base + 0.05, rear + 0.003],
      [-0.306, base + 0.05, rear + 0.003],
      [-0.274, top - 0.054, topRear - 0.004],
      [0.274, top - 0.054, topRear - 0.004],
    ]);
  }

  function passengerCar(body, spec) {
    const c = spec.color;
    const taxi = spec.model === 'taxi';
    const pickup = spec.model === 'pickup';
    const top = taxi ? 0.816 : 0.982;
    const line = taxi ? 0.491 : 0.55;
    shell(body, c, [
      [-0.482, 0.433, 0.165, 0.3, line - 0.09],
      [-0.356, 0.49, 0.12, 0.31, line],
      [0.164, 0.463, 0.13, 0.32, line + 0.015],
      [0.401, 0.49, 0.151, 0.31, line - 0.088],
      [0.481, 0.454, 0.184, 0.31, line - 0.11],
    ]);
    cab(body, c, pickup ? -0.084 : -0.297, pickup ? 0.225 : 0.175, line - 0.015, top);
    lights(body, line - 0.163);

    for (const side of [-1, 1]) {
      box(body, ink, 0.018, 0.026, 0.12, side * 0.449, line - 0.039, 0.004);
      box(body, c, 0.095, 0.071, 0.088, side * 0.446, line + 0.058, 0.131);
      for (const z of [-0.297, 0.285]) box(body, c, 0.065, 0.11, 0.215, side * 0.442, line - 0.139, z);
    }
    if (taxi) {
      box(body, cream, 0.47, 0.16, 0.128, 0, 0.89, -0.025);
      sign(body, 'TÁXI', '#221722', '#ffe8bf', 0.44, 0.126, 0, 0.887, 0.041);
      sign(body, 'TÁXI', '#221722', '#ffe8bf', 0.44, 0.126, 0, 0.887, -0.091, Math.PI);
      for (const side of [-1, 1])
        for (let i = 0; i < 6; i++) {
          box(
            body,
            0x1d2030,
            0.022,
            0.038,
            0.043,
            side * 0.463,
            0.379 + (i % 2) * 0.038,
            -0.174 + i * 0.043,
          );
        }
    } else if (spec.model !== 'suv') {
      for (const side of [-1, 1]) {
        box(body, c, 0.065, 0.18, 0.044, side * 0.3, line + 0.059, -0.398);
        if (pickup) box(body, c, 0.07, 0.087, 0.29, side * 0.395, line + 0.022, -0.315);
      }
      if (pickup) box(body, 0x492958, 0.7, 0.025, 0.245, 0, line + 0.003, -0.325);
      shell(body, pickup ? 0x602cc4 : 0xd62b37, [
        [-0.487, 0.439, line + 0.132, line + 0.158, line + 0.168],
        [-0.383, 0.395, line + 0.093, line + 0.126, line + 0.129],
      ]);
    }
  }

  function cityBus(body, spec) {
    const c = spec.color;
    const paint = 0xf1dccc;
    shell(body, paint, [
      [-0.489, 0.445, 0.14, 0.61, 0.966],
      [-0.427, 0.48, 0.113, 0.56, 0.993],
      [0.383, 0.478, 0.113, 0.56, 0.993],
      [0.489, 0.434, 0.16, 0.56, 0.95],
    ]);
    box(body, c, 0.83, 0.061, 0.93, 0, 0.969, -0.004);
    box(body, c, 0.871, 0.12, 0.043, 0, 0.32, 0.479);
    box(body, c, 0.87, 0.13, 0.043, 0, 0.523, 0.484);
    box(body, glass, 0.812, 0.34, 0.025, 0, 0.683, 0.493);
    box(body, 0x435e95, 0.054, 0.343, 0.024, -0.146, 0.688, 0.5);
    box(body, ink, 0.81, 0.11, 0.032, 0, 0.882, 0.48);
    sign(body, spec.model === 'van' ? 'ENTREGAS' : 'ÔNIBUS', '#ffdf5d', '#282137', 0.768, 0.09, 0, 0.887, 0.5);
    lights(body, 0.29, 0x9f8fa0);
    for (const side of [-1, 1]) {
      box(body, c, 0.026, 0.105, 0.912, side * 0.453, 0.348, -0.016);
      for (let i = 0; i < 4; i++) {
        const z = -0.35 + i * 0.163;
        panel(body, 0x897c93, [
          [side * 0.488, 0.56, z - 0.073],
          [side * 0.488, 0.56, z + 0.073],
          [side * 0.437, 0.838, z + 0.073],
          [side * 0.437, 0.838, z - 0.073],
        ]);
        panel(body, glass, [
          [side * 0.487, 0.575, z - 0.064],
          [side * 0.487, 0.575, z + 0.064],
          [side * 0.442, 0.824, z + 0.064],
          [side * 0.442, 0.824, z - 0.064],
        ]);
      }
      box(body, ink, 0.027, 0.45, 0.154, side * 0.453, 0.529, 0.352);
      box(body, glass, 0.028, 0.333, 0.094, side * 0.468, 0.573, 0.352);
      box(body, paint, 0.027, 0.44, 0.016, side * 0.481, 0.53, 0.352);
      box(body, ink, 0.09, 0.153, 0.059, side * 0.444, 0.735, 0.463);
      sign(
        body,
        spec.model === 'van' ? 'EXPRESSO' : '04 SINAL',
        '#ffe479',
        '#2a2641',
        0.25,
        0.058,
        side * 0.468,
        0.259,
        -0.225,
        (side * Math.PI) / 2,
      );
    }
  }

  function create(spec) {
    const root = new THREE.Group();
    root.name = 'street-' + spec.model;
    root.userData.model = spec.model;
    root.userData.wheels = [];
    const body = new THREE.Group();
    body.scale.set(...spec.size);
    body.name='suspension';
    root.add(body);
    const tall = ['bus','van','truck'].includes(spec.model);
    if(spec.model==='truck'){
      cargoMaterial??=cargoPaint();
      deliveryTruck(body,spec.color,cargoMaterial,{box,panel,surface,sign});
    }else if (tall) cityBus(body, spec);
    else passengerCar(body, spec);
    for (const side of [-0.411, 0.411])
      for (const z of spec.model==='truck'?[-.335,-.153,.322]:[-.298,.281])
        addWheel(root, spec, side, z, tall ? 0.435 : 0.325, tall ? 0.34 : 0.235);
    const solid = body.children.filter(
      ({ material: paint }) => !paint.map && paint.emissiveIntensity === 0,
    );
    const pieces = solid.map((part) => {
      const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      geometry.deleteAttribute('uv');
      part.updateMatrix();
      geometry.applyMatrix4(part.matrix);
      const color = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < color.length; i += 3) part.material.color.toArray(color, i);
      geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
      body.remove(part);
      if (part.geometry !== unit) part.geometry.dispose();
      return geometry;
    });
    const chassis=new THREE.Mesh(mergeGeometries(pieces),bodyMaterial);
    chassis.name='vehicle-shell';
    chassis.castShadow=true;
    body.add(chassis);
    for (const piece of pieces) piece.dispose();
    root.traverse((node) => {
      if (node.isMesh) node.receiveShadow = true;
    });
    return root;
  }

  return { box, create };
}
