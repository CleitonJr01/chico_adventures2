import * as THREE from 'three';

// One four-metre tile, shared by all instances. The darker texels skew
// toward violet like the ink in the character art. Values are linear.
export function cityTile(surface: 'wall' | 'street') {
  const size = 64;
  const texels = new Uint8Array(size * size * 4).fill(255);
  function dab(x: number, y: number, width: number, height: number, shade: number) {
    for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) {
      const k = ((j & 63) * size + (i & 63)) * 4;
      texels[k] = 255 - shade;
      texels[k + 1] = 255 - shade;
      texels[k + 2] = 255 - shade * .68;
    }
  }
  let seed = 77;
  const pick = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed * n / 4294967296);
  };
  if (surface === 'wall') {
    // Staggered brickwork under painted stucco, with broken mortar lines.
    for (let row = 0; row < 8; row++) for (let col = 0; col < 4; col++) {
      const x = 16 * col + (row % 2) * 8, y = 8 * row;
      dab(x, y, 16, 8, pick(4) * 7);
      if (pick(3)) {
        dab(x, y, 5 + pick(12), 1, 59);
        dab(x, y, 1, 1 + pick(7), 45);
        dab(x + 1, y + 1, 6, 1, 0);
      }
    }
  } else {
    for (let i = 0; i < size; i += 32) {
      dab(i, 0, 1, size, 48);
      dab(0, i, size, 1, 48);
      dab(i + 1, i + 1, 7, 1, 0);
    }
  }
  for (let i = 0; i < (surface === 'wall' ? 32 : 128); i++) {
    const x = pick(size), y = pick(size), width = 1 + pick(4);
    dab(x, y, width, 1, 28 + pick(45));
    if (width > 2) dab(x + 1, y + 1, width - 2, 1, 40);
  }
  const map = new THREE.DataTexture(texels, size, size);
  map.name = 'Itabuna · ' + surface;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.NearestFilter;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

export function cityPaint(surface: 'wall' | 'street') {
  const material = new THREE.MeshStandardMaterial({ map: cityTile(surface), roughness: .94 });
  // Project in metres so an office tower and a shop use the same pixel size.
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vec3 p = (instanceMatrix * vec4(position, 1.)).xyz;
      vec3 axis = abs(mat3(instanceMatrix) * normal);
      vMapUv = .25 * (axis.y > max(axis.x, axis.z) ? p.xz : vec2(axis.x > axis.z ? p.z : p.x, p.y));
    `);
  };
  return material;
}
