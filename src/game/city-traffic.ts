import { CurvePath, LineCurve3, QuadraticBezierCurve3, Vector3 } from 'three';

type Axis = 'x' | 'z';
type Direction = 0 | 1 | 2 | 3;
type Street = {
  axis: Axis;
  at: number;
  min: number;
  max: number;
  width: number;
  sidewalk?: number;
  sidewalkY?: number;
};
export type CityMobilityPlan = { axesX: readonly number[]; axesZ: readonly number[]; streets: readonly Street[] };

type Junction = {
  index: number;
  x: number;
  z: number;
  horizontal: Street;
  vertical: Street;
  outgoing: Map<Direction, Link>;
  signalized: boolean;
};
type Link = { from: Junction; to: Junction; direction: Direction; street: Street };
type SignalPass = { at: number; end: number; junction: number; axis: Axis };
type Track = {
  path: CurvePath<Vector3>;
  length: number;
  signals: SignalPass[];
  spawnRanges: { from: number; to: number }[];
  arterial: boolean;
};

const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const rightOf = (direction: Direction) => ((direction + 1) % 4) as Direction;
const leftOf = (direction: Direction) => ((direction + 3) % 4) as Direction;
const roadY = .017;

export function citySignalPhase(seconds: number, junction: number, axis: Axis) {
  const time = (seconds + junction * 3.71) % 34 - (axis === 'x' ? 0 : 11);
  if (time >= 0 && time < 7.5) return 'green';
  return time >= 7.5 && time < 9 ? 'amber' : 'red';
}

export function cityCrossingOpen(seconds: number, junction: number) {
  const time = (seconds + junction * 3.71) % 34;
  return time >= 22 && time < 24.5;
}

function lanePoint(junction: Junction, link: Link, along: number) {
  const [dx, dz] = directions[link.direction];
  const side = link.street.width / 4;
  return new Vector3(junction.x - dz * side + dx * along, roadY, junction.z + dx * side + dz * along);
}

function approach(link: Link, junction: Junction) {
  const other = link.street.axis === 'x' ? junction.vertical : junction.horizontal;
  return Math.min(other.width / 2 + 2.55, Math.hypot(link.to.x - link.from.x, link.to.z - link.from.z) * .36);
}

function traceTrack(links: Link[]): Track {
  const path = new CurvePath<Vector3>();
  const signals: SignalPass[] = [];
  const spawnRanges: Track['spawnRanges'] = [];
  let length = 0;
  const add = (curve: LineCurve3 | QuadraticBezierCurve3) => {
    path.add(curve);
    length += curve.getLength();
  };

  links.forEach((link, index) => {
    const { from, to } = link;
    const next = links[(index + 1) % links.length];
    const start = lanePoint(from, link, approach(link, from));
    const entry = lanePoint(to, link, -approach(link, to));
    const exit = lanePoint(to, next, approach(next, to));
    const segmentStart = length;
    add(new LineCurve3(start, entry));
    if (length - segmentStart > 7) spawnRanges.push({ from: segmentStart + 4, to: length - 3 });

    const at = length;
    if (link.direction === next.direction) {
      add(new LineCurve3(entry, exit));
    } else {
      const intersection = link.street.axis === 'x'
        ? new Vector3(exit.x, roadY, entry.z)
        : new Vector3(entry.x, roadY, exit.z);
      add(new QuadraticBezierCurve3(entry, intersection, exit));
    }
    if (to.signalized) signals.push({ at, end: length, junction: to.index, axis: link.street.axis });
  });

  return { path, length, signals, spawnRanges,
    arterial: links.some(({ street }) => street.width >= 10) };
}

function clearSidewalk(street: Street) {
  return street.width / 2 + (street.sidewalk ?? 2.5) * .46;
}

function sidewalkRect(a: Junction, b: Junction) {
  const west = a.x + clearSidewalk(a.vertical);
  const east = b.x - clearSidewalk(b.vertical);
  const north = a.z + clearSidewalk(a.horizontal);
  const south = b.z - clearSidewalk(b.horizontal);
  const y = (a.horizontal.sidewalkY ?? 0) + .012;
  if (east - west < 1 || south - north < 1) return [];
  return [new Vector3(west, y, north), new Vector3(east, y, north),
    new Vector3(east, y, south), new Vector3(west, y, south)];
}

function pedestrianCrossing(junction: Junction) {
  const { x, z, horizontal, vertical } = junction;
  const side = clearSidewalk(horizontal);
  const crossingX = x + vertical.width / 2 + 1.775;
  const y = (horizontal.sidewalkY ?? 0) + .012;
  return { junction: junction.index, z, halfRoad: horizontal.width / 2, points: [
    new Vector3(crossingX + 6.5, y, z - side), new Vector3(crossingX, y, z - side),
    new Vector3(crossingX, y, z + side), new Vector3(crossingX + 6.5, y, z + side),
  ] };
}

export function makeCityMobility({ axesX, axesZ, streets }: CityMobilityPlan) {
  const junctions: Junction[] = [];
  const grid = axesZ.map((z, row) => axesX.map((x, col) => {
    const horizontal = streets.find((street) => street.axis === 'x' && street.at === z && x >= street.min && x <= street.max);
    const vertical = streets.find((street) => street.axis === 'z' && street.at === x && z >= street.min && z <= street.max);
    if (!horizontal || !vertical) return null;
    const junction: Junction = { index: row * axesX.length + col, x, z, horizontal, vertical, outgoing: new Map(), signalized: false };
    junctions.push(junction);
    return junction;
  }));

  grid.forEach((row, z) => row.forEach((from, x) => {
    if (!from) return;
    directions.forEach(([dx, dz], direction) => {
      const to = grid[z + dz]?.[x + dx];
      if (!to) return;
      const street = dx ? from.horizontal : from.vertical;
      if (street !== (dx ? to.horizontal : to.vertical)) return;
      const heading = direction as Direction;
      from.outgoing.set(heading, { from, to, direction: heading, street });
    });
    from.signalized = from.outgoing.size === 4 && (x + z * 2) % 5 === 2;
  }));

  const unexplored = new Set(junctions.flatMap(({ outgoing }) => [...outgoing.values()]));
  const tracks: Track[] = [];
  while (unexplored.size) {
    const first = unexplored.values().next().value!;
    const links: Link[] = [];
    let link: Link | undefined = first;
    while (link && unexplored.delete(link)) {
      const { to, direction }: Link = link;
      links.push(link);
      const options: Direction[] = [rightOf(direction), direction, leftOf(direction)];
      link = to.signalized ? to.outgoing.get(direction) : options.map((side) => to.outgoing.get(side)).find(Boolean);
    }
    if (link === first && links.length >= 4) tracks.push(traceTrack(links));
  }

  const sidewalks = grid.slice(0, -1).flatMap((row, z) => row.slice(0, -1).flatMap((a, x) => {
    const b = grid[z + 1][x + 1];
    if (!a || !b || !a.outgoing.has(0) || !a.outgoing.has(1) || !b.outgoing.has(2) || !b.outgoing.has(3)) return [];
    const points = sidewalkRect(a, b);
    return points.length ? [points] : [];
  }));

  const signals = junctions.filter(({ signalized }) => signalized);
  return { tracks, sidewalks, signals, crossings: signals.map(pedestrianCrossing) };
}
