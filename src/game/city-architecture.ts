import { staticBounds } from './static-bounds';
import { cityPaint } from './city-pixels';
import * as THREE from 'three';
import { addCitySign } from './city-sign.js';

export type FacadeDirection = 'north' | 'south' | 'east' | 'west';
export type CityBuildingStyle = 'rowhouse' | 'civic' | 'shop' | 'office' | 'warehouse' | 'apartment';

export interface CityBuilding {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  front: FacadeDirection;
  style: CityBuildingStyle;
  color?: number;
  name?: string;
  roofAccess?: boolean;
}

type BoxInstance = { matrix: THREE.Matrix4; color: number };
type Box = (x: number, y: number, z: number, width: number, height: number, depth: number, color: number) => void;
type PlaceOnWall = (across: number, y: number, width: number, height: number, thickness: number, color: number, gap?: number) => void;

const FACINGS = {
  south: { dx: 0, dz: 1, yaw: 0 },
  east: { dx: 1, dz: 0, yaw: Math.PI / 2 },
  north: { dx: 0, dz: -1, yaw: Math.PI },
  west: { dx: -1, dz: 0, yaw: -Math.PI / 2 },
} satisfies Record<FacadeDirection, { dx: number; dz: number; yaw: number }>;

const PALETTES = {
  rowhouse: { walls: [0xeab99d, 0xe9cd8b, 0xaec9b6, 0xaec5d9, 0xe6b5a2], trim: 0xf6e7d0, accent: 0x406956, roof: 0xa76b55 },
  civic: { walls: [0xe8d4b0, 0xe1c6a3, 0xdcd7c7], trim: 0xffe9c9, accent: 0x626277, roof: 0x998e85 },
  shop: { walls: [0xf0d8af, 0xc8d1a8, 0xe8bd90, 0xb7cdd6], trim: 0xf0dfc7, accent: 0x377d79, roof: 0xa39d91 },
  office: { walls: [0xced4d0, 0xbfcaca, 0xded7ca], trim: 0xe2ded3, accent: 0x456979, roof: 0xa4a8a6 },
  warehouse: { walls: [0xbf846e, 0xc69b81, 0xa58e80, 0xd5c5aa], trim: 0xd5bfac, accent: 0x535d6b, roof: 0x868b8d },
  apartment: { walls: [0xe9c9a5, 0xded8bc, 0xc8d5cc, 0xd9bcb1], trim: 0xf5e8d3, accent: 0x626e82, roof: 0xa89e93 },
} satisfies Record<CityBuildingStyle, { walls: number[]; trim: number; accent: number; roof: number }>;

function shade(color: number, lightness: number) {
  return new THREE.Color(color).offsetHSL(0, 0, lightness).getHex();
}

function framedWindow(place: PlaceOnWall, across: number, y: number, width: number, height: number, trim: number, glass: number, sill: boolean) {
  place(across, y, width + 0.15, height + 0.14, 0.084, trim);
  place(across, y, width, height, 0.036, 0x3e4b53, 0.08);
  place(across, y, width - 0.09, height - 0.11, 0.017, glass, 0.111);
  place(across, y, 0.033, height - 0.08, 0.028, 0x57676b, 0.126);
  if (sill) place(across, y - height / 2 - 0.075, width + 0.29, 0.08, 0.2, trim);
}

function entrance(place: PlaceOnWall, across: number, width: number, height: number, trim: number, door: number) {
  place(across, height / 2 + 0.073, width + 0.21, height + 0.13, 0.11, trim);
  place(across, height / 2 + 0.05, width, height, 0.055, door, 0.107);
  place(across, height * 0.48, 0.032, height * 0.12, 0.045, 0xdfb877, 0.16);
  place(across, 0.037, width + 0.28, 0.074, 0.23, trim);
}

function canopy(place: PlaceOnWall, span: number, height: number, paint: number) {
  const width = Math.min(span - 0.36, 5.3);
  place(0, height, width, 0.135, 0.68, paint);
  place(0, height + 0.075, width + 0.04, 0.027, 0.72, shade(paint, 0.11));
  for (const across of [-width * 0.36, width * 0.36]) {
    place(across, height - 0.14, 0.13, 0.18, 0.5, paint);
    place(across, height - 0.245, 0.13, 0.17, 0.3, paint);
  }
}

