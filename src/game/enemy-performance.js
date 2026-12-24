import { smoothstep } from '../engine/math';

// Pose targets use the same clock as the hit windows. The rig blends back to locomotion.
export function enemyPose(pose, enemy) {
  const {kind,pattern,wind,t,direction}=enemy;
  if (!pattern || !['levi','besouro','gunner','guard','pursuer'].includes(kind)) return;
  const time=t-wind;
  const ready=smoothstep(t/(wind*.72));
  const strike=smoothstep((time+.11)/.15);
  const hold=pattern==='burst'?.4:pattern==='dash'?.23:.13;
  const weight=ready*(1-smoothstep((time-hold)/.38));
  if (!weight) return;
  const bend=.42+.34*(1-strike);
  const target={
    y:.36-.040*bend, llx:-bend, lkx:bend, rlx:-.18, rkx:bend*.68,
    hd:-.15, rt:.16, hx:.24, lsx:-.58, lex:-1.14, rsx:-.65, rex:-1.1,
  };
  if (pattern==='burst'||pattern==='bolt'||pattern==='volley') {
    const kickTime=pattern==='burst' && time>0 ? time-.18*Math.min(2,Math.floor(time/.18)) : time;
    const kick=Math.sin(Math.PI*smoothstep(kickTime/.17));
    Object.assign(target,{ty:-.19,hx:.09-.22*kick,rsx:-1.56-Math.asin(direction.y)-.29*kick,
      rex:-.08-.22*kick,lsx:-1.04,lsz:-.28,lex:-.62,rsz:.12});
  } else if(pattern==='dash') {
    Object.assign(target,{hx:.45+.55*strike,hd:-.49,ty:.41,rsx:.58,lsx:-1.2,lex:-.64,
      llx:-.91,lkx:.91,rlx:.67,rkx:.26});
  } else if(pattern==='wave'||pattern==='crush') {
    const wide=pattern==='wave'?.95:.27;
    Object.assign(target,{y:.35-.073*strike,hx:-.24+1.15*strike,hd:.18-.61*strike,
      lsx:-2.62+2.12*strike,rsx:-2.62+2.12*strike,lsz:wide,rsz:-wide,
      rex:-.34,lex:-.34,llx:-.32-.7*strike,rlx:-.32-.7*strike,lkx:.48+.66*strike,rkx:.48+.66*strike});
  } else {
    const left=pattern==='jab';
    Object.assign(target,{ty:(left?1:-1)*(.52-1.12*strike),hx:.12+.35*strike,
      rt:(left?-1:1)*(.22-.36*strike),
      [left?'lsx':'rsx']:-.27-1.65*strike,[left?'lex':'rex']:-1.35+1.22*strike,
      [left?'lsz':'rsz']:(left?1:-1)*(.84-.98*strike)});
  }
  for(const key in target) pose[key]+=(target[key]-pose[key])*weight;
}
