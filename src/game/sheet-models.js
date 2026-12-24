import {ShapeUtils,Vector2,BufferGeometry,Color,Float32BufferAttribute,Uint8BufferAttribute,MeshStandardMaterial,FrontSide} from 'three';

// Measurements in thousandths of the rig's rest height. Each section is
// [height, half width, half depth, centre X, centre Z]. Chamfer the corners
// but keep a flat face for the eyes, lapels and printed fabric.
const ink=0x100619,black=0x24182b,hair=0x302333,skin=0xb36b4c,red=0xa02838;
const gold=0xe5a339,white=0xeee1e2,slate=0x44364c;
const sides=[-1,1];
export const villains=['levi','besouro','guard','pursuer','gunner'];
export function sheetMaterial(){
  const mat=new MeshStandardMaterial({vertexColors:true,roughness:1,side:FrontSide});
  // Preserve the ink and local palette under both daylight and night lights.
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 luma=vec3(.299,.587,.114);
      float value=dot(diffuseColor.rgb,luma);
      float exposure=dot(outgoingLight,luma)/max(.005,value);
      float tone=.55+.22*smoothstep(.36,.48,exposure)+.22*smoothstep(.81,.96,exposure);
      vec3 printColor=diffuseColor.rgb*tone;
      outgoingLight=mix(printColor,min(outgoingLight,1.6*diffuseColor.rgb),.18)
                    +totalEmissiveRadiance;
      // Fine paper grain, fixed to the screen at a sub-pixel scale.
      float fleck=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      outgoingLight*=.93+.14*fleck;
      #include <opaque_fragment>`);
  };
  return mat;
}
function builder(){
  const points=[],colors=[],bones=[],weights=[],regions=[];
  const paint=new Color();
  function triangle(b,c,a,d,e,region){
    paint.setHex(c);
    for(const v of [a,d,e]){
      points.push(v[0]/1000,v[1]/1000,v[2]/1000);
      colors.push(paint.r,paint.g,paint.b);
      bones.push(b,0,0,0);
      weights.push(255,0,0,0);
      regions.push(region);
    }
  }
  // Reversed outer hull shares the skin and draw call with the fill.
  function loft(b,c,rows,line=6,region=0,cut=.24){
    function shell(rim){
      let prev;
      for(const [j,[y,w,d,x=0,z=0]] of rows.entries()){
        const h=y+(j===0?-rim:j===rows.length-1?rim:0),u=w+rim,v=d+rim,k=1-cut;
        const ring=[[-k,1],[k,1],[1,k],[1,-k],[k,-1],[-k,-1],[-1,-k],[-1,k]]
          .map(([sx,sz])=>[x+u*sx,h,z+v*sz]);
        const tri=(a,f,g)=>rim?triangle(b,ink,a,g,f,0):triangle(b,c,a,f,g,region);
        for(let i=0;i<8;i++){
          const n=(i+1)%8;
          if(prev){
            tri(prev[i],prev[n],ring[n]);
            tri(prev[i],ring[n],ring[i]);
          }
          if(!j)tri([x,h,z],ring[n],ring[i]);
          if(j===rows.length-1)tri([x,h,z],ring[i],ring[n]);
        }
        prev=ring;
      }
    }
    shell(0);
    if(line)shell(line);
  }
  function box(b,c,x,y,z,w,h,d,line=0,region=0){
    loft(b,c,[[y-h/2,w/2,d/2,x,z],[y+h/2,w/2,d/2,x,z]],line,region,.08);
  }
  function patch(b,c,z,xy,region=0){
    for(let i=1;i<xy.length-1;i++){
      const [a,d,e]=[xy[0],xy[i],xy[i+1]];
      const ccw=(d[0]-a[0])*(e[1]-a[1])>(d[1]-a[1])*(e[0]-a[0]);
      triangle(b,c,[...a,z],[...(ccw?d:e),z],[...(ccw?e:d),z],region);
    }
  }
  // Extrude a hand-drawn front contour. Each plane runs back to a bevel,
  // preserving the corners of the drawing in profile and in three-quarter view.
  function contour(b,c,xy,back,front,line=9,region=0,bevel=10){
    const path=xy.map(([x,y])=>new Vector2(x,y));
    if(ShapeUtils.isClockWise(path))path.reverse();
    const faces=ShapeUtils.triangulateShape(path,[]);
    const n=path.length;
    const offsets=path.map((p,i)=>{
      const a=p.clone().sub(path[(i+n-1)%n]).normalize();
      const d=path[(i+1)%n].clone().sub(p).normalize();
      return new Vector2(a.y+d.y,-a.x-d.x).multiplyScalar(1/Math.max(.65,1+a.dot(d)));
    });
    function hull(rim){
      const ring=(z,push)=>path.map(({x,y},i)=>[x+offsets[i].x*push,y+offsets[i].y*push,z]);
      const near=ring(front+rim,-bevel+rim),far=ring(back-rim,-bevel+rim);
      const tri=(a,d,e)=>rim?triangle(b,ink,e,d,a,0):triangle(b,c,a,d,e,region);
      for(const [a,d,e] of faces){
        tri(near[a],near[d],near[e]);
        tri(far[e],far[d],far[a]);
      }
      let prev=far;
      for(const next of [ring(back+bevel,rim),ring(front-bevel,rim),near]){
        for(let i=0;i<n;i++){
          const j=(i+1)%n;
          tri(prev[i],prev[j],next[j]);tri(prev[i],next[j],next[i]);
        }
        prev=next;
      }
    }
    hull(0);
    if(line)hull(line);
  }
  function finish(){
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(points,3));
    geo.setAttribute('color',new Float32BufferAttribute(colors,3));
    geo.setAttribute('skinIndex',new Uint8BufferAttribute(bones,4));
    geo.setAttribute('skinWeight',new Uint8BufferAttribute(weights,4,true));
    geo.setAttribute('_fabric',new Uint8BufferAttribute(regions,1));
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
  return {loft,box,patch,contour,finish,vertexCount:()=>regions.length};
}