function shutters(place: PlaceOnWall, across: number, y: number, width: number, height: number, paint: number) {
  const shutterWidth = Math.min(width * 0.29, 0.32);
  const shadow = shade(paint, -0.065);
  for (const side of [-1, 1]) {
    const offset = across + side * (width / 2 + shutterWidth / 2 + 0.067);
    place(offset, y, shutterWidth, height + 0.03, 0.081, paint);
    for (const slot of [-0.31, -0.155, 0, 0.155, 0.31]) {
      place(offset, y + slot * height, shutterWidth - 0.055, 0.024, 0.018, shadow, 0.079);
    }
  }
}

function stonework(place: PlaceOnWall, h: number, span: number, trim: number) {
  const base = Math.min(0.92, h * 0.18);
  place(0, base / 2, span - 0.02, base, 0.047, shade(trim, -0.12));
  place(0, base + 0.027, span - 0.04, 0.095, 0.088, trim);
  for (const side of [-1, 1]) {
    const across = side * Math.min(3.5, span * 0.38);
    const pilaster = Math.min(span * 0.1, 0.51);
    const level = h - 0.53;
    place(across, (level + base) / 2, pilaster, level - base, 0.15, trim);
    place(across, base + 0.16, pilaster + 0.14, 0.24, 0.22, trim);
    place(across, level - 0.15, pilaster + 0.17, 0.18, 0.23, trim);
  }
  place(0, h - 0.51, span - 0.1, 0.18, 0.23, trim);
  place(0, h - 0.29, span * 0.65, 0.2, 0.09, shade(trim, -0.14));
  place(0, h - 0.16, span * 0.34, 0.16, 0.15, trim);
}

function paintMural(group: THREE.Group, x: number, y: number, z: number, width: number, height: number, yaw: number, cacao: boolean) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(512 * height / width);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(1, canvas.height / 224);
  const shape = (fill: string, vertices: [number, number][]) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    vertices.forEach(([a, b], i) => i === 0 ? ctx.moveTo(a, b) : ctx.lineTo(a, b));
    ctx.closePath();
    ctx.fill();
  };

  ctx.fillStyle = cacao ? '#345955' : '#34455f';
  ctx.fillRect(0, 0, 512, 224);
  shape(cacao ? '#43866f' : '#4c647e', [[0, 188], [235, 0], [417, 0], [124, 224], [0, 224]]);
  shape(cacao ? '#e4b460' : '#c9725b', [[379, 224], [512, 116], [512, 224]]);
  if (cacao) {
    shape('#afd190', [[16, 119], [51, 50], [156, 31], [125, 94], [65, 128]]);
    shape('#df9a51', [[33, 159], [43, 121], [84, 92], [149, 83], [181, 103], [151, 147], [101, 176], [55, 177]]);
    shape('#f8d680', [[44, 160], [80, 129], [126, 103], [164, 98], [114, 122], [81, 149]]);
    shape('#a95842', [[69, 168], [110, 148], [148, 121], [164, 109], [143, 139], [107, 159]]);
  } else {
    shape('#e0ad62', [[30, 95], [173, 95], [190, 112], [190, 166], [175, 182], [30, 182], [11, 163], [11, 112]]);
    shape('#ebe2bc', [[31, 109], [117, 109], [117, 125], [31, 125]]);
    shape('#3b516b', [[39, 145], [51, 135], [72, 135], [84, 145], [84, 158], [72, 170], [51, 170], [39, 158]]);
    shape('#3b516b', [[134, 115], [163, 115], [163, 126], [134, 126]]);
    shape('#3b516b', [[134, 143], [163, 143], [163, 154], [134, 154]]);
    ctx.strokeStyle = '#e9c17d';
    ctx.lineWidth = 6;
    for (const radius of [21, 37, 53]) {
      ctx.beginPath();
      ctx.arc(164, 85, radius, -Math.PI * 0.96, -Math.PI * 0.52);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#f5e3b5';
  ctx.textAlign = 'left';
  ctx.font = '900 45px system-ui';
  ctx.fillText(cacao ? 'TERRA DO' : 'ITABUNA', 205, 95, 281);
  ctx.font = '900 55px system-ui';
  ctx.fillText(cacao ? 'CACAU' : 'NO AR', 205, 153, 270);
  ctx.strokeStyle = '#f0d89d';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 5, 504, 214);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, roughness: 0.92 }));
  mural.name = cacao ? 'Mural Terra do Cacau' : 'Mural Itabuna no Ar';
  mural.receiveShadow = true;
  mural.position.set(x, y, z);
  mural.rotation.y = yaw;
  group.add(mural);
}

