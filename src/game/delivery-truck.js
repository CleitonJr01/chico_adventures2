import * as T from 'three';

// Shared artwork for both sides of the refrigerated box, facing outwards.
export function cargoPaint(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');
  const paper='#ffebcb', dark='#193849', orange='#ef592a', gold='#ffbc31';
  c.fillStyle=paper;c.fillRect(0,0,1024,512);
  function stripe(y,h,color){
    c.fillStyle=color;c.beginPath();
    c.moveTo(0,y);c.lineTo(1024,y-100);c.lineTo(1024,y+h-100);c.lineTo(0,y+h);c.fill();
  }
  stripe(165,292,dark);stripe(469,24,orange);stripe(133,20,gold);
  c.translate(512,256);c.rotate(-.097);
  c.fillStyle=orange;c.beginPath();c.arc(-300,0,166,0,Math.PI*2);c.fill();
  c.lineWidth=9;c.strokeStyle=paper;c.stroke();
  // A split cocoa pod and leaves, also legible on low render scales.
  c.save();c.translate(-305,17);c.rotate(.52);
  c.fillStyle=gold;c.strokeStyle=dark;c.lineWidth=9;
  c.beginPath();c.moveTo(0,-97);c.bezierCurveTo(108,-89,100,46,0,121);
  c.bezierCurveTo(-100,46,-108,-89,0,-97);c.fill();c.stroke();
  for(const s of [-1,1]){
    c.beginPath();c.moveTo(0,-97);c.bezierCurveTo(s*44,-61,s*32,68,0,113);c.stroke();
    c.fillStyle='#62cf98';c.beginPath();c.moveTo(0,-95);
    c.quadraticCurveTo(s*41,-157,s*94,-107);c.quadraticCurveTo(s*55,-64,0,-95);c.fill();c.stroke();
  }
  c.restore();c.textAlign='center';
  c.fillStyle=paper;c.font='italic 1000 177px sans-serif';c.fillText('CACAU',170,30,580);
  c.fillStyle=gold;c.font='bold 54px sans-serif';c.fillText('E X P R E S S O',170,102,520);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshStandardMaterial({map,roughness:.54});
}

