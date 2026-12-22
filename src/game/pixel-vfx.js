import * as THREE from 'three';
import { clamp } from '../engine/math';
import { seededRandom } from '../engine/random';

export const pixelEffects = {
  limit: 144,
  size: 16,
  frames: 6,
  kinds: {
    dust: { row: 0, life: 0.39, gravity: -0.72, lift: 0.45, width: 0.54 },
    smoke: { row: 1, life: 0.52, gravity: -0.73, lift: 0.36, width: 0.67 },
    impact: { row: 2, life: 0.33, gravity: 6, lift: 1.76, width: 0.49 },
    sparks: { row: 3, life: 0.29, gravity: 16, lift: 3.9, width: 0.27 },
    speed: { row: 4, life: 0.19, gravity: 0, lift: 0, width: 0.72 },
    steam: { row: 5, life: 0.77, gravity: -0.5, lift: 0.79, width: 0.49 },
    star: { row: 7, life: .38, gravity: 6, lift: 2.1, width: .27 },
    lobster: { row: 8, life: .42, gravity: 6, lift: 1.8, width: .32 },
    wall: { row: 6, life: 0.35, gravity: 9, lift: 1.7, width: 0.39 },
  },
};

function spriteAtlas() {
  const { frames, size, kinds } = pixelEffects;
  const colors = [
    ['#bda997', '#8a7d9d', '#ebc9a8'],
    ['#8a89ac', '#53627e', '#c7bdca'],
    ['#ffe7a8', '#d17645', '#fff7c9'],
    ['#ffeb93', '#ffc34d', '#ffffff'],
    ['#81e6ed', '#4385bd', '#f0ffff'],
    ['#afc5cf', '#7396ac', '#d8dce1'],
    ['#82eaf2', '#4a9fdd', '#c7fcf8'],
  ];
  const canvas = document.createElement('canvas');
  canvas.width = frames * size;
  canvas.height = Object.keys(kinds).length * size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(81924);
  for (const { row } of Object.values(kinds))
    for (let f = 0; f < frames; f++) {
      const cx = f * size,
        cy = row * size;
      ctx.save();
      ctx.translate(cx, cy);
      if (row === 7) {
        ctx.translate(8,8);
        ctx.rotate(f*.23);
        ctx.fillStyle='#ffd323';
        ctx.beginPath();
        for(let i=0;i<10;i++) {
          const r=i%2?3:7;
          ctx.lineTo(r*Math.sin(i*Math.PI/5),-r*Math.cos(i*Math.PI/5));
        }
        ctx.fill();
      } else if (row === 8) {
        ctx.fillStyle='#ff3927';
        ctx.fillRect(6,5,4,8);
        ctx.fillRect(5,13,6,2);
        for(const x of [1,11]) {
          ctx.fillRect(x,2+f%2,4,4);
          ctx.fillRect(x+1,5,2,3);
          ctx.fillRect(x+1,7,4,1);
          ctx.fillRect(x<5?4:10,9,2,2);
        }
        ctx.fillStyle='#fff4bf';
        ctx.fillRect(6,6,1,2);
        ctx.fillRect(9,6,1,2);
      } else if (row === 3 || row === 4 || row === 6) {
        for (let j = 0; j < 7 - f; j++) {
          const x = Math.floor(2 + random() * 11),
            y = Math.floor(2 + random() * 11);
          ctx.fillStyle = colors[row][j % 3];
          ctx.fillRect(x, y, row === 4 ? Math.min(15 - x, 6) : 1 + (j % 2), 1 + (j % 3));
          if (j < 3) ctx.fillRect(x - 1, y + 2, 2, 1);
        }
      } else {
        const radius = 2.8 + f * 0.9;
        for (let y = 0; y < size; y++)
          for (let x = 0; x < size; x++) {
            const d = Math.hypot(x - 7.5, (y - 7.5) * 1.17);
            if (d > radius * (0.68 + random() * 0.4) || (f > 2 && random() < f * 0.047)) continue;
            ctx.fillStyle = colors[row][x % 4 === 1 && y % 3 ? 1 : d < radius * 0.42 ? 2 : 0];
            ctx.fillRect(x, y, 1, 1);
          }
      }
      ctx.restore();
    }
  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createPixelVfx(scene, camera, capacity = pixelEffects.limit) {
  const map = spriteAtlas();
  const model = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = model.index;
  geometry.setAttribute('position', model.attributes.position);
  geometry.setAttribute('uv', model.attributes.uv);
  const centers = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  const params = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
    THREE.DynamicDrawUsage,
  );
  geometry.setAttribute('centerPoint', centers);
  geometry.setAttribute('particle', params);
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      sheet: { value: map },
      frames: { value: pixelEffects.frames },
      rows: { value: Object.keys(pixelEffects.kinds).length },
    },
    vertexShader: `
      attribute vec3 centerPoint;
      attribute vec4 particle;
      varying vec2 vUv;
      varying vec3 vFrame;
      void main() {
        vUv = uv;
        vFrame = particle.yzw;
        vec4 center = modelViewMatrix * vec4(centerPoint,1.0);
        center.xy += position.xy * particle.x;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform sampler2D sheet;
      uniform float frames;
      uniform float rows;
      varying vec2 vUv;
      varying vec3 vFrame;
      void main() {
        vec2 pixel = (floor(vUv * 15.999) + .5) / 16.0;
        vec4 texel = texture2D(sheet, vec2((vFrame.x + pixel.x) / frames, 1.0 - (vFrame.y + 1.0 - pixel.y) / rows));
        if (texel.a < .15) discard;
        gl_FragColor = vec4(texel.rgb, texel.a * vFrame.z);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
  const billboards = new THREE.Mesh(geometry, material);
  billboards.frustumCulled = false;
  billboards.renderOrder = 2;
  scene.add(billboards);
  const free = Array.from({ length: capacity }, () => ({
    at: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
  }));
  const active = [];
  return {
    emit(kind, x, y, z, n = 1, power = 1, heading) {
      const spec = pixelEffects.kinds[kind];
      if (!spec) return;
      for (let i = 0; i < n && free.length; i++) {
        const item = free.pop();
        item.spec = spec;
        item.age = 0;
        item.life = spec.life * (0.82 + Math.random() * 0.36);
        item.width = spec.width * (0.75 + power * 0.25);
        const angle = Math.random() * Math.PI * 2;
        const scatter = (0.35 + Math.random() * 0.65) * power;
        item.at.set(x + (Math.random() - 0.5) * 0.25, y, z + (Math.random() - 0.5) * 0.25);
        item.velocity.set(
          Math.sin(angle) * scatter,
          spec.lift * (0.72 + Math.random() * 0.46),
          Math.cos(angle) * scatter,
        );
        if (heading) item.velocity.addScaledVector(heading, kind === 'speed' ? 0.22 : 0.15);
        active.push(item);
      }
    },
    update(dt) {
      let amount = 0;
      for (let i = active.length - 1; i >= 0; i--) {
        const item = active[i];
        item.age += dt;
        if (item.age >= item.life) {
          active[i] = active.at(-1);
          active.pop();
          free.push(item);
          continue;
        }
        const progress = item.age / item.life;
        item.velocity.y -= item.spec.gravity * dt;
        item.at.addScaledVector(item.velocity, dt);
        if (item.at.distanceToSquared(camera.position) > 62 ** 2) continue;
        centers.setXYZ(amount, item.at.x, item.at.y, item.at.z);
        params.setXYZW(
          amount,
          item.width * (0.62 + progress * 0.81),
          Math.min(pixelEffects.frames - 1, Math.floor(progress * pixelEffects.frames)),
          item.spec.row,
          clamp((1 - progress) * 1.55, 0, 1),
        );
        amount++;
      }
      geometry.instanceCount = amount;
      centers.needsUpdate = params.needsUpdate = amount > 0;
    },
    dispose() {
      map.dispose();
    },
  };
}