function dressFacade(group: THREE.Group, building: CityBuilding, direction: FacadeDirection, wall: number, box: Box) {
  const { x, z, w, d, h, style } = building;
  const { trim, accent } = PALETTES[style];
  const { dx, dz, yaw } = FACINGS[direction];
  const front = building.front === direction;
  const span = dx ? d : w;
  const face = dx ? w / 2 : d / 2;
  const place: PlaceOnWall = (across, y, width, height, thickness, color, gap = 0) => {
    if (Math.abs(across) + width / 2 > span / 2 || y + height / 2 > h) return;
    const offset = face - 0.003 + gap + thickness / 2;
    box(x + dx * offset + dz * across, y, z + dz * offset - dx * across,
      dx ? thickness : width, height, dx ? width : thickness, color);
  };

  // Head, jamb, and sill form one family of details across every face of the block.
  const piers = style === 'civic' || style === 'warehouse' ? 0.23 : 0.13;
  const vertical = style === 'office' ? shade(wall, 0.062) : trim;
  for (const edge of [-1, 1]) {
    place(edge * (span / 2 - piers / 2 - 0.015), h * 0.48, piers, h * 0.9, 0.067, vertical);
  }

  const civic = style === 'civic';
  const business = style === 'shop';
  const warehouse = style === 'warehouse';
  const residence = style === 'rowhouse' || style === 'apartment';
  const groundCenter = Math.min(h * 0.42, 1.53);
  const groundWidth = Math.min(span * 0.27, business ? 2.8 : 1.72);
  const groundHeight = Math.min(h * 0.52, business ? 1.86 : 1.36);
  const doorHeight = Math.min(h * 0.71, civic ? 2.86 : 2.22);
  const shutter = warehouse && front;
  const signName = front && span > 3.2 && h > 3.2 ? building.name : undefined;
  const signWidth = Math.min(span * 0.76, 6.4);
  const signHeight = Math.min(0.74, Math.max(0.38, h - doorHeight - 0.87));
  const signY = doorHeight + 0.53 + signHeight / 2;
  const mural = civic && h > 4.8 && span > 7.2 && dx === -FACINGS[building.front].dx && dz === -FACINGS[building.front].dz;
  const muralWidth = Math.min(span * 0.47, 5.35);
  const muralHeight = 2.15;
  const muralY = 1.08 + muralHeight / 2;

  if (civic && h > 3.35) stonework(place, h, span, trim);
  if (style === 'rowhouse' && h > 3.05) {
    // Painted plaster over a darker, washable base borders the pavements of the residential streets.
    place(0, 0.395, span - 0.055, 0.61, 0.03, shade(wall, -0.115));
    place(0, 0.704, span - 0.07, 0.058, 0.05, trim);
    place(0, h - 0.43, span - 0.095, 0.105, 0.063, trim);
  }
  if (warehouse) {
    for (let i = 1; i <= Math.max(1, Math.floor(span / 3.5)); i++) {
      const across = i * 3.5 - span / 2;
      place(across, h * 0.5, 0.15, h * 0.82, 0.067, shade(wall, -0.072));
    }
    place(0, h - 0.52, span - 0.09, 0.24, 0.082, accent);
  }

  if (front) {
    entrance(place, 0, Math.min(span * 0.29, shutter ? 3.1 : civic ? 1.76 : 1.2), doorHeight, trim,
      business ? 0x3c686a : shutter ? 0x54606b : accent);
    if ((business || civic || style === 'apartment') && span > 4.1 && h > 3.05) {
      canopy(place, Math.min(span * 0.91, business ? 7 : 4.6), doorHeight + 0.27, civic ? 0x4d6470 : accent);
    }
    if (business) {
      for (const side of [-1, 1]) {
        const lamp = side * Math.min(span * 0.17, 1.12);
        place(lamp, doorHeight - 0.14, 0.17, 0.24, 0.14, accent);
        place(lamp, doorHeight - 0.1, 0.12, 0.13, 0.03, 0xf4d19c, 0.137);
      }
      place(0, 0.39, span - 0.18, 0.63, 0.035, accent);
    }
    if (shutter) {
      for (let level = 0.3; level < doorHeight - 0.12; level += 0.21) {
        place(0, level, Math.min(span * 0.26, 2.97), 0.028, 0.015, 0x83929b, 0.169);
      }
    }
  }

  if (h > 2.45 && span > 3.0) {
    const fascia = warehouse && !front;
    for (const sign of [-1, 1]) {
      const across = sign * span * (front ? 0.29 : 0.25);
      if (mural && Math.abs(across) < (muralWidth + groundWidth) / 2 + 0.09) continue;
      const windowY = fascia ? groundCenter + 0.44 : groundCenter;
      const glass = business && front ? 0x76a9ac : sign < 0 ? 0x75949d : 0x8baab0;
      framedWindow(place, across, windowY, groundWidth, fascia ? groundHeight * 0.55 : groundHeight, trim, glass, !business);
      if (style === 'rowhouse' && front && span > 5.75) shutters(place, across, windowY, groundWidth, groundHeight, accent);
      if (residence && front && span > 6 && groundWidth <= 1.72) {
        place(across, windowY - groundHeight / 2 - 0.16, groundWidth * 0.87, 0.135, 0.245, accent);
      }
    }
  }

  const offices = style === 'office';
  const floorHeight = offices ? 2.45 : 2.65;
  const bayCount = Math.max(1, Math.min(9, Math.floor(span / (offices ? 1.72 : civic ? 2.44 : 2.16))));
  const bayWidth = (span - 0.48) / bayCount;
  const upperHeight = h - 3.48;
  const rows = Math.round(upperHeight / floorHeight);
  for (let row = 0; row < rows; row++) {
    const y = 2.9 + (row + 0.48) * upperHeight / rows;
    const windowHeight = offices ? 1.38 : civic ? 1.4 : warehouse ? 0.65 : 1.16;
    const bandY = y - 0.87;
    if (mural && Math.abs(bandY - muralY) < muralHeight / 2 + 0.14) {
      const wing = (span - piers - muralWidth - 0.24) / 2;
      for (const side of [-1, 1]) {
        place(side * (span - piers - wing) / 2, bandY, wing, 0.09, 0.053, vertical);
      }
    } else if (offices || civic) {
      place(0, bandY, span - piers, offices ? 0.24 : 0.09, 0.053, vertical);
    }
    for (let i = 0; i < bayCount; i++) {
      const across = (i - (bayCount - 1) / 2) * bayWidth;
      const pierGap = Math.abs(Math.abs(across) - Math.min(3.5, span * 0.38)) - Math.min(span * 0.1, 0.51) / 2 - 0.15;
      const width = Math.min(bayWidth * (offices ? 0.84 : style === 'rowhouse' ? 0.52 : 0.64),
        warehouse ? 1.35 : 1.85, civic ? pierGap * 2 : Infinity);
      if (width < 0.45) continue;
      if (signName && Math.abs(y - signY) < (signHeight + windowHeight) / 2 + 0.145
        && Math.abs(across) < (signWidth + width) / 2 + 0.13) continue;
      if (mural && y - windowHeight / 2 < muralY + muralHeight / 2 + 0.15
        && Math.abs(across) < (muralWidth + width) / 2 + 0.13) continue;
      const glass = (i + Math.round(y)) % 4 ? 0x819ca6 : 0xacc1bc;
      framedWindow(place, across, y, width, windowHeight, vertical, glass, !offices && !warehouse);
      if (style === 'rowhouse' && front && bayWidth > 1.66) shutters(place, across, y, width, windowHeight, accent);
      if (style === 'apartment' && front && i % 2 === 0 && bayWidth > 1.45) {
        const balconyWidth = width + 0.31;
        place(across, y - 0.76, balconyWidth, 0.13, 0.36, trim);
        place(across, y - 0.58, balconyWidth, 0.24, 0.11, accent, 0.24);
        for (const side of [-1, 1]) place(across + side * (balconyWidth / 2 - 0.05), y - 0.55, 0.1, 0.31, 0.33, accent);
      }
    }
  }

  if (signName) {
    place(0, signY, signWidth + 0.11, signHeight + 0.08, 0.127, accent);
    if (typeof document !== 'undefined') {
      addCitySign(group, { name: signName, detail: null, accent: '#e9c791',
        at: [x + dx * (face + 0.126), signY, z + dz * (face + 0.126)], width: signWidth, height: signHeight, yaw });
    }
  }
  if (mural) {
    paintMural(group, x + dx * (face + 0.008), muralY, z + dz * (face + 0.008),
      muralWidth, muralHeight, yaw, /mercad|cacau/i.test(building.name ?? ''));
  }
}