// Coordinates are fractions of the same width, height and length as the collider.
export function deliveryTruck(body,paint,art,{box,panel,surface,sign}){
  const navy=0x20233a,steel=0x8794a6,silver=0xc6ced0,cream=0xffebcb,
    glass=0x274568,blue=0x517da2,amber=0xffad32,red=0xd22a38;
  const part=(...args)=>box(body,...args);
  const face=(...args)=>panel(body,...args);
  // Chamfered cab cross-sections. The roof fairing rises towards the box.
  function cab(color,rows){
    const verts=[],faces=[];
    for(const [y,w,back,front] of rows){
      const i=verts.length;
      verts.push([-w+.045,y,back],[w-.045,y,back],[w,y,back+.017],[w,y,front-.026],
        [w-.067,y,front],[-w+.067,y,front],[-w,y,front-.026],[-w,y,back+.017]);
      if(i)for(let j=0;j<8;j++){
        const k=(j+1)%8;faces.push([i-8+j,i-8+k,i+k,i+j]);
      }
    }
    const cap=[0,1,2,3,4,5,6,7];
    faces.push(cap,cap.map(i=>verts.length-8+i));
    surface(body,color,verts,faces);
  }
  part(navy,.61,.17,.925,0,.207,0);
  cab(paint,[[.32,.453,.191,.482],[.48,.468,.191,.491],[.77,.45,.191,.458],[.811,.426,.194,.45]]);
  cab(0xc84127,[[.787,.46,.19,.47],[.813,.451,.19,.465]]);
  cab(paint,[[.813,.424,.193,.444],[.89,.405,.194,.356],[.955,.378,.194,.243]]);
  // Windshield follows the rake of the cab. Short highlights sit on the glass.
  function screen(color,l,r,b,t,depth){
    const z=y=>.491-(y-.48)*.033/.29+depth;
    face(color,[[l,b,z(b)],[r,b,z(b)],[r,t,z(t)],[l,t,z(t)]]);
  }
  screen(navy,-.389,.389,.489,.772,.002);
  screen(glass,-.371,.371,.507,.756,.003);
  screen(blue,-.37,.37,.684,.75,.004);
  screen(navy,-.37,.37,.736,.755,.005);
  for(const x of [-.19,.19]){
    part(navy,.268,.009,.006,x,.537,.489).rotation.z=.07;
    part(navy,.13,.009,.005,x-.071,.516,.492).rotation.z=.34;
  }
  part(navy,.82,.024,.05,0,.769,.466);
  part(paint,.84,.018,.05,0,.784,.467);
  for(const x of [-.31,-.155,0,.155,.31])part(amber,.056,.017,.012,x,.801,.466);
  // Nose, inset grille, polished bars and split bumper.
  part(paint,.85,.17,.077,0,.255,.442);
  part(navy,.55,.231,.026,0,.324,.485);
  for(let i=0;i<5;i++)part(steel,.49,.012,.008,0,.252+i*.037,.5);
  part(silver,.096,.077,.011,0,.385,.505).rotation.z=Math.PI/4;
  part(navy,.061,.049,.011,0,.385,.512).rotation.z=Math.PI/4;
  part(navy,.9,.104,.06,0,.168,.468);
  part(steel,.91,.053,.062,0,.18,.471);
  part(navy,.38,.04,.012,0,.143,.499);
  sign(body,'ITB-007','#20233a','#ffefd1',.211,.053,0,.186,.504);
  // Cargo floor and metal roof rails, lifted clear of the rear tandem.
  part(navy,.94,.049,.65,0,.341,-.157);
  part(cream,.938,.594,.64,0,.668,-.158);
  part(silver,.962,.031,.658,0,.981,-.158);
  part(steel,.963,.029,.655,0,.37,-.158);
  part(navy,.943,.578,.022,0,.671,-.479);
  part(navy,.63,.106,.042,0,.263,-.46);
  for(let i=0;i<7;i++)part(cream,.898,.007,.009,0,.998,-.415+i*.088);
  part(steel,.94,.05,.047,0,.151,-.47);
  sign(body,'ITB-007','#20233a','#ffefd1',.211,.053,0,.256,-.484,Math.PI);
  for(const s of [-1,1]){
    const side=(color,x,y,z,w,h,d)=>part(color,w,h,d,s*x,y,z);
    // Recessed side windows, seals and handles.
    const windowPane=(color,b,t,back,front,depth)=>{
      const x=y=>s*(.468-(y-.48)*.018/.29+depth);
      face(color,[[x(b),b,back],[x(b),b,front],[x(t),t,front-.024],[x(t),t,back]]);
    };
    windowPane(navy,.488,.767,.237,.451,.002);
    windowPane(glass,.506,.749,.245,.442,.003);
    windowPane(blue,.684,.747,.246,.426,.004);
    side(navy,.466,.409,.237,.009,.146,.004);
    side(navy,.469,.445,.27,.018,.028,.04);
    side(silver,.48,.449,.27,.011,.009,.031);
    side(cream,.466,.367,.332,.008,.021,.226);
    side(navy,.495,.688,.442,.118,.018,.013);
    side(navy,.537,.616,.438,.067,.141,.031);
    side(steel,.537,.624,.421,.051,.101,.006);
    side(amber,.537,.586,.455,.05,.019,.005);
    side(navy,.363,.308,.489,.163,.097,.023);
    part(0xffe3a3,.116,.06,.012,s*.349,.313,.504,true);
    side(amber,.424,.31,.504,.026,.064,.01);
    side(cream,.367,.18,.505,.091,.024,.009);
    // Faceted lips over the front tires and two anti-slip steps.
    const arch=[],faces=[];
    for(let i=0;i<=12;i++){
      const angle=i*Math.PI/12;
      const n=arch.length;
      for(const [x,r] of [[.3,.47],[.5,.47],[.5,.55],[.3,.55]]){
        arch.push([s*x,(.435+r*Math.sin(angle))/2.85,.322+r*Math.cos(angle)/5.4]);
      }
      if(i)for(let j=0;j<4;j++){
        const k=(j+1)%4;
        faces.push([n-4+j,n-4+k,n+k,n+j]);
      }
    }
    faces.push([0,1,2,3],[48,49,50,51]);
    surface(body,navy,arch,faces);
    for(const y of [.15,.222])side(steel,.39,y,.204,.172,.022,.044);
    side(navy,.377,.209,.067,.123,.168,.193);
    for(const y of [.176,.256])side(silver,.449,y,.067,.032,.031,.217);
    side(navy,.413,.181,-.435,.176,.223,.015);
    side(steel,.411,.305,-.244,.18,.016,.374);
    const decal=new T.Mesh(new T.PlaneGeometry(.613,.564),art);
    decal.rotation.y=s*Math.PI/2;decal.position.set(s*.471,.671,-.158);body.add(decal);
    for(const z of [-.476,.16])side(steel,.469,.667,z,.026,.595,.019);
    for(let i=0;i<8;i++)side(i%2?red:cream,.484,.368,-.437+i*.08,.008,.015,.059);
    for(const z of [-.448,-.14,.128])side(amber,.486,.335,z,.015,.023,.025);
    // Paired doors, locks, hinge leaves and reflective strips.
    side(cream,.23,.672,-.49,.447,.551,.01);
    side(paint,.23,.79,-.497,.445,.096,.006);
    side(navy,.23,.728,-.497,.445,.016,.006);
    side(steel,.114,.67,-.501,.018,.513,.012);
    for(const y of [.45,.665,.89]){
      side(silver,.401,y,-.499,.134,.033,.009);
      side(steel,.441,y,-.506,.029,.05,.009);
      side(navy,.114,y,-.509,.038,.023,.007);
    }
    side(navy,.174,.55,-.508,.147,.035,.01);
    side(silver,.174,.555,-.516,.117,.014,.008);
    side(red,.404,.974,-.492,.092,.021,.014);
    side(navy,.267,.202,-.456,.058,.122,.046);
    side(navy,.344,.263,-.479,.25,.087,.035);
    for(const [i,c] of [cream,red,amber].entries())side(c,.276+i*.07,.263,-.5,.059,.052,.011);
    for(let j=0;j<4;j++)side(j%2?cream:red,.124+j*.089,.15,-.496,.085,.027,.007);
  }
}
