import {citizenRoutes,routineAt} from './citizen-routes';
import {destinations} from './venues';
import * as THREE from 'three';
import { clamp, lerpAngle } from '../engine/math';
import { seededRandom } from '../engine/random';
import { animRig } from './rig';
import { pedestrianFactory } from './pedestrian-models';
import { resetWalker,advanceWalker,hurtWalker,strikeWalkers } from './pedestrian-health';
import { signalHub } from './signal-hub';
import { parkedVehicles, streetSize, streetVehicles } from './street-vehicles';
import { createVehicleWorkshop } from './vehicle-models';
import { createCivilianFaces } from './civilian-faces';
import { cityCrossingOpen, citySignalPhase, makeCityMobility } from './city-traffic';
export const civilianHeights = {
  menino: 1.24,
  menina: 1.31,
  adulto: 1.83,
  adulta: 1.75,
  idoso: 1.7,
  idosa: 1.65,
};
const pedestrians = [
  { model: 'adulto', speed: 1.68 },
  { model: 'menina', speed: 1.55 },
  { model: 'idoso', speed: 1.15 },
  { model: 'adulta', speed: 1.68 },
  { model: 'menino', speed: 1.75 },
  { model: 'idosa', speed: 1.12 },
  { model: 'adulto', speed: 1.52 },
  { model: 'menino', speed: 1.61 },
];

export function trafficSignal(seconds, index) {
  const turn = (seconds + index * 3.4) % 14;
  return turn < 7.1 ? 'green' : turn < 8.25 ? 'amber' : 'red';
}

function lane(road, offset, reverse) {
  const corners = road.map(
    ([x, z], i) =>
      new THREE.Vector3(x + (i === 0 || i === 3 ? -offset : offset), 0.04, z + (i < 2 ? -offset : offset)),
  );
  if (reverse) corners.reverse();
  return traceLane(corners);
}

function traceLane(corners) {
  const path = new THREE.CurvePath();
  const cut = (a,b)=>Math.min(streetSize.turnRadius,a.distanceTo(b)*.44);
  for (let i = 0; i < corners.length; i++) {
    const corner = corners[i];
    const previous = corners[(i + corners.length - 1) % corners.length];
    const from = corner.clone().lerp(previous, cut(corner,previous) / corner.distanceTo(previous));
    const next = corners[(i + 1) % corners.length];
    const fraction=cut(corner,next) / corner.distanceTo(next);
    const to = corner.clone().lerp(next, fraction);
    const end = next.clone().lerp(corner, fraction);
    path.add(new THREE.QuadraticBezierCurve3(from, corner, to));
    path.add(new THREE.LineCurve3(to, end));
  }
  return { path, length: path.getLength() };
}

function deliveryRoute(avenues, neighborhoods) {
  const route=avenues.find(({points})=>points.length===2 && points[0][1]===points[1][1]);
  if(!route) return null;
  const [west,east]=[route.from,route.to].map(id=>neighborhoods.find(area=>area.id===id)).sort((a,b)=>a.road[0][0]-b.road[0][0]);
  const z=route.points[0][1],side=streetSize.laneOffset;
  function outer({road}) {
    return road.map(([x,z],i)=>[x+(i===0||i===3?-side:side),z+(i<2?-side:side)]);
  }
  const [nw,ne,se,sw]=outer(west);
  const [nw2,ne2,se2,sw2]=outer(east);
  return traceLane([[ne[0],z+.95],[nw2[0],z+.95],sw2,se2,ne2,nw2,[nw2[0],z-.95],
    [ne[0],z-.95],ne,nw,sw,se].map(([x,z])=>new THREE.Vector3(x,.04,z)));
}

function cityFleet(tracks) {
  const ordinary = streetVehicles.filter(({ model }) => model !== 'bus');
  const bus = streetVehicles.find(({ model }) => model === 'bus');
  return tracks.flatMap((track, route) => {
    const count = Math.max(1, Math.round(track.length / 114));
    const ranges = track.spawnRanges;
    return Array.from({ length: count }, (_, index) => {
      const desired = (index + .35 + (route % 4) * .1) / count * track.length;
      const start = ranges.find(({ to }) => desired <= to) ?? ranges.at(-1);
      const travel = start ? Math.max(start.from, desired > start.to ? start.to : desired) : desired;
      const spec = (route+index*3)%11===3?{model:'truck',color:0xe6653d,size:[2.28,2.85,5.4],speed:4.75}:track.arterial && route % 5 === 1 && index % 3 === 0 ? bus : ordinary[(route + index * 2) % ordinary.length];
      return { spec, track, district: { count, crossings: [] }, index, travel, districtId: 'quadras', route };
    });
  });
}

