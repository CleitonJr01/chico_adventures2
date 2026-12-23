import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {careers} from './nerd-profile';

// Each patch is embroidered on the same cover. Coordinates are local to the spine.
const badges=[
  ['.........','#########','#.#####.#','##.###.##','###.#.###','####.####','#########','#########','.........'],
  ['..#####..','.#######.','#########','.........','.##..###.','..#####..','..##.#...','...###...','....#....'],
  ['.....##..','....##...','...##....','..######.','.######..','....##...','...##....','..##.....','.##......'],
  ['.........','..#####..','..#...#..','.#######.','#########','##.###.##','#########','.##...##.','.........'],
  ['...###...','.#######.','.........','..#####..','..#.#.#..','..#.#.#..','..#.#.#..','..#####..','.........'],
  ['.........','...###...','#########','#.....###','###...###','###...###','####.####','#########','.........'],
  ['.........','..#####..','##.....##','...###...','.##...##.','.........','...###...','....#....','.........'],
  ['....#....','...##....','..####.#.','..######.','.#######.','.###.###.','.##...##.','..##.##..','...###...'],
  ['....#....','..#####..','.#..#..#.','.#.....#.','###.#.###','.#.....#.','.#..#..#.','..#####..','....#....'],
  ['.........','..#####..','..#...#..','#########','#.......#','####.####','#########','#########','.........'],
  ['.........','.........','...####.#','..#####.#','##.######','..#####.#','...####.#','.........','.........'],
  ['.........','..##.....','..###....','..#####..','..#######','..#####..','..###....','..##.....','.........'],
];

function patchAtlas(){
  const pixels=new Uint8Array(badges.length*11*11*4);
  for(const [i,rows] of badges.entries())for(const [y,row] of rows.entries()){
    for(let x=0;x<row.length;x++)if(row[x]==='#'){
      const offset=((9-y)*badges.length*11+i*11+x+1)*4;
      pixels.set([255,237,171,255],offset);
    }
  }
  const map=new T.DataTexture(pixels,11*badges.length,11);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=map.minFilter=T.NearestFilter;
  map.repeat.x=1/badges.length;
  map.needsUpdate=true;
  return map;
}

export function createWorkPack(torso){
  const group=new T.Group();
  group.name='Capa de trabalho';
  torso.add(group);
  const parts=[],trim=[];
  function piece(x,y,z,w,h,d,r,color){
    const geo=new RoundedBoxGeometry(w,h,d,1,r).translate(x,y,z);
    if(color===undefined){parts.push(geo);return;}
    const rgb=new T.Color(color);
    const colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    trim.push(geo);
  }
  const ink=0x231939;
  piece(0,.038,-.186,.259,.265,.115,.033,ink);
  piece(0,.04,-.193,.241,.246,.115,.03);
  piece(0,.047,-.248,.193,.155,.032,.018,ink);
  piece(0,.136,-.239,.177,.011,.014,.004,0xffd070);
  piece(.063,.125,-.248,.014,.025,.009,.002,0xffd070);
  piece(0,-.047,-.245,.179,.014,.009,.003,0xffedb0);
  for(const s of [-1,1]){
    piece(s*.114,-.002,-.198,.046,.12,.096,.012,ink);
    piece(s*.115,-.006,-.201,.043,.095,.098,.011);
  }
  const fabric=new T.MeshStandardMaterial({roughness:.84});
  for(const [geos,mat] of [[parts,fabric],[trim,new T.MeshStandardMaterial({vertexColors:true,roughness:.7})]]){
    const m=new T.Mesh(mergeGeometries(geos),mat);
    m.castShadow=m.receiveShadow=true;
    group.add(m);
    geos.forEach(g=>g.dispose());
  }
  const map=patchAtlas();
  const patch=new T.Mesh(new T.PlaneGeometry(.155,.155),new T.MeshBasicMaterial({map,alphaTest:.5}));
  patch.rotation.y=Math.PI;
  patch.position.set(0,.047,-.266);
  group.add(patch);
  group.visible=false;
  let last=-1;
  function equip(id){
    if(last===id)return;
    last=id;
    group.visible=Boolean(careers[id]);
    if(!group.visible)return;
    fabric.color.setHex(careers[id][3]);
    map.offset.x=id/badges.length;
  }
  return {group,equip};
}
