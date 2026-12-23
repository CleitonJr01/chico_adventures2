import { BoxGeometry, InstancedMesh, MeshStandardMaterial, Matrix4, Vector3, Color } from 'three';

export function escapeCourse(layout) {
  const ladder = layout.climbs.find(c=>Math.abs(c.foot[0]+22)<1 && Math.abs(c.foot[2]-43)<1);
  const cable = layout.rails.find(c=>c.sag && Math.abs(c.end[0]+12)<1 && Math.abs(c.end[2]-44)<1);
  function roof(x,z) {
    return layout.cityPlan.buildings.find(b=>Math.abs(b.x-x)<1 && Math.abs(b.z-z)<1);
  }
  const deck = (x,h,z,w,d) => ({x,h,z,w,d,scaffold:true});
  const stops = [
    roof(-21,48), roof(-12,48), roof(-25,24), roof(-36,24),
    deck(-36.35,9,36,6.2,6), deck(-34.35,10.4,48,4.6,5), deck(-37.35,9.4,59,5.4,5.6),
    roof(-36,70), roof(-25,70), roof(-14,70),
  ].map(b=>({...b,at:[b.x,b.h,b.z]}));
  return {ladder,cable,stops};
}

// One batch for the steelwork, one solid slab per platform.
export function makeScaffolds(scene,physics,stops) {
  const slabs=[], parts=[];
  function beam(color,x,y,z,w,h,d,angle=0) {
    const matrix=new Matrix4().makeRotationY(angle).scale(new Vector3(w,h,d)).setPosition(x,y,z);
    parts.push({matrix,color:new Color(color)});
  }
  for(const {x,h:y,z,w,d,scaffold} of stops) {
    if(!scaffold) continue;
    slabs.push({body:physics.solidBox([w,.4,d]),base:new Vector3(x,y-.4,z)});
    beam(0x364260,x,y-.2,z,w,.4,d);
    for(const sign of [-1,1]) {
      const sx=x+sign*(w/2-.16);
      beam(0x35eddc,sx,y,z,.24,.035,d);
      for(const end of [-1,1]) {
        const sz=z+end*(d/2-.16);
        beam(0x39456b,sx,(y-.4)/2,sz,.19,y-.4,.19);
        beam(0xffb335,sx,y-1.05,sz,.21,1.1,.21);
        beam(0xffcd44,x+sign*.53,y+.02,z+end*.68,1.55,.035,.34,sign*.65);
      }
      for(let i=0;i<w-.5;i+=.84) beam(0xffc134,x-w/2+.3+i,y-.2,z+sign*d/2,.43,.37,.035);
      for(let h=2;h<y-.45;h+=2) beam(0x546289,sx,h,z,.1,.1,d-.25);
    }
  }
  const batch=new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial({roughness:.87}),parts.length);
  parts.forEach(({matrix,color},i)=>{ batch.setMatrixAt(i,matrix); batch.setColorAt(i,color); });
  batch.receiveShadow=true;
  batch.visible=false;
  scene.add(batch);
  return enabled=>{
    batch.visible=enabled;
    for(const {body,base} of slabs) body.set(base,0,enabled);
  };
}
