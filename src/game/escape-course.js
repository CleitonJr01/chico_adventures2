export function escapeCourse(layout) {
  const ladder = layout.climbs.find(c=>Math.abs(c.foot[0]+22)<1 && Math.abs(c.foot[2]-43)<1);
  const cable = layout.rails.find(c=>c.sag && Math.abs(c.end[0]+12)<1 && Math.abs(c.end[2]-44)<1);
  const stops = [[-21,48],[-12,48],[-25,24],[-36,24],[-36,5],[-25,5]].map(([x,z])=>{
    const b = layout.cityPlan.buildings.find(b=>Math.abs(b.x-x)<1 && Math.abs(b.z-z)<1);
    return {...b,at:[b.x,b.h,b.z]};
  });
  return {ladder,cable,stops};
}

export const convoy = [-53,-46,-39].map(x=>({kind:'gunner',x,z:38.8}));
export const horde = [...convoy,...Array.from({length:8},(_,i)=>({
  kind:i%3===0?'guard':'pursuer', x:-49+(i%4)*3.5, z:i<4?31.5:34,
}))];

// Enter from a flank on the roof Chico just reached, leaving the takeoff clear.
export function reinforcement(stops,stage,index,player) {
  if (!stage) return horde[convoy.length+index%8];
  const roof=stops[stage-1], next=stops[stage];
  const alongX=Math.abs(next.x-roof.x)>Math.abs(next.z-roof.z);
  const side=index%2?1:-1;
  const x=roof.x+(roof.w/2-.85)*(alongX?-Math.sign(next.x-roof.x):side);
  const z=roof.z+(roof.d/2-.85)*(alongX?side:-Math.sign(next.z-roof.z));
  if(Math.hypot(player.x-x,player.z-z)<2.8) return null;
  return {kind:['pursuer','guard','pursuer','gunner'][index%4],x,y:roof.h+.1,z};
}