function glasses({box,patch},lens,shine){
  box(2,ink,0,777,160,62,15,16);
  for(const s of sides){
    const x=74*s;
    box(2,ink,x,775,158,125,82,21,3);
    box(2,lens,x,775,170,95,53,6);
    box(2,ink,s*140,779,82,14,16,156);
    if(shine)for(const d of [-14,5])patch(2,0xe1d8ed,174,[[x+d-12,750],[x+d,750],[x+d+18,800],[x+d+6,800]]);
  }
}

// Matos and Besouro share the cast rig, with separate silhouettes and facial features.
const suit=0xeee4f5, piping=0x9d8eae, ruby=0xa7102e;
function duoHead(tools,matos){
  const {contour,loft,patch,box}=tools;
  const face=matos?0xcd8067:0xe8b49e,locks=matos?0x281931:0x1a1125;
  loft(1,face,[[595,54,54],[689,55,53]],4,3);
  contour(2,face,[[-136,849],[-88,873],[113,871],[143,846],[134,674],[69,641],[-96,658],[-139,702]],-99,141,9,3,13);
  for(const s of sides){
    contour(2,face,[[120,768],[172,766],[174,705],[125,696]].map(([x,y])=>[s*x,y]),-39,46,8,3,7);
    box(2,locks,s*65,809,147,71,28,10);
    if(!matos){
      box(2,0x510e26,s*67,761,145,81,57,10,2);
      box(2,0xb4091d,s*67,761,152,61,38,6);
      patch(2,0xe42c32,156,[[s*42,775],[s*88,775],[s*88,766],[s*42,770]]);
    }
  }
  patch(2,matos?0x83443f:0x9c605b,143,[[-30,690],[6,693],[31,688],[31,680],[-28,683]]);
  const curls=matos?
    [[-170,733],[-199,759],[-183,795],[-219,825],[-171,856],[-186,912],[-140,914],[-125,966],[-66,954],[-48,992],[23,976],[58,984],[105,976],[117,945],[159,936],[165,899],[197,876],[184,834],[201,810],[155,771],[146,721],[84,681],[-94,683]]:
    [[-174,730],[-197,777],[-166,803],[-204,842],[-171,860],[-152,923],[132,933],[161,889],[184,853],[159,817],[184,777],[148,732],[91,685],[-104,681]];
  contour(2,locks,curls,-170,45,10,4,13);
  contour(2,locks,matos?
    [[-155,741],[-169,812],[-200,844],[-156,871],[-166,915],[-122,923],[-110,958],[-60,948],[-42,980],[20,959],[72,969],[113,951],[118,924],[159,919],[150,881],[191,856],[166,817],[115,817],[109,847],[82,823],[27,827],[24,863],[-8,824],[-59,829],[-72,852],[-84,806],[-122,804],[-126,742]]:
    [[-155,744],[-166,800],[-193,826],[-151,866],[-155,903],[144,912],[173,839],[154,799],[112,800],[104,844],[82,815],[25,821],[21,876],[-16,839],[-42,845],[-65,804],[-106,799],[-116,743]],-70,158,7,4,6);
  if(matos){
    glasses(tools,0xb1a0bd,true);
    return;
  }
  // The brim extends beyond the curls on all sides.
  loft(2,suit,[[875,238,207],[887,249,219],[914,246,216],[921,229,206]],9,0,.38);
  loft(2,suit,[[908,165,147],[1035,125,111],[1046,109,99]],8,0,.31);
  loft(2,ruby,[[916,169,151],[953,157,140]],3,0,.31);
}

