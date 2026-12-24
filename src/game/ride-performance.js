import {clamp} from '../engine/math';

// Sample in distance space so the stride, cranks and wheels stop together.
export function rideMotion(kind){
  return {kind,phase:0,pace:0,lean:0,brake:0,clock:0};
}

export function advanceRide(m,speed,turn,braking,dt){
  const ease=1-Math.exp(-10*dt);
  m.clock+=dt;
  m.phase+=speed*dt;
  m.pace+=(clamp(Math.abs(speed)/7,0,1)-m.pace)*ease;
  m.lean+=(turn*m.pace-m.lean)*ease;
  m.brake+=((braking?m.pace:0)-m.brake)*ease;
}

// Two links, measured from the hip to the underside of Chico's shoe.
function pedal(t,side,angle){
  const z=.12+.105*Math.sin(angle), y=.47-.105*Math.cos(angle);
  const knee=Math.acos(clamp((z*z+y*y-.26**2-.33**2)/(2*.26*.33),-1,1));
  t[side+'kx']=knee;
  t[side+'lx']=-Math.atan2(z,y)-Math.atan2(.33*Math.sin(knee),.26+.33*Math.cos(knee));
}

export function ridePose(t,{kind,phase,pace,lean,brake,clock}){
  const wave=Math.sin(phase*1.68),push=pace*wave;
  Object.assign(t,{y:.36,hx:.21,hd:-.14,hz:0,ty:0,rt:0,headYaw:-lean*.28,
    headRoll:-lean*.1,lsx:-1.04,rsx:-1.04,lsz:-.22,rsz:.22,lex:-.5,rex:-.5,
    llx:-.32,rlx:-.32,lkx:.54,rkx:.54,llz:0,rlz:0,lgs:1,rgs:1});
  switch(kind){
    case 'Bicicleta': {
      const a=phase*2.25;
      t.y=.55;t.hx=.39+.16*pace;t.hd=-.26;t.hz=Math.sin(a)*pace*.054;
      t.ty=.09*pace*Math.cos(a);t.llz=.06;t.rlz=-.06;
      pedal(t,'l',a);pedal(t,'r',a+Math.PI);break;
    }
    case 'Moto':
      t.y=.55-.023*brake;t.hx=.48+.39*pace-.3*brake;t.hd=-t.hx*.79;
      t.hz=lean*.23;t.ty=-lean*.19;t.llz=.19;t.rlz=-.19;
      t.llx=t.rlx=-.97;t.lkx=t.rkx=1.51;break;
    case 'Skate': {
      const kick=pace*Math.max(0,-wave)**2, squat=.32*pace+.31*brake;
      t.y=.35-.08*squat-.024*kick;t.hx=.24+squat*.35;
      t.rt=1.37;t.ty=-.63+.12*push;t.headYaw=-.72-lean*.22;
      t.llx=-.22-squat;t.lkx=.43+squat*1.7;
      t.rlx=-.24-squat+.34*kick;t.rkx=.45+squat*1.62-.32*kick;
      t.llz=.31;t.rlz=-.26-.52*kick;t.lsz=.62+.32*pace;t.rsz=-.63-.39*pace;
      t.lsx=-.43+push*.17;t.rsx=.19-.33*push;break;
    }
    case 'Patins':
      t.y=.34-.043*pace;t.hx=.23+.39*pace;t.hd=-t.hx*.65;
      t.hz=push*.067;t.ty=.26*push;
      t.llx=-.46-push*.32;t.rlx=-.46+push*.32;
      t.lkx=.46+push*.24;t.rkx=.46-push*.24;
      t.llz=.32*Math.max(0,-push);t.rlz=-.32*Math.max(0,push);
      t.lsx=-.5+push*.95;t.rsx=-.5-push*.95;t.lsz=.32;t.rsz=-.32;break;
    case 'Carrinho':
      t.y=.36-.026*Math.abs(push);t.hx=.17+.35*pace;t.hd=-.6*t.hx;
      t.llx=-.18+.84*push;t.rlx=-.18-.84*push;
      t.lkx=.21+Math.max(0,push);t.rkx=.21+Math.max(0,-push);break;
    case 'Barco':
      t.y=.42;t.hx=.13+.07*Math.sin(clock*3);t.hd=-.12;
      t.ty=-lean*.35;t.hz=-.05*Math.sin(clock*2.6);
      t.llx=t.rlx=-1.21;t.lkx=t.rkx=1.34;t.llz=.2;t.rlz=-.2;break;
  }
}