function cityBirds(scene) {
  const geometry=new THREE.BufferGeometry();
  const wings=new THREE.BufferAttribute(new Float32Array(18*12),3);
  geometry.setAttribute('position',wings);
  const flock=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0x29243b}));
  flock.frustumCulled=false;
  scene.add(flock);
  return time=>{
    for(let i=0;i<18;i++) {
      const angle=time*.074+Math.floor(i/6)*2.1;
      const x=Math.sin(angle)*63+i%6*1.7, z=Math.cos(angle)*54+i%4*2.1;
      const y=26+Math.sin(angle*3+i)*2, flap=.28*Math.sin(time*8+i);
      wings.setXYZ(i*4,x-.53,y+flap,z-.26);
      wings.setXYZ(i*4+1,x,y,z);
      wings.setXYZ(i*4+2,x,y,z);
      wings.setXYZ(i*4+3,x+.53,y+flap,z+.26);
    }
    wings.needsUpdate=true;
  };
}

export function createLivingCity({ scene, cast, player, settings, physics, audio, fx, onVehicleHit, reportCrime, districts = [], avenues = [], cityPlan }) {
  const birds=cityBirds(scene);
  const random = seededRandom(14127);
  const { box, create: createVehicle } = createVehicleWorkshop();
  const createFace = createCivilianFaces();
  const patrols=[],smallVehicles=[];
  const mobility = cityPlan && makeCityMobility(cityPlan);
  const walkingSignals = new Set();
  const neighborhoods = [
    { id:'baixa', road:signalHub.road, count:streetVehicles.length, crossings:signalHub.crossings },
    ...districts.map((district) => {
      const [a,b,c] = district.road;
      return { ...district, count:3, crossings:[
        [(a[0]+b[0])/2,a[1]], [b[0],(b[1]+c[1])/2],
      ] };
    }),
  ];
  function attachVehicle({ spec, track, district, index, travel, districtId, route }) {
    const group = createVehicle(spec);
    group.userData.district = districtId;
    if (mobility) {
      group.name = 'city-vehicle';
      group.userData.streetTraffic = { route };
    }
    group.visible = false;
    scene.add(group);
    track.entries ??= [];
    const entry = { spec, group, track, district, index, hitbox: physics.solidBox(spec.size), travel,
      speed: spec.speed, struckAt: -Infinity, enabled: false, heading: new THREE.Vector3() };
    track.entries.push(entry);
    return entry;
  }

  const vehicles = mobility ? cityFleet(mobility.tracks).map(attachVehicle) : neighborhoods.flatMap((district, region) => {
    const tracks = [lane(district.road,-streetSize.laneOffset,false), lane(district.road,streetSize.laneOffset,true)];
    const localFleet = district.count === streetVehicles.length ? streetVehicles
      : [streetVehicles[(region+3)%streetVehicles.length], streetVehicles[(region+4)%streetVehicles.length], streetVehicles[0]]
        .map((spec) => spec.model === 'bus' ? streetVehicles[5] : spec);
    return localFleet.map((spec,index) => {
      const track = tracks[index % 2];
      const travel = ((.07 +(index%2)*.14 + Math.floor(index/2)/(region ? 2 : index%2 ? 3 : 4))%1)*track.length;
      return attachVehicle({ spec, track, district, index, travel, districtId: district.id });
    });
  });
  const delivery = mobility ? null : deliveryRoute(avenues, neighborhoods);
  if(delivery) {
    const spec=streetVehicles.find(({model})=>model==='van');
    vehicles.push(attachVehicle({spec, track: delivery, district: { count: 1, crossings: [] }, index: 0, travel: 3,
      districtId: 'interbairros'}));
  }
  const parked = mobility ? [] : parkedVehicles.map(({ x, z, yaw, spec }) => {
    const group = createVehicle(spec);
    scene.add(group);
    group.position.set(x, 0, z);
    group.rotation.y = yaw;
    return { group, spec };
  });
  const fleet = [...vehicles, ...parked];

  function makeSignal(x, z, yaw, phase, streetSignal) {
    const group = new THREE.Group();
    group.name = 'crosswalk-signal';
    scene.userData.obstacles?.push([x,0,z,.18,2.72,.18]);
    group.position.set(x, mobility ? .12 : 0, z);
    group.rotation.y = yaw;
    if (streetSignal) group.userData.streetSignal = streetSignal;
    box(group, 0x3b4650, 0.21, 0.08, 0.21, 0, .04, 0);
    box(group, 0x323249, 0.105, 2.52, 0.105, 0, 1.26, 0);
    box(group, 0x20243b, 0.35, 0.69, 0.31, 0, 2.28, 0);
    const bulbs = [
      [0xf15b62, 'red'],
      [0xffc268, 'amber'],
      [0x9aea61, 'green'],
    ].map(([color, phase], index) => {
      const b = box(group, color, 0.19, 0.13, 0.067, 0, 2.48 - index * 0.19, 0.177, true);
      b.material = b.material.clone();
      const back = b.clone();
      back.position.z = -0.177;
      group.add(back);
      return { material: b.material, name: phase, color };
    });
    scene.add(group);
    return { bulbs, phase };
  }

  const signals = mobility ? mobility.signals.flatMap(({ x, z, index, horizontal, vertical }) => {
    const offsetX = vertical.width / 2 + .55;
    const offsetZ = horizontal.width / 2 + .55;
    const phase = (seconds, axis) => walkingSignals.has(index) ? 'red' : citySignalPhase(seconds, index, axis);
    return [
      makeSignal(x - offsetX, z + offsetZ, Math.PI / 2, (seconds) => phase(seconds, 'x'), { junction: index, axis: 'x' }),
      makeSignal(x + offsetX, z - offsetZ, 0, (seconds) => phase(seconds, 'z'), { junction: index, axis: 'z' }),
    ];
  }) : signalHub.crossings.map(([x, z], i) => {
    const horizontal = z === signalHub.road[0][1] || z === signalHub.road[2][1];
    return makeSignal(x + (horizontal ? 1.7 : -3.1), z + (horizontal ? -3.14 : 1.62),
      horizontal ? 0 : Math.PI / 2, (seconds) => trafficSignal(seconds, i));
  });

  const makeRig=pedestrianFactory(cast,scene,civilianHeights);
  function makeWalker(spec, points, index, start, total, district, loop, crossing) {
    const rig=makeRig(spec.model);
    rig.g.name='sidewalk-pedestrian';
    rig.g.userData.civilian=spec.model;
    rig.g.userData.district=district;
    const showMood=rig.style==='boy'?createFace(rig.head):null;
    const target=(start+1)%points.length;
    rig.g.position.copy(points[start]).lerp(points[target],.16+random()*.61);
    return {rig,points,hp:22,panic:0,next:target,dir:1,phase:'Walking',wait:0,pace:spec.speed,speed:0,
      showMood,district,ordinal:index,total,loop,crossing};
  }
  const walkers = mobility ? mobility.sidewalks.flatMap((points, block) => {
    const population = 4;
    return Array.from({ length: population }, (_, index) => {
      const spec = pedestrians[(block * 3 + index) % pedestrians.length];
      const body = makeWalker(spec, points, index, (index+block)%points.length, population, `quadra-${block}`, true, false);
      body.rig.g.userData.streetPedestrian = 'sidewalk';
      return body;
    });
  }) : neighborhoods.flatMap((district,region)=>{
    const interior=district.road.map(([x,z],i)=>[
      x+(i===0||i===3?3.52:-3.52),z+(i<2?3.52:-3.52),
    ]);
    const sidewalk=interior.flatMap(([x,z],i)=>{
      const [nx,nz]=interior[(i+1)%4];
      return [[x,z],[(x+nx)/2,(z+nz)/2]];
    });
    const population=region?[0,1,2,3].map(i=>pedestrians[(region+i*3)%pedestrians.length]):pedestrians;
    return population.map((spec,index)=>{
      const points=(region?sidewalk:signalHub.routes[index%signalHub.routes.length]).map(([x,z])=>new THREE.Vector3(x,0,z));
      return makeWalker(spec,points,index,region?index*2:Math.floor(index/4)*2,population.length,district.id,Boolean(region),!region);
    });
  });
  for (const crossing of mobility?.crossings ?? []) {
    const { junction, points } = crossing;
    const body = makeWalker({ model: junction % 2 ? 'adulto' : 'adulta', speed: 1.76 }, points, 0, 0, 1,
      `faixa-${junction}`, false, false);
    body.cityCrossing = crossing;
    body.rig.g.userData.streetPedestrian = 'crosswalk';
    walkers.push(body);
  }
  for(const [index,{points,width}] of (mobility ? [] : avenues).filter(avenue=>avenue.points.length<=7).entries()) {
    const route=points.map(([x,z],i)=>{
      const [px,pz]=points[Math.max(0,i-1)];
      const [nx,nz]=points[Math.min(points.length-1,i+1)];
      const inset=width/2+.59;
      const normalX=Math.sign(z-pz||nz-z),normalZ=-Math.sign(x-px||nx-x);
      return new THREE.Vector3(x+normalX*inset,0,z+normalZ*inset);
    });
    for(const side of [0,1]) {
      const trail=side?route.slice().reverse():route;
      walkers.push(makeWalker(pedestrians[(index*2+side)%pedestrians.length],trail,side,0,2,'avenida-'+index,false,false));
    }
  }
  const toward = new THREE.Vector3(),
    candidate = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const contact = new THREE.Vector3(), probe = new THREE.Vector3();
  let time = 0,
    audioAt = 0,
    vaporAt = 0,
    updates = 0;

  // Neighbours sharing a pavement can slow each other without a city-wide pair scan.
  const districtsById=new Map();
  for(const body of walkers){
    if(!districtsById.has(body.district))districtsById.set(body.district,[]);
    districtsById.get(body.district).push(body);
  }

  const occupiedSignals = new Map();
  const axisBit = (axis) => axis === 'x' ? 1 : 2;
  const densityRank = (index) => ((index * .61803398875 + .23) % 1);

  function traffic(dt, density, observer, playing) {
    occupiedSignals.clear();
    walkingSignals.clear();
    for (const body of walkers) {
      const crossing = body.cityCrossing;
      if (body.crossingStarted && crossing && Math.abs(body.rig.g.position.z - crossing.z) < crossing.halfRoad + .45) {
        walkingSignals.add(crossing.junction);
      }
    }
    for (const [index, entry] of vehicles.entries()) {
      const { track, group, hitbox, heading, travel, spec } = entry;
      if(entry.claimed){entry.enabled=false;continue;}
      entry.enabled = mobility ? densityRank(index) < density : entry.index < Math.round(density * entry.district.count);
      if (!entry.enabled) {
        group.visible = false;
        hitbox.set(group.position, group.rotation.y, false);
        continue;
      }
      track.path.getPoint(travel / track.length, group.position);
      track.path.getTangent(travel / track.length, heading);
      group.visible = group.position.distanceToSquared(observer) < 88 ** 2;
      group.rotation.y = Math.atan2(heading.x, heading.z);
      hitbox.set(group.position, group.rotation.y, playing && group.visible);
      for (const pass of track.signals ?? []) {
        const half = spec.size[2] / 2;
        if (travel + half > pass.at && travel - half < pass.end) {
          occupiedSignals.set(pass.junction, (occupiedSignals.get(pass.junction) ?? 0) | axisBit(pass.axis));
        }
      }
    }
    for (const entry of vehicles) {
      if (!entry.enabled) continue;
      const { track, group, spec, heading: slope } = entry;
      let speed = spec.speed*(dayTime>=215&&dayTime<320?1.08:dayTime<40||dayTime>160&&dayTime<195?.84:1);
      // A commuter flags down the next bus. Give it time to pull up and wait.
      if(entry.stopUntil>time)speed=0;
      let travelLimit = Infinity;
      if (time - entry.struckAt < .45) speed *= .43;
      for (const other of track.entries) {
        if (other === entry || !other.enabled) continue;
        const gap =
          ((other.travel - entry.travel + track.length) % track.length) -
          other.spec.size[2] * 0.5 -
          spec.size[2] * 0.5;
        if (gap < 9) {
          speed = Math.min(speed, Math.max(0, (gap - 1.35) * 1.22));
          travelLimit = Math.min(travelLimit, Math.max(0, gap - .65));
        }
      }
      if (delivery && (entry.track===delivery || group.position.distanceToSquared(player.pos)<70**2)) {
        for(const other of vehicles) {
          if(!other.enabled || !other.group.visible || other===entry || other.track===track || (entry.track!==delivery && other.track!==delivery)) continue;
          toward.subVectors(other.group.position,group.position);
          const gap=slope.dot(toward);
          const crossing=Math.abs(slope.x*toward.z-slope.z*toward.x);
          if(gap>0 && gap<8 && crossing<1.65)
            speed=Math.min(speed,Math.max(0,(gap-(spec.size[2]+other.spec.size[2])*.5-.86)*1.65));
        }
      }
      for (const [index, [x, z]] of entry.district.crossings.entries()) {
        if (trafficSignal(time, index) === 'green') continue;
        const dx = x - group.position.x,
          dz = z - group.position.z;
        const ahead = dx * slope.x + dz * slope.z;
        if (ahead > 0.48 && ahead < 8.5 && Math.hypot(dx, dz) < 8.8)
          speed = Math.min(speed, Math.max(0, (ahead - spec.size[2] / 2 - 0.6) * 1.35));
      }
      for(const patrol of patrols){
        if(!patrol.visible)continue;
        toward.subVectors(patrol.position,group.position);
        const gap=slope.dot(toward);
        if(gap>0 && gap<14 && Math.abs(slope.z*toward.x-slope.x*toward.z)<2.1)
          speed=Math.min(speed,Math.max(0,(gap-spec.size[2]/2-2.6)*1.7));
      }
      for(const small of smallVehicles){
        toward.subVectors(small.position,group.position);
        const gap=slope.dot(toward);
        if(gap>0&&gap<12&&Math.abs(toward.y)<2&&Math.abs(slope.z*toward.x-slope.x*toward.z)<spec.size[0]/2+.65)
          speed=Math.min(speed,Math.max(0,(gap-spec.size[2]/2-1.55)*1.7));
      }
      for(const parked of vehicles){
        if(!parked.claimed||parked.wreck||!parked.group.visible)continue;
        toward.subVectors(parked.group.position,group.position);
        const gap=slope.dot(toward);
        if(gap>0&&gap<13&&Math.abs(slope.z*toward.x-slope.x*toward.z)<2.1){
          speed=Math.min(speed,Math.max(0,(gap-(parked.spec.size[2]+spec.size[2])/2-.69)*1.7));
        }
      }
      for (const { at, junction, axis } of track.signals ?? []) {
        const occupied = occupiedSignals.get(junction) ?? 0;
        if (!walkingSignals.has(junction) && citySignalPhase(time, junction, axis) === 'green' &&
            !(occupied & (3 ^ axisBit(axis)))) continue;
        const stop = at - spec.size[2] / 2 - .97;
        const distance = (stop - entry.travel + track.length) % track.length;
        const remaining = distance < track.length - .00001 ? distance : 0;
        if (remaining > 12) continue;
        speed = Math.min(speed, Math.sqrt(8 * remaining));
        travelLimit = Math.min(travelLimit, remaining);
      }
      if (playing && player.pos.y < 1.08) {
        toward.subVectors(player.pos, group.position);
        const carLength=player.carSize?.[2]??0;
        const ahead = slope.dot(toward) - (spec.size[2] + carLength) / 2;
        const lateral = Math.abs(slope.z * toward.x - slope.x * toward.z);
        if (ahead > -.32 && lateral < spec.size[0] / 2 + (player.driving?1.18:.59)) {
          speed = Math.min(speed, Math.max(0, (ahead - .72) * 1.9));
          if (!player.driving && ahead < .36 && entry.speed > 2.25 && player.inv <= 0) {
            onVehicleHit({ pos: group.position, damage: Math.ceil(5 + entry.speed * 1.35) });
            entry.speed *= .43;
            audio.play('lunge');
          }
        }
      }
      entry.speed += (speed - entry.speed) * (1 - Math.exp(-(speed < entry.speed ? 6 : 2.8) * dt));
      const travel = Math.min(entry.speed * dt, travelLimit);
      if (dt > 0) entry.speed = travel / dt;
      entry.travel = (entry.travel + travel) % track.length;
      for (const { hub, radius } of group.userData.wheels) hub.rotation.x += travel / radius;
    }
  }

  const riderOffset=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const buses=vehicles.filter(v=>v.spec.model==='bus');
  const names=['Beto','Jana','Téo','Duda','Cida','Léo','Iara','Gil'];
  const rainGeo=new THREE.BufferGeometry();
  const drops=new Float32Array(240*6);
  for(let i=0;i<drops.length;i+=6){
    drops[i]=drops[i+3]=random()*26-13;
    drops[i+1]=(drops[i+4]=random()*16)+.38;
    drops[i+2]=drops[i+5]=random()*26-13;
  }
  rainGeo.setAttribute('position',new THREE.BufferAttribute(drops,3));
  const rain=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0xb4daff,transparent:true,opacity:.68}));
  scene.add(rain);rain.visible=false;
  const screen=new THREE.MeshBasicMaterial({color:0x8bfff1});
  const handset=new THREE.BoxGeometry(.14,.24,.06);
  const routeTo=mobility&&citizenRoutes(mobility,cityPlan,destinations(cityPlan));
  let dayTime=0,fame=0,outfit=-1,danger=false,neighbor;
  const ornaments=[];
  scene.traverse(m=>{if(m.name.endsWith(' ornament')&&m.boundingSphere)ornaments.push(m);});
  const curb=new THREE.Vector3(),segment=new THREE.Vector3();
  function schedule(body,i,p,near,dt){
    const hour=(dayTime+i%13)%360;
    const commuting=hour<42||hour>161&&hour<196;
    const role=hour<42?'Indo ao trabalho':hour<90?'No expediente':hour<115?'Almoçando':
      hour<162?'Passeando na praça':hour<196?'Voltando para casa':'Em casa';
    body.role=role;body.destination=null;
    body.resting=false;
    if(body.bus){
      body.ride-=dt;
      if(body.ride>0&&body.bus.enabled)return true;
      if(body.bus.enabled&&body.bus.speed>1&&body.ride> -2){
        body.bus.stopUntil=time+1.8;
        return true;
      }
      const stop=body.bus.group.position;
      let best=Infinity;
      for(const path of mobility.sidewalks)for(let j=0;j<path.length;j++){
        const next=(j+1)%path.length;
        segment.subVectors(path[next],path[j]);
        const t=clamp(curb.subVectors(stop,path[j]).dot(segment)/Math.max(.01,segment.lengthSq()),0,1);
        curb.copy(path[j]).addScaledVector(segment,t);
        const d=curb.distanceToSquared(stop);
        if(d<best){best=d;body.points=path;body.next=next;p.copy(curb);}
      }
      body.route=null;body.bus=null;body.cooldown=time+50;
    }
    if(body.panic>0)return false;
    if(body.loop && commuting && (body.cooldown||0)<time && i%3!==0){
      for(const bus of buses){
        if(!bus.enabled)continue;
        const d=bus.group.position.distanceToSquared(p);
        if(d>64)continue;
        const ahead=toward.subVectors(p,bus.group.position).dot(bus.heading);
        if(ahead< -1||ahead>6)continue;
        if(!(bus.nextPickup>time)){
          bus.stopUntil=time+2.6;bus.nextPickup=time+16;
        }
        if(bus.stopUntil>time&&bus.speed<1.2&&d<49){
          body.bus=bus;body.ride=11;body.role='No ônibus';return true;
        }
        if(bus.stopUntil>time){body.wait=.22;body.role='Esperando o ônibus';return false;}
      }
    }
    if(body.loop && !(danger&&p.distanceToSquared(player.pos)<81) && body.ordinal!==3){
      const activity=routineAt(hour,rain.visible);
      body.destination=routeTo(body,i,p,activity);
      body.role=({cover:'Procurando abrigo',home:'Voltando para casa',work:'Indo ao trabalho',
        lunch:'Indo almoçar',square:'Indo à praça'})[activity];
      if(body.route.length===1&&body.destination.distanceToSquared(p)<.81){
        if(activity==='home'&&hour>=196)return true;
        body.resting=true;body.wait=.25;body.phase='Talking';
        body.role=({home:'Em casa',cover:'Esperando a chuva passar',lunch:'Almoçando',work:'No expediente',square:'Na praça'})[activity];
      }
    }else body.route=null;
    return false;
  }

  function pedestriansStep(frameDt, density, observer) {
    neighbor=null;
    for(const mesh of ornaments)mesh.visible=mesh.boundingSphere.center.distanceToSquared(observer)<135**2;
    rain.position.set(observer.x,observer.y-5-time*11%4,observer.z);
    for (const [i, body] of walkers.entries()) {
      const { rig } = body;
      const p = rig.g.position;
      if(body.reaction)continue;
      const distance = p.distanceToSquared(observer);
      const allowed = mobility ? densityRank(i) < density : body.ordinal < Math.round(density * body.total);
      // Distant walkers keep their timetable at a lower simulation frequency.
      if(distance>78**2&&body.loop&&!body.crossingStarted&&!body.panic){
        body.elapsed=(body.elapsed||0)+frameDt;
        if((updates+i)%5!==0){rig.g.visible=false;continue;}
      }
      const dt=Math.max(0,body.elapsed||frameDt);body.elapsed=0;
      const nearby=p.distanceToSquared(player.pos);
      const away=mobility && allowed && (body.loop || distance<78**2 || body.bus) && schedule(body,i,p,nearby<25,dt);
      const points=body.points;
      rig.g.visible = allowed && !away && distance < 72 ** 2;
      if (!rig.g.visible && !body.crossingStarted && (!allowed||away||!body.destination)) continue;
      body.wait -= dt;
      const close = player.pos.y < 1.5 && p.distanceToSquared(player.pos) < 1.85 ** 2;
      const scared=body.panic>0 || ((danger||player.st==='atk')&&nearby<81&&!body.crossingStarted);
      const filming=!scared&&!body.crossingStarted&&nearby<60&&(player.parkourTime>0||player.tricks?.active||player.st==='swing'||fame>=100&&i%5===0);
      if(filming&&!body.phone){
        body.phone=new THREE.Mesh(handset,screen);
        rig.hdR.add(body.phone);body.phone.position.set(0,-.035,.035);
        body.phone.rotation.x=1.5;
        const back=new THREE.Mesh(new THREE.BoxGeometry(.151,.254,.049),new THREE.MeshStandardMaterial({color:0x231c36}));
        back.position.z=.024;body.phone.add(back);
      }
      if(body.phone)body.phone.visible=filming;
      if(scared){
        body.wait=0;
        if(body.loop && points[body.next].distanceToSquared(player.pos)<nearby){
          body.dir*=-1;
          body.next=(body.next+body.dir+points.length)%points.length;
        }
      }else if(filming){
        body.wait=.18;body.phase='Talking';
        rig.g.rotation.y=Math.atan2(player.pos.x-p.x,player.pos.z-p.z);
      }
      if(close&&!scared&&!body.crossingStarted&&!neighbor){
        neighbor={name:names[i%names.length]+' '+(1+Math.floor(i/names.length)),role:body.role,
          line:filming?'Peguei o salto no celular! Vai pro canal?':outfit>=0?'Uniforme novo, Chico? Bom turno!':
            fame>20?'Eu te sigo no ChicoTube!':rain.visible?'Vou esperar a chuva passar.':'O ônibus leva você aos lugares que já visitou. Abre o Lagosta Maps!'};
      }
      const p2 = (!scared&&body.destination)||points[body.next];
      toward.subVectors(p2, p);
      const gap = toward.length();
      if (gap < 0.34) {
        if(body.resting)body.wait=.25;
        body.crossingStarted = false;
        if (!body.loop && (body.next === 0 || body.next === points.length - 1)) {
          body.dir *= -1;
          body.wait = 1.4 + random() * 2.6;
          body.phase = i % 2 ? 'Talking' : 'Idle';
        }
        body.next = (body.next + body.dir + points.length) % points.length;
      } else if (body.wait <= 0) {
        const [crossingX, crossingZ] = signalHub.crossings[0];
        const offsetZ = p.z - crossingZ;
        const crossing =
          body.crossing && Math.abs(p.x - crossingX) < 1 &&
          (body.dir === 1 ? offsetZ < -2.5 && offsetZ > -3.5 : offsetZ > 2.5 && offsetZ < 3.5);
        const cityCrossing = body.cityCrossing;
        const approaching = cityCrossing && body.next === (body.dir === 1 ? 2 : 1);
        const waitingOnSignal = approaching && !body.crossingStarted && !cityCrossingOpen(time, cityCrossing.junction);
        const wait = waitingOnSignal || (crossing && trafficSignal(time, 0) !== 'red');
        body.phase = (close && !scared && !body.crossingStarted) || wait ? 'Waiting' : 'Walking';
        let speed = body.phase === 'Walking' ? body.pace*(scared?2.6:rain.visible?1.6:1) : 0;
        for (const other of districtsById.get(body.district))
          if (
            other !== body && other.hp>0 &&
            other.rig.g.visible &&
            other.rig.g.position.distanceToSquared(p) < 0.91 ** 2
          )
            speed *= 0.72;
        body.speed = speed;
        if (speed > 0) {
          toward.divideScalar(gap);
          candidate.copy(p).addScaledVector(toward, speed * dt);
          if (approaching) {
            const onCurb = clamp((Math.abs(candidate.z - cityCrossing.z) - cityCrossing.halfRoad) / .45, 0, 1);
            candidate.y = .017 + (p2.y - .017) * onCurb;
          }
          const blockedByChico=!player.driving && Math.abs(candidate.y-player.pos.y)<1.45 &&
            Math.hypot(candidate.x-player.pos.x,candidate.z-player.pos.z)<player.r+rig.g.scale.x*.18+.04 &&
            candidate.distanceToSquared(player.pos)<nearby;
          let blocked=!physics.unobstructed(p,candidate,.6);
          if(body.destination&&!scared&&!blockedByChico&&blocked){
            // Sidestep street furniture, then rejoin the pavement.
            const side=i%2?1:-1;
            candidate.copy(p);candidate.x+=side*toward.z*speed*dt;candidate.z-=side*toward.x*speed*dt;
            blocked=!physics.unobstructed(p,candidate,.6);
            body.blocked=(body.blocked||0)+dt;
            if(body.blocked>1.4){body.route=null;body.blocked=0;}
          }
          if (blockedByChico || blocked) {
            if (!body.crossingStarted) {
              body.next = body.loop ? (body.next - body.dir + points.length) % points.length
                : clamp(body.next - body.dir, 0, points.length - 1);
              body.dir *= -1;
            }
            body.wait = .4;
          } else {
            body.crossingStarted = Boolean(approaching);
            p.copy(candidate);
          }
          rig.g.rotation.y = lerpAngle(
            rig.g.rotation.y,
            Math.atan2(toward.x, toward.z),
            1 - Math.exp(-6 * dt),
          );
        }
      }
      if (body.phase !== 'Walking') body.speed = 0;
      body.showMood?.(
        close && player.st === 'dash'
          ? 'angry'
          : close
            ? 'surprised'
            : body.phase === 'Talking'
              ? 'happy'
              : body.phase === 'Waiting'
                ? 'worried'
                : 'neutral',
      );
      if (rig.g.visible && (distance < 34 ** 2 || (updates + i) % 3 === 0)) {
        animRig(
          rig,
          { spd: body.speed, mode: 'free', air: false, vy: 0 },
          distance < 34 ** 2 ? dt : dt * 3,
        );
        if(filming){rig.sR.rotation.x=-1.62;rig.eR.rotation.x=-.68;}
        else if(body.resting&&body.activity==='lunch'){
          const bite=Math.max(0,Math.sin(time*2+i));
          rig.sR.rotation.x=-.8-bite*.56;rig.eR.rotation.x=-1.2-bite*.68;
        }else if(body.resting&&body.activity==='work'){
          rig.sL.rotation.x=-.88+.19*Math.sin(time*4+i);
          rig.sR.rotation.x=-.91-.19*Math.sin(time*4+i);
        }else if(body.resting){
          const friend=districtsById.get(body.district).find(o=>o!==body&&o.rig.g.visible&&o.resting&&p.distanceToSquared(o.rig.g.position)<10);
          if(friend){
            const q=friend.rig.g.position;
            rig.g.rotation.y=lerpAngle(rig.g.rotation.y,Math.atan2(q.x-p.x,q.z-p.z),1-Math.exp(-6*dt));
            rig.sR.rotation.x=-.65-.45*Math.sin(time*4+i);
            rig.head.rotation.x=.13*Math.sin(time*4+i);
            body.role='Conversando';
          }
        }
        else if (body.phase === 'Talking') rig.sR.rotation.x = -0.25 - Math.sin(time * 3.4 + i) * 0.22;
      }
    }
  }

  return {
    vehicles,walkers,smallVehicles,
    createPatrol(spec){
      const group=createVehicle(spec);
      group.name='capangas';
      group.visible=false;
      box(group,0x231d36,1.25,.09,.28,0,1.56,-.21);
      for(const s of [-1,1]){
        box(group,0xff433c,.5,.11,.23,s*.32,1.65,-.21,true);
        box(group,0xe03b35,.026,.12,2.1,s*.49*spec.size[0],.65,0);
      }
      patrols.push(group);
      scene.add(group);
      return group;
    },
    resetWalkers(){
      for(const body of walkers){
        if(body.reaction)body.rig.g.position.copy(body.reaction.origin);
        body.bus=body.route=body.destination=null;body.elapsed=body.cooldown=0;resetWalker(body);
      }
    },
    runOver(body,speed){
      if(hurtWalker(body,Math.round(speed*2.2),player.pos,reportCrime,true))audio.play('block');
    },
    collision(){reportCrime(1,'COLISÃO');},
    stolen(){reportCrime(2,'ROUBO DE VEÍCULO');},
    routine(seconds,fans,job,threat){
      dayTime=seconds%360;fame=fans;outfit=job;danger=threat;
      scene.userData.wetness=clamp(Math.min((dayTime-126)/5,(172-dayTime)/24),0,1);
      rain.visible=dayTime>126&&dayTime<148&&player.pos.y<58;
    },
    neighbor:()=>neighbor,
    strike(actor,attack,yaw) {
      const hit=strikeWalkers(walkers,actor,attack,yaw,physics,reportCrime,fx,audio);
      if(attack.radial)return hit;
      let target = null;
      let range = attack.range + .23;
      const forwardX = Math.sin(yaw), forwardZ = Math.cos(yaw);
      for (const entry of fleet) {
        const {group,spec} = entry;
        if (!group.visible || actor.hit.has(group) || actor.pos.y > group.position.y + spec.size[1] + .08) continue;
        probe.copy(actor.pos).sub(group.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP,-group.rotation.y);
        probe.set(clamp(probe.x,-spec.size[0]/2,spec.size[0]/2),.87,clamp(probe.z,-spec.size[2]/2,spec.size[2]/2));
        probe.applyAxisAngle(THREE.Object3D.DEFAULT_UP,group.rotation.y).add(group.position);
        const dx=probe.x-actor.pos.x, dz=probe.z-actor.pos.z;
        const distance=Math.hypot(dx,dz);
        if (distance > range || dx * forwardX + dz * forwardZ < distance * .2) continue;
        range = distance;
        target = entry;
        contact.copy(probe);
      }
      if (!target) return hit;
      actor.hit.add(target.group);
      reportCrime(1,'DANO A VEÍCULO');
      target.struckAt = time;
      fx.burst(contact.x,contact.y,contact.z,6,fx.SM2);
      fx.pixel?.('sparks',contact.x,contact.y,contact.z,1,1.3);
      audio.play('block');
      return true;
    },
    stepTraffic(dt, observer) {
      for(const body of walkers)if(body.reaction || body.panic>0)advanceWalker(body,dt,player,physics);
      time += dt;
      const density = clamp(settings.population ?? 1, 0, 1);
      // Keep a moving support in local space through a bend.
      let support;
      if(player.grounded&&!player.driving&&!player.mounted){
        support=vehicles.find(v=>{
          if(!v.enabled||!v.group.visible)return false;
          const [w,h,d]=v.spec.size;
          riderOffset.subVectors(player.pos,v.group.position);
          if(Math.abs(riderOffset.y-h)>.13)return false;
          riderOffset.applyAxisAngle(up,-v.group.rotation.y);
          return Math.abs(riderOffset.x)<w/2+.12&&Math.abs(riderOffset.z)<d/2+.12;
        });
      }
      traffic(dt, density, observer, true);
      if(support?.enabled){
        const g=support.group;
        riderOffset.applyAxisAngle(up,g.rotation.y).add(g.position);
        if(riderOffset.distanceToSquared(player.pos)<.5){
          player.pos.copy(riderOffset);player.parkourTime=.65;
        }
      }
    },
    update(dt, observer, playing) {
      if (!playing) {
        rain.visible=false;
        time += dt;
        traffic(dt, clamp(settings.population ?? 1, 0, 1), observer, false);
      }
      birds(time);
      updates++;
      const density = clamp(settings.population ?? 1, 0, 1);
      pedestriansStep(dt, density, observer);
      for (const signal of signals) {
        const phase = signal.phase(time);
        if (phase === signal.lastPhase) continue;
        signal.lastPhase = phase;
        for (const { material, name, color } of signal.bulbs) {
          const on = name === phase;
          material.emissiveIntensity = on ? 1.45 : 0.04;
          material.color.setHex(color).multiplyScalar(on ? 1 : .18);
        }
      }
      if (time > vaporAt && fx.pixel) {
        vaporAt = time + 0.28;
        for (const [index, [x, z]] of (mobility ? [] : [
          [-19, 63.7],
          [-7.2, 48.35],
          [6.75, 54.7],
          [17.7, 68.2],
        ]).entries()) {
          if (spot.set(x, 0, z).distanceToSquared(observer) < 32 ** 2 && (updates + index) % 2 === 0)
            fx.pixel('steam', x, 0.17, z, 1, 0.95);
        }
        for (const entry of vehicles) {
          if (
            !entry.group.visible ||
            entry.speed < 0.4 ||
            entry.group.position.distanceToSquared(observer) > 26 ** 2
          )
            continue;
          spot
            .set(0, 0.43, -entry.spec.size[2] * 0.55)
            .applyAxisAngle(THREE.Object3D.DEFAULT_UP, entry.group.rotation.y)
            .add(entry.group.position);
          fx.pixel('steam', spot.x, spot.y, spot.z, 1, 0.55);
        }
      }
      if (time > audioAt) {
        audioAt = time + 0.9 + random() * 1.6;
        const car = vehicles.find(
          ({ group }) => group.visible && group.position.distanceToSquared(observer) < 17 ** 2,
        );
        const talking = walkers.some(
          ({ rig, phase }) =>
            phase === 'Talking' && rig.g.visible && rig.g.position.distanceToSquared(observer) < 14 ** 2,
        );
        if (car) audio.play('streetTraffic');
        if (talking) audio.play('streetTalk');
      }
    },
  };
}