function schoolShirt({loft,contour,patch}){
  loft(1,ruby,[[604,76,79],[633,68,70],[640,61,62]],3);
  contour(1,ruby,[[-70,628],[0,601],[70,628],[59,602],[0,577],[-59,601]],61,101,1,0,3);
  for(const s of sides)patch(1,0xe05a6c,102,[[s*55,615],[0,594],[0,587],[s*55,608]]);
  contour(1,0x29203f,[[41,562],[94,568],[91,516],[69,500],[44,516]],84,106,2,0,3);
  patch(1,0x514879,107,[[50,554],[85,558],[82,521],[69,511],[52,522]]);
  patch(1,0x29203f,108,[[63,554],[72,554],[72,516],[63,516]]);
}

function whiteJacket({loft,box,contour}){
  loft(1,suit,[[324,136,103],[415,116,93],[562,134,97],[600,122,86],[634,65,62]],7,1);
  contour(1,0xd4c6e0,[[-55,606],[55,606],[43,347],[0,385],[-43,347]],88,109,3,0,4);
  for(const s of sides){
    const panel=xy=>xy.map(([x,y])=>[x*s,y]);
    contour(1,suit,panel([[37,320],[29,493],[63,615],[115,584],[104,460],[126,330]]),73,113,3,1,4);
    contour(1,piping,panel([[28,459],[102,564],[81,581],[107,595],[46,631]]),90,119,0,0,3);
    contour(1,suit,panel([[31,481],[90,561],[70,581],[96,595],[46,625]]),107,122,0,1,3);
    contour(1,0xfff8ff,panel([[0,603],[51,640],[57,603],[29,569]]),62,123,2,0,3);
  }
  for(const y of [417,463])box(1,piping,0,y,111,15,17,9,1);
  contour(1,ruby,[[-13,573],[11,573],[24,539],[0,498],[-24,539]],108,130,4,0,4);
  contour(1,0x900b2b,[[-23,588],[0,607],[23,588],[13,563],[-13,563]],111,135,3,0,4);
}

