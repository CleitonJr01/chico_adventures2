export const streetSize = { laneOffset: 1.43, roadWidth: 5.85, sidewalks: 7.45, turnRadius: 3.65 } as const;

type VehicleModel = 'car' | 'taxi' | 'bus' | 'pickup' | 'van' | 'suv';
type Vehicle = {
  model: VehicleModel;
  size: readonly [width: number, height: number, length: number];
  color: number;
  speed: number;
};

const vehicles = {
  car: { model: 'car', size: [1.86, 1.56, 3.72], color: 0xeb3436, speed: 6.2 },
  taxi: { model: 'taxi', size: [1.9, 1.82, 3.86], color: 0xffb922, speed: 5.8 },
  bus: { model: 'bus', size: [2.29, 2.91, 5.72], color: 0x295bd1, speed: 4.4 },
  pickup: { model: 'pickup', size: [1.99, 1.74, 4.35], color: 0xb22ec7, speed: 5.6 },
  van: { model: 'van', size: [1.97, 2.24, 4.31], color: 0xf96a42, speed: 5.4 },
  suv: { model: 'suv', size: [1.95, 1.93, 4.14], color: 0x13a093, speed: 6.0 },
} as const satisfies Record<VehicleModel, Vehicle>;

export const streetVehicles: readonly Vehicle[] = [
  vehicles.car, vehicles.taxi, vehicles.bus, vehicles.pickup,
  vehicles.van, vehicles.suv, { ...vehicles.car, color: 0x59baff, speed: 5.9 },
];

export const parkedVehicles = [
  { x: -18.9, z: 47.69, yaw: Math.PI / 2, spec: vehicles.pickup },
  { x: -19.6, z: 65.6, yaw: Math.PI, spec: vehicles.taxi },
  { x: 17.4, z: 66.5, yaw: 0, spec: vehicles.van },
] as const;
