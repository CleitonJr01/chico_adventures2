import * as T from 'three';
import {addCitySign} from './city-sign';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const lines=[
  {name:'Centro',at:[-11,.12,40],color:0x21baab},
  {name:'Feira',at:[115,.12,87],color:0xfa8658},
  {name:'Faculdade',at:[-25,.12,-90],color:0xa38bff}
];
export function createMetro(room,physics){
  const body=physics.solidBox([3.9,3.5,18]);
  const base=new T.Vector3(4.4,room.position.y,-16);
  const group=new T.Group(),doors=[];
  room.add(group);group.visible=false;
  const parts=[];
  function tile(x,y,z,w,h,d,c){
    const geo=new T.BoxGeometry(w,h,d).toNonIndexed().translate(x,y,z);
    const color=new T.Color(c);
    const data=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<data.length;i+=3)color.toArray(data,i);
    geo.setAttribute('color',new T.BufferAttribute(data,3));parts.push(geo);
  }
  const shell=0xe5d8c9,dark=0x203552;
  for(const [i,line] of lines.entries()){
    const z=-10-i*6;
    tile(5.92,1.81,z,.24,3.03,5.91,dark);
    tile(4.89,1.08,z,.79,.61,5.44,0x264c71);
    tile(5.24,1.68,z,.17,1.08,5.44,line.color);
    tile(4.36,3.22,z,.28,.06,5.61,0xffedc7);
    for(const s of [-1,1]){
      tile(4.34,1.89,z+s*2.89,3.21,2.69,.1,dark);
      tile(3.26,1.93,z+s*1.27,.069,2.72,.069,0xffcf4d);
    }
    tile(4.4,3.4,z,3.52,.25,5.96,shell);
    tile(4.4,.19,z,3.5,.32,5.97,line.color);
    tile(2.66,.18,z,.7,.24,1.72,0xffc547);
    for(const s of [-1,1]){
      tile(2.65,1.75,z+s*1.95,.16,2.95,2.04,shell);
      tile(2.53,2.23,z+s*1.95,.1,1.11,1.68,0x254f72);
      tile(2.46,2.63,z+s*1.95,.04,.09,1.57,0x74cadb);
      tile(2.54,1.06,z+s*1.95,.12,.32,2.09,line.color);
      tile(2.62,1.9,z+s*.93,.22,2.8,.11,0xffc645);
      const pane=new T.Group();
      for(const [y,w,h,c] of [[1.69,.9,2.68,line.color],[2.13,.63,.93,dark]]){
        const m=new T.Mesh(new T.BoxGeometry(.07,w===.9?h:.93,w),new T.MeshStandardMaterial({color:c}));
        m.position.set(w===.9?2.54:2.49,y,0);pane.add(m);
      }
      group.add(pane);doors.push({pane,z,s});
    }
    const sign=addCitySign(group,{name:line.name,detail:'LINHA '+(i+1)+' • 2 FICHAS',accent:'#fddb88',at:[2.47,3.52,z],width:3.8,height:.77,yaw:-Math.PI/2});
    sign.renderOrder=1;
  }
  group.add(new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true})));
  parts.forEach(p=>p.dispose());
  return {group,release(){body.set(base,0,false);},update(t){
    group.position.z=16*T.MathUtils.smoothstep(t,1.19,2.65);
    base.z=group.position.z-16;
    body.set(base);
    for(const {pane,z,s} of doors)pane.position.z=z+s*(1.39-.94*T.MathUtils.smoothstep(t,.67,1.18));
  }};
}