function head(tools,style){
  if(style==='matos'||style==='besouro')return duoHead(tools,style==='matos');
  const {loft,box,patch,contour}=tools;
  const mask=['guard','gunner','pursuer'].includes(style),levi=style==='levi';
  const old=style==='elder',cap=['worker','vendor','delivery'].includes(style);
  const locks=old?0xaaa0ad:hair,face=mask?black:skin;
  if(levi)loft(1,skin,[[601,71,65],[645,63,60,0,4],[691,59,55,0,10]],3,3);
  else loft(1,mask?ink:skin,[[578,53,50],[699,56,57]],5,mask?0:3);
  for(const s of sides){
    const ear=[[117,777],[175,769],[177,701],[124,690]].map(([x,y])=>[s*x,y]);
    contour(2,face,ear,-44,41,10,mask?0:3,6);
  }
  if(mask){
    const wide=style==='guard';
    contour(2,0x24192b,wide?
      [[-137,900],[-39,965],[110,951],[141,875],[134,704],[81,639],[-56,637],[-136,698]]:
      [[-139,888],[-47,954],[22,966],[112,924],[144,878],[132,695],[58,632],[-37,640],[-131,698]],
      -126,136,12,0,24);
    for(const s of sides){
      const eye=(c,z,m)=>patch(2,c,z,[[s*(12-m),750-m],[s*(99+m),748-m],[s*(100+m),814+m],[s*(15-m),779+m]]);
      eye(ink,138,12);
      eye(0xffdfcf,140,0);
      patch(2,0xc89f9e,141,[[s*15,779],[s*100,814],[s*100,801],[s*15,769]]);
    }
    contour(2,0x2c1e31,[[-130,734],[0,722],[130,734],[123,687],[60,634],[-33,639],[-125,696]],-60,144,4,0,9);
    return;
  }
  contour(2,skin,[[-139,864],[-95,918],[84,918],[142,876],[133,662],[65,641],[-89,656],[-133,696]],-100,141,10,3,14);
  if(style==='boy'){
    for(const s of sides)box(2,ink,s*55,757,144,31,42,9);
    patch(2,0x703633,143,[[-23,698],[0,692],[23,698],[0,682]]);
  }else{
    for(const s of sides){
      box(2,ink,s*58,765,143,36,45,8);
      patch(2,ink,151,[[s*18,784],[s*101,784+(levi?32:0)],[s*99,818+(levi?32:0)],[s*19,813]]);
    }
    patch(2,0x703633,143,[[-29,691],[23,692],[31,684],[-28,685]]);
  }
  contour(2,locks,[[-151,757],[-163,882],[-105,932],[90,935],[155,878],[146,706],[83,674],[-108,680]],-145,-14,9,4,14);
  if(old){
    for(const s of sides)box(2,locks,s*135,809,20,52,81,159,6,4);
  }else{
    const fringe=levi?
      [[-156,771],[-165,865],[-151,874],[-155,927],[-46,971],[131,944],[162,901],[144,858],[-88,880],[-96,832],[-121,830],[-121,767]]:
      [[-149,755],[-174,872],[-143,895],[-120,943],[-52,962],[60,957],[157,903],[152,853],[-70,870],[-83,816],[-119,813],[-113,760]];
    contour(2,hair,fringe,-111,154,9,4,9);
    box(2,hair,131,823,54,29,89,115,4,4);
  }
  if(levi)glasses(tools,0x796b86,true);
  if(cap){
    contour(2,red,[[-172,862],[-167,935],[-76,999],[78,999],[143,961],[161,880]],-154,163,10,0,14);
    contour(2,red,[[-152,858],[41,887],[167,881],[183,856],[51,862]],107,234,8,0,4);
    if(style==='vendor')patch(2,white,164,[[-138,893],[-126,941],[-65,983],[33,982],[36,906]]);
  }
  if(style==='tourist'){
    loft(2,0xc69255,[[858,235,208],[891,227,207]],10);
    loft(2,0xd8a35f,[[895,174,162],[972,146,137],[1000,115,97]],8);
    loft(2,black,[[899,175,165],[924,171,160]],2);
    glasses(tools,0x47384d,false);
  }
  if(old)glasses(tools,0x998390,false);
  if(old||style==='vendor'||style==='ragged'){
    contour(2,locks,[[-77,681],[-46,725],[44,724],[75,686],[0,700]],136,162,3,4,3);
    if(style==='ragged')contour(2,hair,[[-144,748],[-101,732],[-100,698],[99,693],[136,719],[124,640],[44,602],[-106,623]],-40,152,8,4);
  }
  if(['student','ragged','curly','resident','band'].includes(style)){
    const bob=style==='resident',long=style==='band',wild=style==='ragged'||style==='curly';
    const locks=bob?[[-162,741],[-174,874],[-123,943],[-11,973],[122,939],[160,892],[157,837],[57,866],[4,885],[-50,825],[-108,809],[-117,743]]:
      wild?[[-164,743],[-188,808],[-169,853],[-198,884],[-146,919],[-163,942],[-69,980],[53,968],[126,943],[172,903],[156,885],[191,841],[126,845],[110,804],[71,847],[28,839],[-12,865],[-43,824],[-115,831],[-118,749]]:
      [[-161,734],[-177,847],[-139,938],[-43,980],[85,958],[155,894],[169,847],[123,818],[78,851],[38,822],[-40,860],[-53,813],[-121,833],[-112,743]];
    contour(2,hair,locks,96,169,8,4,5);
    if(bob){
      contour(2,hair,[[-145,774],[-257,808],[-279,905],[-232,985],[-165,1013],[-80,983],[-49,883]],-171,-26,10,4,24);
      for(const s of sides)for(let i=0;i<14;i++){
        const a=i*Math.PI/7;
        box(2,gold,169*s+25*Math.cos(a),685+36*Math.sin(a),58,14,18,14);
      }
    }else{
      const y=long?510:wild?690:613;
      contour(2,hair,[[-142,897],[-202,814],[-189,768],[-212,713],[-189,y+39],[-129,y],[117,y],[184,y+41],[192,764],[159,908],[86,952],[-48,975]],-176,4,10,4,18);
      if(long)contour(2,0xe29baa,[[-159,836],[-110,923],[-36,957],[94,940],[135,899],[70,919],[-36,931],[-101,894]],136,176,2,0,3);
    }
  }
}
export const defaults={matos:'matos',adulto:'citizen',adulta:'resident',idoso:'elder',idosa:'band',menino:'citizen',menina:'student'};
export const outfits={
  citizen:[0xddd0df,0x373357],resident:[0xba416c,0x393159],worker:[0xb34834,0x332c4b],
  student:[0xf1e2ee,0x372941],elder:[0xe3ced5,0x553237],vendor:[0xe1a251,0x332942],
  delivery:[0xaf263b,0x32273d],ragged:[0x695257,0x413240],tourist:[0x5976a3,0x392939],
  curly:[0x833b79,0xc0a4b5],band:[0xe3d2d9,0x93293d],boy:[0xb84c39,0x393557],
};

