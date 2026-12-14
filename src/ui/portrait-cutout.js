import chicoImage from '../assets/menu/chiconerd-expressoes.webp';

const frames = ['neutro', 'feliz', 'irritado', 'surpreso', 'assustado', 'pensativo'];
const images = new Map();
const masks = new Map();

function load(url) {
  if (!images.has(url)) images.set(url, new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  }));
  return images.get(url);
}

export function portraitCutout(speaker, expression, portrait, fullBody = false) {
  const chico = speaker === 'ChicoNerd';
  if (!chico && !['Nami', 'Levi Feras'].includes(speaker)) return null;
  const frame = Math.max(0, frames.indexOf(expression));
  const key = chico ? chicoImage + frame : portrait && portrait + (fullBody ? '#full' : '#portrait');
  if (!key) return null;
  if (!masks.has(key)) masks.set(key, load(chico ? chicoImage : portrait).then((image) => {
    let x = 0, y = 0, w = image.width, h = image.height;
    if (chico) {
      w = Math.floor(w / 3) - 4; h = Math.floor(h / 2) - 4;
      x = 2 + Math.round((frame % 3) * image.width / 3);
      y = 2 + Math.floor(frame / 3) * image.height / 2;
    } else if (speaker === 'Levi Feras') {
      [x, y, w, h] = [103, 105, 267, 271];
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
    const bitmap = ctx.getImageData(0, 0, w, h);
    const { data } = bitmap;
    const queue = new Uint32Array(w * h);
    const outside = new Uint8Array(w * h);
    let tail = 0;
    const visit = (i) => {
      const k = i * 4;
      if (outside[i]) return;
      const r = data[k], g = data[k + 1], b = data[k + 2];
      const low = Math.min(r, g, b);
      const difference = Math.max(r, g, b) - low;
      const nearBackground = speaker === 'Nami' ? low > 219 && difference < 23
        : speaker === 'Levi Feras' ? low > 172 && difference < 39 : low > 92 && difference < 13;
      if (data[k + 3] > 30 && !nearBackground) return;
      data[k + 3] = 0;
      outside[i] = 1;
      queue[tail++] = i;
    };
    for (let a = 0; a < w; a++) { visit(a); visit((h - 1) * w + a); }
    for (let a = 1; a < h - 1; a++) { visit(a * w); visit(a * w + w - 1); }
    for (let head = 0; head < tail; head++) {
      const i = queue[head];
      if (i % w) visit(i - 1);
      if (i % w < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < (h - 1) * w) visit(i + w);
    }
    for (let i = w + 1; i < w * (h - 1) - 1; i++) {
      const j = i * 4;
      if (!data[j + 3] || ![i - 1, i + 1, i - w, i + w].some((index) => outside[index])) continue;
      const low = Math.min(data[j], data[j + 1], data[j + 2]);
      const span = Math.max(data[j], data[j + 1], data[j + 2]) - low;
      if (low > 184 && span < 36) data[j + 3] = Math.round(data[j + 3] * .32);
    }
    ctx.putImageData(bitmap, 0, 0);
    if (fullBody) return canvas;
    const face = document.createElement('canvas');
    face.width = face.height = 512;
    const faceCtx = face.getContext('2d');
    if (speaker === 'Nami') faceCtx.drawImage(canvas, 210, 0, 141, 178, 52, 7, 402, 505);
    else faceCtx.drawImage(canvas, 6, 6, 500, 506);
    return face;
  }));
  return masks.get(key);
}
