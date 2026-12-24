import * as THREE from 'three';
import type { ChapterArt } from './campaign';
import { cityLight } from './day-cycle';

export function createCityLighting(scene: THREE.Scene, horizon: number, art?: ChapterArt) {
  const skyTop = { value: new THREE.Color() };
  const skyHorizon = { value: new THREE.Color() };
  const stars = { value: 0 };
  const skyTime = { value: 0 };
  const skySun = { value: new THREE.Vector3() };
  scene.userData.citySky = {skyTop,skyHorizon,stars};
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(horizon, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { skyTop, skyHorizon, stars, skyTime, skySun },
      vertexShader: `
        varying vec3 vSky;
        void main() {
          vSky = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 skyTop;
        uniform vec3 skyHorizon;
        uniform float stars;
        uniform float skyTime;
        uniform vec3 skySun;
        varying vec3 vSky;
        float randomCell(vec2 p) {
          return fract(sin(dot(p, vec2(123.4, 237.9))) * 43758.5453);
        }
        float cloudNoise(vec2 p) {
          vec2 f = fract(p);
          vec2 c = floor(p);
          f = f*f*(3.0-2.0*f);
          return mix(mix(randomCell(c), randomCell(c+vec2(1.,0.)),f.x),
            mix(randomCell(c+vec2(0.,1.)),randomCell(c+vec2(1.,1.)),f.x),f.y);
        }
        void main() {
          vec3 direction = normalize(vSky);
          float height = smoothstep(0.01, 0.72, direction.y);
          vec3 c = mix(skyHorizon, skyTop, height);
          c += pow(max(dot(direction,skySun),0.),78.) * (1.-stars) * vec3(.24,.16,.05);
          vec2 cloud = direction.xz / max(direction.y + .24, .35) * vec2(3.8, 5.4) + vec2(skyTime * .022, 1.62);
          cloud = floor(cloud * 43.) / 43.;
          float shape = cloudNoise(cloud) * .77 + cloudNoise(cloud * 2.26) * .23;
          float clouds = smoothstep(.55,.667,shape) * smoothstep(.055,.24,direction.y) * (1.-stars*.86);
          vec3 mist = mix(vec3(.48,.68,.85),vec3(.98,.91,.79),smoothstep(.63,.78,shape));
          c = mix(c,mist,clouds*.92);
          vec2 cell = floor(vec2(atan(direction.z, direction.x), direction.y) * 110.0);
          float speck = step(0.998, fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453));
          float haze = sin(direction.x * 43.0 + direction.y * 25.0) * 0.012 * (1.0 - height);
          gl_FragColor = vec4(c + haze + speck * stars * height * vec3(0.68, 0.76, 0.9), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  // Render the opaque sky after buildings so hidden cloud fragments can
  // fail the depth test before running the procedural sky shader.
  sky.renderOrder = 5;
  scene.add(sky);

  const diskMaterial = new THREE.MeshBasicMaterial({ color: 0xffe79b, fog: false, toneMapped: false });
  const disk = new THREE.Mesh(new THREE.CircleGeometry(1, 24), diskMaterial);
  disk.name = 'Sol e Lua';
  scene.add(disk);
  const bounce = new THREE.HemisphereLight(0xdaf2ff, 0xc0917c, 2);
  const sun = new THREE.DirectionalLight(0xffe3b2, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 2.1;
  sun.shadow.bias = -0.00017;
  sun.shadow.normalBias = 0.035;
  Object.assign(sun.shadow.camera, { left: -31, right: 31, top: 31, bottom: -31, near: 1, far: 104 });
  scene.add(bounce, sun, sun.target);
  sun.name = 'ItabunaSun';

  const fog = new THREE.FogExp2(0x566c78, 0.006);
  scene.fog = fog;
  const tinted = (hex: THREE.ColorRepresentation, original: THREE.ColorRepresentation | undefined, blend: number) =>
    new THREE.Color(hex).lerp(new THREE.Color(original ?? hex), blend);
  const colors = {
    day: [tinted(0x258cf0, art?.sky[1], .08), tinted(0xbceeff, art?.sky[2], .08),
      tinted(0x9ed4eb, art?.fog, .14), tinted(0xffecc4, art?.light, .12), new THREE.Color(0xe4f0ff)],
    dusk: [tinted(0x714c84, art?.sky[0], .2), new THREE.Color(0xfbaa74), new THREE.Color(0xa97977),
      new THREE.Color(0xffa65f), new THREE.Color(0xdab2c6)],
    night: [tinted(0x111730, art?.sky[0], .18), tinted(0x414e74, art?.fog, .24), new THREE.Color(0x313c5b),
      new THREE.Color(0x809dd9), new THREE.Color(0x9eb4e9)],
  };
  const lampPositions: THREE.Vector3[] = [];
  const glowing: THREE.MeshStandardMaterial[] = [];
  const lights = Array.from({ length: 3 }, () => {
    const light = new THREE.PointLight(0xffcf8a, 0, 15, 2);
    scene.add(light);
    return light;
  });
  let lastUpdate = -Infinity;
  let period = 'Dia';
  const offset = new THREE.Vector3();
  const right = new THREE.Vector3(), up = new THREE.Vector3();
  const texel = (sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;
  const buckets: { at: THREE.Vector3; distance: number }[] = [];
  const moon = new THREE.Color(0xd6e1fb);
  const gold = new THREE.Color(0xffeb8f);

  function followLight(position: THREE.Vector3, seconds: number) {
    sun.target.position.set(position.x, Math.max(0,position.y), position.z);
    if (seconds - lastUpdate >= .12 || seconds < lastUpdate) {
      lastUpdate = seconds;
      skyTime.value = seconds;
      const light = cityLight(seconds);
      period = light.period;
      const mix = (target: THREE.Color, slot: number) =>
        target.copy(colors.day[slot]).lerp(colors.dusk[slot], light.evening).lerp(colors.night[slot], light.night);
      mix(skyTop.value, 0);
      mix(skyHorizon.value, 1);
      mix(fog.color, 2);
      mix(sun.color, 3);
      mix(bounce.color, 4);
      fog.density = 0.0039 + .0024 * light.night;
      stars.value = light.night * .88;
      bounce.intensity = .85 + 1.05 * light.sunlight;
      sun.intensity = 2.64 * light.sunlight;
      sun.shadow.intensity = .86 - .28 * light.night;
      const horizontal = Math.cos(light.altitude);
      offset.set(Math.sin(light.azimuth) * horizontal, Math.sin(light.altitude),
        -Math.cos(light.azimuth) * horizontal);
      skySun.value.copy(offset);
      disk.position.copy(offset).multiplyScalar(horizon * .88);
      disk.scale.setScalar(horizon * (.047 - light.night * .026));
      diskMaterial.color.copy(gold).lerp(moon, light.night);
      disk.lookAt(0, 0, 0);
      offset.multiplyScalar(49);
      for (const material of glowing) material.emissiveIntensity = .03 + light.night * 1.14 + light.evening * .2;
      if (light.night > .06) {
        buckets.length = 0;
        for (const at of lampPositions) {
          const distance = at.distanceToSquared(position);
          if (distance < 23 ** 2) buckets.push({ at, distance });
        }
        buckets.sort((a, b) => a.distance - b.distance);
      }
      lights.forEach((lamp, index) => {
        const nearest = light.night > .06 ? buckets[index] : undefined;
        if (nearest) lamp.position.copy(nearest.at);
        lamp.intensity = nearest ? 57 * light.night * (1-THREE.MathUtils.smoothstep(Math.sqrt(nearest.distance), 3, 23)) : 0;
      });
    }
    // Anchor the shadow grid to the city, not to subpixel camera motion.
    right.crossVectors(sun.up,offset).normalize();
    up.crossVectors(offset,right).normalize();
    const target=sun.target.position;
    const x=target.dot(right),y=target.dot(up);
    target.addScaledVector(right,Math.round(x/texel)*texel-x);
    target.addScaledVector(up,Math.round(y/texel)*texel-y);
    sun.position.copy(target).add(offset);
    return period;
  }
  return { sun, followLight, lampPositions, glowing };
}
