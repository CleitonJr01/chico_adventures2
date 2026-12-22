import { Mesh, MeshBasicMaterial, OctahedronGeometry, RingGeometry, Vector3, DoubleSide } from 'three';
import { animRig, createCastRig } from './rig';
import liaPortrait from '../assets/menu/retrato-lia.webp';
import { cityGuide } from './planned-city';
import { readCityCheckpoint, saveCityCheckpoint, readRecords, earnedAbilities } from './progress';

export function createMission({layout,cast,controls,scene,camera,hud,audio,player,style,enemies,placePlayer}) {
  const target = new Vector3(), markerPoint = new Vector3();
  const marker = new Mesh(new OctahedronGeometry(0.29), new MeshBasicMaterial({ color: 0xa0ffe3 }));
  const beacon = new Mesh(
    new RingGeometry(0.91, 1.04, 32).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: 0x7ee1c9,
      side: DoubleSide,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  const npc = createCastRig(cast, 'lia', 1.68, scene);
  npc.g.position.fromArray(cityGuide);
  npc.g.rotation.y = .36;
  scene.add(marker, beacon);
  marker.visible = beacon.visible = false;
  let cityPoint = layout.playerSpawn;
  let talked = false;
  const near = () => Math.hypot(player.pos.x-cityGuide[0],player.pos.z-cityGuide[2]) < 2.4 &&
    Math.abs(player.pos.y-cityGuide[1]) < 1.5;

  function updateTarget(at, now) {
    markerPoint.fromArray(at);
    beacon.position.copy(markerPoint).y += 0.039;
    marker.position.copy(markerPoint).y += 1.2 + 0.12 * Math.sin(now * 0.005);
    marker.rotation.y = now * 0.0019;
    camera.updateMatrixWorld();
    target.copy(marker.position).applyMatrix4(camera.matrixWorldInverse);
    const behind = target.z >= -0.1;
    if (behind) target.z = -Math.max(0.1, Math.abs(target.z));
    target.applyMatrix4(camera.projectionMatrix);
    if (behind && Math.abs(target.x) < 0.9) target.x = Math.sign(target.x || 1) * 0.9;
    const edge = Math.max(Math.abs(target.x) / 0.86, Math.abs(target.y) / 0.68, 1);
    const distance = Math.hypot(markerPoint.x - player.pos.x, markerPoint.z - player.pos.z);
    const elevation = markerPoint.y - player.pos.y;
    hud.waypoint(target.x / edge, target.y / edge, distance, elevation,
      behind || edge > 1 ? Math.atan2(-target.y, target.x) : null);
  }

  return {
    guideTo(at, now) {
      marker.visible = beacon.visible = Boolean(at);
      if (at) updateTarget(at, now);
      else hud.waypoint(null);
    },
    reset(mode) {
      cityPoint = mode === 'continue-city' ? readCityCheckpoint() ?? layout.playerSpawn : layout.playerSpawn;
      talked = false;
      style.reset();
      player.extraDash = Number(readRecords().extraDash);
      player.perks = earnedAbilities();
      placePlayer(cityPoint);
      enemies.setRoster([]);
    },
    save() { return saveCityCheckpoint(cityPoint); },
    interact() {
      if (!near()) return;
      audio.play('nav');
      hud.dialog([
        {speaker:'Lia Válvula', role:'Mecânica do bairro', portrait:liaPortrait,
          text:talked ? 'Procure as escadas de metal nas fachadas. Os cabos dourados ligam as coberturas.'
            : 'Quer ganhar umas fichas? O balcão de cartas fica aqui do lado. Atravesse a Avenida do Cacau para pegar as pizzas.'},
        {speaker:'ChicoNerd', expression:'pensativo', text:'Se eu for pelos telhados, nem pego trânsito!'},
      ]);
      talked = true;
    },
    defeat() {
      placePlayer(cityPoint);
      audio.cue('loss');
    },
    step() {
      if (player.grounded && player.st === 'free') cityPoint = player.pos.toArray();
    },
    draw(now, playing, dt) {
      if (near()) npc.g.rotation.y = Math.atan2(player.pos.x-cityGuide[0],player.pos.z-cityGuide[2]);
      animRig(npc, {spd:0, mode:'free', air:false, vy:0, tw:1}, dt);
      npc.sL.rotation.z += Math.sin(now*.002)*dt*.64;
      npc.head.rotation.z += Math.sin(now*.0016+1)*dt*.42;
      hud.interact(playing && near() ? 'Lia Válvula' : null, controls.code('interact'));
      this.guideTo(null);
      if (playing) hud.objective({
        chapter:'Itabuna City', title:'Exploração livre', count:null, progress:null, seconds:null,
        hint:'Rua da Rádio • Cartas a oeste da Av. do Cacau e pizzas a leste. Escadas amarelas levam às lajes.',
      });
    },
  };
}