export function buildCityArchitecture(parent: THREE.Object3D, layout: { cityPlan?: { buildings: readonly CityBuilding[] } }) {
  const buildings = layout.cityPlan?.buildings;
  if (!buildings?.length) return;

  const group = new THREE.Group();
  group.name = 'Fachadas e coberturas';
  parent.add(group);
  const geometry = new THREE.BoxGeometry();
  const material = cityPaint('wall');
  const projectTile = material.onBeforeCompile;
  // Keep window glass in the facade batches. Pane thickness identifies the inset glass.
  const sky=parent.userData.citySky;
  if(sky)material.onBeforeCompile=(shader,renderer)=>{
    projectTile.call(material,shader,renderer);
    shader.uniforms.cityTop=sky.skyTop;
    shader.uniforms.cityHorizon=sky.skyHorizon;
    shader.uniforms.afterDark=sky.stars;
    shader.vertexShader=('varying vec3 pane;\n'+shader.vertexShader).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 extents=abs(instanceMatrix[0].xyz+instanceMatrix[2].xyz);
      float windowId=fract(sin(dot(instanceMatrix[3].xyz,vec3(.631,8.447,3.181)))*417.91);
      pane=vec3(floor(uv*24.)/24., abs(min(extents.x,extents.z)-.017)<.0001 ? windowId : -1.);
    `);
    shader.fragmentShader=('uniform vec3 cityTop,cityHorizon; uniform float afterDark; varying vec3 pane;\n'+shader.fragmentShader)
      .replace('#include <opaque_fragment>',`
        if(pane.z>=0.){
          vec3 viewDir=normalize(vViewPosition);
          vec3 bounced=transformDirectionByInverseViewMatrix(reflect(-viewDir,normal),viewMatrix);
          float slope=pane.x-.47*pane.y;
          float streak=(1.-smoothstep(0.,.02,abs(slope-.14)))+.44*(1.-smoothstep(.056,.068,abs(slope-.25)));
          float fresnel=pow(1.-max(0.,dot(normal,viewDir)),3.);
          vec3 skyColor=mix(cityHorizon,cityTop,smoothstep(-.2,.68,bounced.y));
          outgoingLight=mix(outgoingLight*.58,skyColor,.24+.34*fresnel+.17*pane.y+.14*streak);
          if(pane.z>.46) {
            vec3 warm=mix(vec3(1.,.43,.14),vec3(1.,.86,.52),pane.z);
            outgoingLight=mix(outgoingLight,warm*(.6+.45*pane.y),afterDark);
          }
        }
        #include <opaque_fragment>
      `);
  };
  const sectors = new Map<string, { structure: BoxInstance[]; ornament: BoxInstance[] }>();
  for (const building of buildings) {
    const { x, z, w, d, h, style } = building;
    const key = `${Math.floor(x / 48)},${Math.floor(z / 48)}`;
    const sector = sectors.get(key) ?? { structure: [], ornament: [] };
    sectors.set(key, sector);
    const collect = (instances: BoxInstance[]): Box => (px, y, pz, width, height, depth, color) => {
      if (width <= 0 || height <= 0 || depth <= 0) return;
      const matrix = new THREE.Matrix4().makeScale(width, height, depth).setPosition(px, y, pz);
      instances.push({ matrix, color });
    };
    const box = collect(sector.structure);
    const detail = collect(sector.ornament);
    const palette = PALETTES[style];
    const paletteIndex = Math.abs(Math.floor(x * 0.71 + z * 0.43)) % palette.walls.length;
    const wall = building.color ?? palette.walls[paletteIndex];

    const topThickness = style === 'warehouse' ? 0.16 : 0.24;
    box(x, (h - topThickness) / 2, z, w, h - topThickness, d, wall);
    box(x, h - topThickness / 2, z, w, topThickness, d, palette.roof);
    box(x, 0.15, z, w + 0.04, 0.3, d + 0.04, shade(wall, -0.16));
    detail(x, h - topThickness - 0.065, z, w + 0.13, 0.13, d + 0.13, palette.trim);
    for (const direction of Object.keys(FACINGS) as FacadeDirection[]) {
      dressFacade(group, building, direction, wall, detail);
    }
    if (building.roofAccess && w > 3 && d > 3) {
      for (const stripe of [-1, 1]) {
        detail(x, h + 0.006, z + stripe * (d / 2 - 0.35), w - 0.82, 0.012, 0.09, 0xe5bf6d);
        detail(x + stripe * (w / 2 - 0.35), h + 0.006, z, 0.09, 0.012, d - 0.82, 0xe5bf6d);
      }
    }
  }

  const tint = new THREE.Color();
  for (const [key, sector] of sectors) {
    for (const [part, boxes] of Object.entries(sector)) {
      const mesh = new THREE.InstancedMesh(geometry, material, boxes.length);
      mesh.name = `Quadras ${key} ${part}`;
      mesh.castShadow = part === 'structure';
      mesh.receiveShadow = true;
      boxes.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, tint.setHex(color));
      });
      // Preserve the original centre for the existing ornament distance test.
      if(part==='ornament')mesh.computeBoundingSphere();
      staticBounds(mesh);
      group.add(mesh);
    }
  }
  return group;
}
