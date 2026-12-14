import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Vector3 } from 'three';
import { createServer } from 'vite';

let vite, plan, city, citySignalPhase, cityCrossingOpen;

before(async () => {
  vite = await createServer({
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  const { createPlannedCity } = await vite.ssrLoadModule('/src/game/planned-city.ts');
  const { makeCityMobility, citySignalPhase: signal, cityCrossingOpen: crossing } =
    await vite.ssrLoadModule('/src/game/city-traffic.ts');
  plan = createPlannedCity().cityPlan;
  city = makeCityMobility(plan);
  citySignalPhase = signal;
  cityCrossingOpen = crossing;
});
after(() => vite?.close());

function occupiesStreet(street, x, z) {
  const [along, side] = street.axis === 'x' ? [x, z] : [z, x];
  return along >= street.min && along <= street.max && Math.abs(side - street.at) <= street.width / 2;
}

test('os circuitos fechados ocupam as duas mãos e mantêm a carroceria dentro do asfalto', () => {
  const { axesX, axesZ } = plan;
  const edges = (axesX.length - 1) * axesZ.length + (axesZ.length - 1) * axesX.length;
  assert.equal(city.tracks.reduce((count, track) => count + track.path.curves.length / 2, 0), edges * 2);

  const center = new Vector3();
  const heading = new Vector3();
  for (const track of city.tracks) {
    assert.ok(track.path.getPoint(0).distanceTo(track.path.getPoint(1)) < .001);
    assert.ok(track.spawnRanges.length >= 4);
    const [halfWidth, halfLength] = track.arterial ? [2.29 / 2, 5.72 / 2] : [1, 4.35 / 2];
    for (let distance = 0; distance < track.length; distance += .5) {
      track.path.getPoint(distance / track.length, center);
      track.path.getTangent(distance / track.length, heading);
      for (const width of [-halfWidth, halfWidth]) {
        for (const length of [-halfLength, halfLength]) {
          const x = center.x + heading.x * length + heading.z * width;
          const z = center.z + heading.z * length - heading.x * width;
          assert.ok(plan.streets.some((street) => occupiesStreet(street, x, z)), `veículo fora da rua em ${x}, ${z}`);
        }
      }
    }
  }
});

test('as calçadas têm circuitos por quadra e a faixa abre com tempo para completar a travessia', () => {
  assert.equal(city.sidewalks.length, plan.blocks.length);
  for (const points of city.sidewalks) {
    for (const { x, y, z } of points) {
      assert.ok(!plan.streets.some((street) => occupiesStreet(street, x, z)));
      assert.ok(plan.streets.some((street) => {
        const side = street.axis === 'x' ? z : x;
        return Math.abs(side - street.at) < street.width / 2 + street.sidewalk && y >= street.sidewalkY;
      }));
    }
  }

  assert.ok(city.crossings.length >= 4);
  for (const { junction, points } of city.crossings) {
    const crossingTime = points[1].distanceTo(points[2]) / 1.76;
    for (let seconds = 0; seconds < 34; seconds += .2) {
      const a = citySignalPhase(seconds, junction, 'x');
      const b = citySignalPhase(seconds, junction, 'z');
      assert.ok(a === 'red' || b === 'red');
      if (!cityCrossingOpen(seconds, junction)) continue;
      assert.equal(a, 'red');
      assert.equal(b, 'red');
      assert.equal(citySignalPhase(seconds + crossingTime, junction, 'x'), 'red');
      assert.equal(citySignalPhase(seconds + crossingTime, junction, 'z'), 'red');
    }
  }
});