export function sheetGeometry(style){
  const tools=builder(),{loft,box,patch,contour}=tools;
  const guard=style==='guard',runner=style==='pursuer',gun=style==='gunner',boss=style==='levi';
  const matos=style==='matos',besouro=style==='besouro';
  const complexion=besouro?0xe8b49e:matos?0xcd8067:skin;
  const civil=!!outfits[style],vest=gun||style==='delivery'||style==='student';
  const [top,bottom]=besouro?[suit,suit]:matos?[0xe1cde2,0x292035]:outfits[style]??[boss?0x281f30:0x2e2034,black];
  const shorts=['resident','tourist','boy'].includes(style),skirt=style==='student';
  const bare=shorts||skirt||style==='ragged';
  const waist=besouro?110:matos?116:guard?144:runner?111:125;
  const coat=style==='ragged',slim=style==='resident';
  head(tools,style);
  // Nest the waistband inside the shirt. Leave room for the hip to rotate
  // without the top corners of the trousers showing through the fabric.
  const hip=slim?110:waist;
  loft(0,bottom,[[301,hip-18,75],[334,hip,84],[365,hip-3,85],[slim?417:393,hip-10,77]],5,2);
  const shirtStart=tools.vertexCount();
  if(besouro)whiteJacket(tools);
  else if(slim){
    loft(1,skin,[[398,91,69],[441,90,69],[479,96,77]],4,3);
    loft(0,bottom,[[391,109,85],[419,106,82]],4,2);
    loft(1,top,[[452,104,89],[467,106,90],[529,120,97],[584,100,88],[624,81,71]],7,1);
  }else if(coat){
    contour(1,top,[[-141,366],[-115,563],[-46,624],[82,616],[123,548],[143,348],[78,372],[54,352],[16,397],[-5,361],[-70,357]],-94,99,7,1,12);
  }else{
    const tailored=guard||boss||gun;
    const profile=guard?[[393,135,90],[438,146,94],[528,203,111],[595,208,104],[625,155,90],[644,83,71]]:
      boss?[[321,161,107],[365,152,100],[417,134,92],[523,157,99],[601,171,97],[643,77,70]]:
      [[tailored?392:363,hip+13,105],[418,hip+4,96],[492,hip+1,98],[564,hip+6,99],[600,hip-9,90],[629,69,68]];
    loft(1,top,profile,7,1,.19);
    if(!tailored)loft(1,top,[[359,hip+15,107],[374,hip+14,107]],4,1,.19);
  }
  if(civil){
    // A continuous neckline follows the slope of the shoulders on both sides.
    loft(1,top,[[610,73,73],[629,68,68],[635,62,63]],3,1);
    loft(1,skin,[[630,55,55],[638,55,56]],1,3);
  }
  if(matos)schoolShirt(tools);
  const shirtEnd=tools.vertexCount();
  if(guard||gun||boss){
    box(0,ink,0,405,0,waist*2+16,49,213,4);
    box(0,boss?gold:slate,0,405,116,74,44,17,4);
  }
  for(const s of sides){
    const arm=s>0?3:5,fore=arm+1,hand=s>0?11:12,thigh=s>0?7:9,knee=thigh+1;
    const mirror=xy=>xy.map(([x,y])=>[s*x,y]);
    const sleeve=besouro?[[89,484],[94,590],[126,599],[168,568],[206,448],[110,435]]:guard?[[135,507],[154,616],[244,590],[246,546],[276,486],[263,471],[166,457]]:
      boss?[[124,496],[143,613],[208,597],[209,549],[225,531],[219,480],[229,451],[142,446]]:
      [[85,504],[95,586],[125,595],[166,566],[210,482],[129,453]];
    if(!slim)contour(arm,top,mirror(sleeve),guard?-94:-74,guard?96:76,6,1,10);
    else contour(arm,skin,mirror([[86,488],[100,601],[125,576],[183,470],[163,407]]),-46,51,7,3);
    const x=guard?272:runner?184:boss?214:186;
    const w=guard?86:runner?43:boss?60:gun?38:46;
    const e=guard?232:runner?154:boss?185:156;
    if(matos){
      for(const dy of [0,22])contour(arm,ruby,mirror([[128,451+dy],[211-dy*.52,481+dy],[205-dy*.52,494+dy],[124,464+dy]]),-76,78,0,0,2);
    }else if(!slim && !boss && !besouro){
      const seam=guard?[[165,472],[273,502],[273,482],[163,453]]:[[126,465],[207,494],[213,480],[131,451]];
      contour(arm,top,mirror(seam),guard?-96:-76,guard?98:78,4,1,3);
    }
    const armShape=besouro?[[116,491],[198,483],[217,414],[238,360],[142,343],[132,398]]:guard?[[174,492],[253,500],[302,454],[327,412],[309,349],[185,349],[164,420]]:
      boss?[[133,500],[224,510],[243,446],[238,424],[266,364],[143,351],[150,404],[140,426]]:
      [[e-w+19,499],[e+w-17,504],[x+w,367],[x+w-5,329],[x-w,331],[e-w+4,439]];
    if(besouro){
      contour(fore,suit,mirror(armShape),-61,65,6,1,9);
      contour(fore,piping,mirror([[138,358],[233,375],[240,356],[143,340]]),-63,67,2,0,3);
    }else contour(fore,boss?top:complexion,mirror(armShape),-w+2,w+6,8,boss?1:3,10);
    if(gun)contour(fore,black,mirror([[133,378],[145,411],[226,403],[234,360]]),-41,51,6,0,5);
    if(boss && s<0)box(fore,gold,-x,354,11,133,27,138,3);
    const glove=guard||gun;
    const fist=guard?[[182,355],[315,376],[342,350],[331,295],[274,264],[200,274],[171,309]]:
      [[x-w,357],[x+w-4,361],[x+w+8,313],[x+4,269],[x-w+6,285],[x-w-8,320]];
    contour(hand,glove?black:complexion,mirror(fist),-w+11,w+22,9,glove?0:3,8);
    contour(hand,glove?black:complexion,mirror([[x-w-7,309],[x-w+7,340],[x-w+34,309],[x-w+28,286]]),26,w+26,3,glove?0:3,4);
    const leg=besouro?48:guard?69:runner?56:slim?49:60;
    const a=besouro?59:guard?94:runner?67:slim?62:73,b=besouro?79:guard?126:runner?94:slim?79:103;
    const end=shorts?238:162;
    contour(thigh,skirt?skin:bottom,mirror([[a-leg,334],[a+leg-6,334],[a+leg,294],[b+leg,end+21],[b+leg-6,end],[b-leg,end],[a-leg,304]]),-64,68,7,skirt?3:2,10);
    if(shorts)contour(thigh,slate,mirror([[b-leg-7,264],[b+leg+4,268],[b+leg+9,229],[b-leg-4,226]]),-71,77,4,2,5);
    const shin=bare?[[b-leg+6,shorts?255:202],[b+leg-12,shorts?255:203],[b+leg+7,46],[b-leg+10,44]]:
      [[b-leg,210],[b+leg-5,209],[b+leg+2,167],[b+leg+22,135],[b+leg+12,107],[b+leg+20,78],[b-leg+6,69],[b-leg-5,118],[b-leg+5,131]];
    contour(knee,bare?skin:bottom,mirror(shin),-67,66,8,bare?3:2);
    if(skirt)box(knee,white,s*b,106,0,111,82,141,5);
    const shoe=s*(b+13),sandal=['tourist','resident','ragged'].includes(style);
    const light=matos||['citizen','resident','curly','band','boy'].includes(style);
    const radius=leg+(bare?25:runner?34:41);
    loft(knee,light?white:ink,[[10,radius,108,shoe,35],[32,radius-1,109,shoe,35]],9);
    loft(knee,besouro?suit:sandal?skin:black,[[29,radius-1,109,shoe,36],[57,radius-6,101,shoe,29],[sandal?71:105,leg+7,66,shoe,5]],7,sandal?3:0);
    if(!bare){
      const edge=mirror([[b-leg-2,113],[b-16,133],[b+leg+13,107],[b+leg+14,90],[b-16,116],[b-leg,95]]);
      contour(knee,besouro?piping:ink,edge,58,75,0,0,1);
    }
    if(besouro){
      loft(knee,piping,[[94,leg+12,72,s*(b+10)],[109,leg+11,71,s*(b+10)]],0);
      loft(knee,suit,[[75,leg+9,71,s*(b+10)],[101,leg+10,72,s*(b+10)]],3);
    }else if(sandal)box(knee,light?white:ink,shoe,57,88,leg*2+43,31,35,4);
    else if(light||skirt)contour(knee,white,mirror([[b-51,30],[b-27,69],[b+45,70],[b+79,30]]),92,144,4,0,4);
    if(matos)box(knee,0x534662,shoe,52,146,97,9,6);
    if((vest&&!gun)||style==='tourist'||style==='vendor'){
      const apron=style==='vendor',strap=apron?white:ink;
      const width=apron?16:15;
      loft(1,strap,[[apron?492:402,width,10,s*72,105],[535,width,11,s*89,99],
        [584,width,12,s*94,90],[608,width,28,s*90,63],[624,width,57,s*78,15]],0);
      if(vest)loft(1,strap,[[549,width,17,s*95,-94],[604,width,24,s*90,-67],
        [624,width,37,s*78,-18]],0);
    }
  }
  const drapeStart=tools.vertexCount();
  if(skirt)loft(0,bottom,[[239,181,163],[256,179,155],[299,164,134],[352,148,114],[391,144,110]],7,2);
  if(style==='vendor'){
    loft(0,white,[[224,187,175],[243,184,165],[291,169,140],[341,154,119],[401,144,111]],5);
    loft(1,white,[[376,115,15,0,106],[421,105,13,0,101],[516,94,10,0,102]],0);
  }
  const drapeEnd=tools.vertexCount();
  const jacketStart=tools.vertexCount();
  if(boss){
    contour(1,0x641628,[[-49,428],[49,428],[85,609],[-84,609]],91,111,3,0,4);
    for(const s of sides){
      contour(1,0x3b2c40,[[s*57,405],[s*122,538],[s*96,565],[s*139,595],[s*61,633]],96,121,5,0,4);
      patch(1,0x49374a,123,[[s*63,622],[s*128,600],[s*80,561]]);
    }
    // Taper the collar into the lapels and leave room for the jaw to turn.
    loft(1,0x631a29,[[594,79,93],[619,91,87],[645,75,70]],3,0,.38);
    for(const s of sides)contour(1,ink,[[s*60,323],[s*81,446],[s*76,482],[s*47,318]],94,114,0,0,2);
    for(let i=-3;i<=3;i++)box(1,gold,i*21,548+i*i*5,128,i?22:41,i?22:28,17,2);
  }
  const jacketEnd=tools.vertexCount();
  if(gun){
    box(1,slate,0,533,106,234,102,31,5);
    for(const s of sides)contour(1,ink,[[s*64,603],[s*99,610],[s*128,499],[s*104,469]],72,123,4,0,5);
    box(1,0x58455f,0,550,123,211,42,10,3);
    for(const i of [-1,0,1])box(1,black,i*73,471,120,65,81,43,4);
    box(9,black,-166,282,9,66,145,119,6);
    box(9,slate,-172,282,68,44,97,15,3);
  }
  if(style==='worker'||style==='student'||style==='delivery'){
    box(1,style==='student'?0x403660:style==='delivery'?white:gold,57,519,110,52,56,26,1);
    if(style!=='worker')box(1,style==='student'?gold:red,61,520,126,20,21,5);
  }
  if(style==='student'||style==='delivery'){
    const c=style==='delivery'?red:ink;
    box(1,c,0,470,-155,282,284,151,8);
    box(1,c,0,535,-224,288,73,35,5);
  }
  if(style==='tourist'){
    box(1,black,0,447,137,185,106,63,6);
    box(1,slate,0,447,177,76,73,33,5);
    box(1,ink,0,447,198,45,44,12);
    for(const s of sides)for(const y of [401,539]){
      box(1,white,s*53,y,106,42,15,6);
      box(1,white,s*53,y,106,15,42,6);
    }
  }
  if(style==='ragged')for(const s of sides){
    patch(1,0x4e3c40,108,[[s*94,381],[s*63,389],[s*77,430]]);
    box(s>0?8:10,bottom,s*103,177,0,111,80,122,4,2);
  }

  const geo=tools.finish();
  // Blend both faces and their ink hulls in rest space. Rigid accessories
  // (camera, backpack, belt and pouches) stay on their attachment bone.
  const {position,skinIndex,skinWeight}=geo.attributes;
  function attach(i,parent,t){
    const weight=Math.round(255*Math.min(1,Math.max(0,t)));
    skinIndex.setY(i,parent);
    skinWeight.setXY(i,(255-weight)/255,weight/255);
  }
  for(let i=0;i<position.count;i++){
    const bone=skinIndex.getX(i),y=position.getY(i);
    const fabric=(i>=shirtStart && i<shirtEnd)||(i>=drapeStart && i<drapeEnd)
      ||(i>=jacketStart && i<jacketEnd);
    if(bone===1 && fabric)attach(i,0,(.50-y)/.126);
    if(bone===3 || bone===5)attach(i,1,(y-.507)/.112);
    if(bone===4 || bone===6)attach(i,bone-1,(y-.418)/.057);
    if(bone===7 || bone===9)attach(i,0,(y-.273)/.07);
    if(bone===8 || bone===10)attach(i,bone-1,(y-.155)/.073);
  }
  if(skirt || style==='vendor'){
    // Pull each half of the hem with its thigh. Keep the waist anchored.
    for(let i=drapeStart;i<drapeEnd;i++){
      if(skinIndex.getX(i)!==0 || position.getY(i)>.35)continue;
      const amount=Math.min(.54,(.35-position.getY(i))*5);
      const side=Math.max(0,Math.min(1,.5+position.getX(i)*12));
      const total=Math.round(amount*255),left=Math.round(total*side);
      skinIndex.setXYZ(i,0,7,9);
      skinWeight.setXYZ(i,(255-total)/255,left/255,(total-left)/255);
    }
  }
  // The illustrated figures have longer shins and a higher shoulder line.
  // Use the same rest-space landmarks for the mesh and skeleton.
  for(let i=0;i<position.count;i++){
    const joint=skinIndex.getX(i),y=position.getY(i);
    const skull=joint===2;
    const arm=(joint>=3 && joint<=6)||joint>=11;
    const scale=skull?(besouro?.815:matos?.935:boss?.96:guard?.86:.91):arm&&runner?.89:1;
    const height=skull?(boss?.708:.697)+(y-.64)*scale:
      arm?y+(y-.19)*.15:Math.min(y,.36)*1.15+Math.max(0,y-.36);
    let x=position.getX(i)*scale;
    if(joint>=7 && joint<=10){
      const spread=besouro?.02:guard?.045:boss?.052:runner?.031:slim?.009:.036;
      x+= (joint<9?1:-1)*spread*Math.min(1,Math.max(0,(.355-y)/.28));
    }
    let z=position.getZ(i)*scale+(skull&&boss?.018:0);
    if(skull && (matos||besouro)){
      // Recess the rear curls at the nape, keep the ears and glasses clear.
      if(z<-.09 && y<.87)z+=Math.max(0,.802-y)*.42;
      if(matos && y>.884)z*=1-(y-.884)*3.6;
      if(Math.abs(x)>.14 && y>.73 && (matos || y<.86))z*=1-(Math.abs(x)-.14)*5;
    }
    position.setXYZ(i,x,height,z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Rigid prop, local +Z is the barrel and the origin is the rear grip.
export function rifleGeometry(){
  const {box,finish}=builder();
  box(0,black,0,37,48,54,61,220,6);
  box(0,slate,0,45,67,58,25,174);
  box(0,black,0,24,-137,52,63,165,8);
  box(0,ink,0,36,243,38,39,188,6);
  box(0,slate,0,36,340,50,50,49,6);
  box(0,black,0,-8,0,37,71,40,4);
  box(0,slate,0,-24,79,42,88,41,5);
  box(0,ink,0,84,20,37,28,98,4);
  box(0,0x846d8b,0,85,67,29,19,11);
  return finish();
}

// Pivot at the palm so the cane can plant on the pavement or swing freely.
export function caneGeometry(){
  const {loft,finish}=builder();
  loft(0,0x20152b,[[-365,12,12],[-348,15,15],[-38,17,17],[8,18,18]],4);
  loft(0,0x60112c,[[-66,18,18],[-51,18,18]],2);
  loft(0,black,[[-10,23,23],[17,23,23],[25,16,16]],3);
  return finish();
}
