import * as THREE from 'three';

export function createCivilianFaces() {
  const moods = ['neutral', 'happy', 'surprised', 'angry', 'worried'];
  const tileWidth = 48;
  const atlas = document.createElement('canvas');
  atlas.width = tileWidth * moods.length;
  atlas.height = 38;
  const ctx = atlas.getContext('2d');

  for (const [i, mood] of moods.entries()) {
    ctx.save();
    ctx.translate(i * tileWidth, 0);
    ctx.fillStyle = '#2c1a1e';
    for (const x of [13, 31]) {
      if (mood === 'happy') {
        ctx.fillRect(x, 13, 5, 2);
        ctx.fillRect(x - 2, 15, 2, 5);
        ctx.fillRect(x + 5, 15, 2, 5);
      } else {
        const wider = mood === 'surprised' ? 1 : 0;
        ctx.fillRect(x - wider, 13 - wider, 5 + wider * 2, 12 + wider * 2);
      }
      const slant = mood === 'angry' ? (x < 20 ? 1 : -1) : mood === 'worried' ? (x < 20 ? -1 : 1) : 0;
      for (let dot = 0; dot < 8; dot++) ctx.fillRect(x - 2 + dot, 7 + Math.floor(dot / 3) * slant, 1, 2);
    }
    ctx.fillStyle = '#985036';
    if (mood === 'happy') {
      ctx.fillRect(20, 29, 8, 2);
      ctx.fillRect(18, 27, 2, 2);
      ctx.fillRect(28, 27, 2, 2);
    } else if (mood === 'surprised') {
      ctx.fillRect(21, 27, 6, 6);
      ctx.fillRect(20, 30, 8, 4);
    } else {
      ctx.fillRect(21, 30, 6, 2);
      if (mood === 'worried') {
        ctx.fillStyle = '#74bfd8';
        ctx.fillRect(39, 8, 2, 4);
        ctx.fillRect(38, 11, 4, 4);
      }
    }
    ctx.restore();
  }

  const map = new THREE.CanvasTexture(atlas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.NearestFilter;
  const geometry = new THREE.PlaneGeometry(0.217, 0.184);
  map.repeat.x = 1 / moods.length;

  return (head) => {
    const face = map.clone();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: face, alphaTest: 0.5 }));
    mesh.position.set(0, 0.105, 0.153);
    head.add(mesh);
    return (mood) => {
      face.offset.x = Math.max(0, moods.indexOf(mood)) / moods.length;
    };
  };
}
