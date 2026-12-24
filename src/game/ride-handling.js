import {MathUtils} from 'three';

// Speeds in m/s, acceleration and drag in m/s², steering in rad/s.
// Tight pivots for foot-powered rides, wider arcs for the motorcycle.
const profiles={
  Bicicleta:{accel:8,drag:2.8,brake:19,pivot:1.95,corner:2.65,fast:1.63,response:13},
  Skate:    {accel:7,drag:2.1,brake:16,pivot:2.45,corner:2.98,fast:1.94,response:14},
  Patins:   {accel:8,drag:2.5,brake:18,pivot:2.85,corner:3.28,fast:2.12,response:16},
  Carrinho: {accel:6,drag:4.1,brake:15,pivot:2.1,corner:2.52,fast:1.86,response:10},
  Moto:     {accel:12,drag:3.7,brake:26,pivot:1.48,corner:2.37,fast:1.21,response:11}
};

export function handleRide(kind,max,speed,turn,gas,steer,braking,dt){
  const tune=profiles[kind];
  const reversing=speed*gas<0;
  const target=braking||reversing?0:gas*(gas<0?4:max);
  const rate=braking||reversing?tune.brake:gas?tune.accel:tune.drag;
  speed+=MathUtils.clamp(target-speed,-rate*dt,rate*dt);
  const response=tune.response*(steer*turn<=0?1.5:1);
  turn=MathUtils.damp(turn,steer,response,dt);
  if(!steer&&Math.abs(turn)<.001)turn=0;
  const v=Math.abs(speed);
  const low=MathUtils.lerp(tune.pivot,tune.corner,MathUtils.smoothstep(v,0,4));
  const yawRate=MathUtils.lerp(low,tune.fast,MathUtils.smoothstep(v,4,max));
  // Blend through zero on reverse instead of snapping the steering direction.
  const direction=1-2*MathUtils.smoothstep(-speed,0,1.5);
  return {speed,turn,rotation:-turn*direction*yawRate*dt};
}
