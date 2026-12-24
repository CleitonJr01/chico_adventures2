import { Vector3 } from 'three';
import { inRiver } from './river';

// Cumulative points. A minor incident costs 1, theft or a fatal hit costs 2.
const thresholds=[0,4,10,20,36,60];
const suspicionLifetime=20, firstDelay=4, escalationInterval=6;

const searchSeconds=[0,18,25,33,42,55];

const squads = [
  [],
  ['pursuer','pursuer'],
  ['pursuer','pursuer','guard'],
  ['pursuer','pursuer','guard','gunner'],
  ['pursuer','pursuer','guard','gunner','pursuer','gunner'],
  ['besouro','pursuer','pursuer','guard','gunner','pursuer','gunner','guard'],
];

export function createWanted({player,physics,enemies,controller,hud,audio,radius,chase}) {
  const point=new Vector3(), lastSeen=new Vector3();
  let heat=0, unseen=0, searchStart=0, scan=0, dispatch=0, angle=0, spotted=false;
  let besouroHealth=null;
  let level=0, delay=0, lastReason='';
  const hunters=()=>enemies.filter(e=>e.active && e.hunter);
  function clear() {
    heat=level=delay=unseen=searchStart=scan=dispatch=0;
    chase?.clear();
    lastReason='';
    besouroHealth=null;
    spotted=false;
    for(const unit of hunters())controller.retire(unit);
  }
  function report(points,reason) {
    const before=heat;
    heat=Math.min(thresholds.at(-1),heat+points);
    lastReason=reason;
    unseen=searchStart=scan=0;
    if(!level && before<thresholds[1] && heat>=thresholds[1])delay=firstDelay;
    if(level){
      spotted=true;
      lastSeen.copy(player.pos);
    }
  }
  function escalate(){
    level++;
    delay=escalationInterval;
    dispatch=scan=0;
    if(level===1){
      unseen=0;
      lastSeen.copy(player.pos);
    }
    audio.play('alarm');
    hud.message(level===5?'CINCO ESTRELAS • BESOURO VEM ATRÁS DE VOCÊ':lastReason+' • '+'★'.repeat(level));
  }
  function entry(units) {
    // Probe walkable ground around Chico. Prefer the flank behind his movement.
    for(let i=0;i<24;i++){
      const a=player.yaw+Math.PI+angle+i*2.4, d=11+(i%5)*1.75;
      point.set(player.pos.x+Math.sin(a)*d,.18,player.pos.z+Math.cos(a)*d);
      if(Math.max(Math.abs(point.x),Math.abs(point.z))>radius-2 || inRiver(point.x,point.z))continue;
      point.y=physics.floorAt(point)+.04;
      if(!physics.freeToStand(point) || units.some(u=>u.pos.distanceToSquared(point)<5))continue;
      if(i<16 && !physics.unobstructed(point,player.pos,1))continue;
      angle=(angle+1.37)%(Math.PI*2);
      return point;
    }
  }
  function step(dt,outdoors) {
    if(!heat)return;
    unseen+=dt;
    delay=Math.max(0,delay-dt);
    // Count down from the threshold crossing, even during repeated hits.
    if(level<thresholds.length-1 && heat>=thresholds[level+1] && delay<1e-8)escalate();
    if(!level){
      if(unseen>=suspicionLifetime)clear();
      return;
    }
    chase?.step(dt,level,outdoors,lastSeen,unseen);
    dispatch-=dt;
    scan-=dt;
    if(scan>0)return;
    scan=.2;
    const units=hunters();
    for(const unit of units){
      if(unit.hp>0 || unit.kind==='besouro' || unit.defeatReported)continue;
      unit.defeatReported=true;
      report(1,'CAPANGA DERROTADO');
    }
    const missing=squads[level].slice();
    spotted=chase?.seesPlayer()??false;
    for(const unit of units){
      if(unit.hp<=0){
        if(unit.kind==='besouro'){
          clear();
          hud.message('BESOURO DERROTADO • PERSEGUIÇÃO ENCERRADA');
          audio.play('checkpoint');
          return;
        }
        if(unit.dead<1.84)controller.retire(unit);
        continue;
      }
      const slot=missing.indexOf(unit.kind);
      const distance=unit.pos.distanceToSquared(player.pos);
      if(slot<0 || !outdoors || distance>48**2){
        if(unit.kind==='besouro')besouroHealth=unit.hp;
        controller.retire(unit);
        continue;
      }
      missing.splice(slot,1);
      if(distance<26**2 && Math.abs(unit.pos.y-player.pos.y)<5 &&
        physics.unobstructed(unit.pos,player.pos,1)){
        spotted=true;
      }
    }
    if(spotted){
      lastSeen.copy(player.pos);
      unseen=searchStart=0;
    }
    // Break line of sight to stop reinforcements. Search the last known location.
    if(unseen-searchStart>=searchSeconds[level]-1e-8){
      heat=thresholds[--level];
      delay=0;
      searchStart=unseen;
      if(!heat){clear();hud.message('VOCÊ DESPISTOU OS CAPANGAS');}
      return;
    }
    if(!outdoors || !missing.length || dispatch>0 || unseen>3)return;
    if(player.driving && chase?.active && missing[0]!=='besouro')return;
    const spawn=chase?.exitPoint(units)??entry(units);
    if(!spawn)return;
    const unit=controller.deploy(missing[0],spawn,lastSeen);
    dispatch=.65;
    if(unit.kind==='besouro'){
      if(besouroHealth!==null)unit.hp=besouroHealth;
      hud.message('BESOURO • O BRAÇO DIREITO DE LEVI CHEGOU');
    }
  }
  return {report,step,clear,get stars(){return level;},
    get suspicious(){return !level && heat>0;},
    get pending(){return !level && heat>=thresholds[1];},
    get suspicionProgress(){return heat>=thresholds[1]?1-delay/firstDelay:heat/thresholds[1];},
    get searching(){return level>0 && !spotted && unseen>1;},
    get remaining(){return Math.max(0,searchSeconds[level]-(unseen-searchStart));},
    get escapeProgress(){return level?1-this.remaining/searchSeconds[level]:0;}};
}
