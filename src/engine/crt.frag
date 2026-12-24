precision highp float;
uniform sampler2D t;
uniform vec2 res;
uniform float time, crt, pal, kick;
varying vec2 vUv;

float noise(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

float bayer2(vec2 p) {
  p = floor(mod(p, 2.));
  return mod(p.x * 2. + p.y * 3., 4.);
}

float bayer4(vec2 p) {
  return (4. * bayer2(p) + bayer2(floor(p / 2.))) / 16.;
}

vec3 sampleColor(vec2 uv) {
  vec3 linear = max(texture2D(t, uv).rgb, 0.);
  return mix(12.92 * linear, 1.055 * pow(linear, vec3(1. / 2.4)) - .055,
    step(vec3(.0031308), linear));
}

uniform sampler2D depthMap;
uniform mat4 projection;
uniform vec3 lightRay;
uniform float sunlight, wetness;
uniform bool traceEnabled;
uniform vec3 horizon;
uniform vec4 riverBounds;
uniform mat4 cameraWorld;
uniform bool fineTrace;
uniform vec3 cameraUp;
uniform bool nativeImage;

// Positive eye distance for Three's perspective projection.
float eyeDepth(vec2 uv) {
  return projection[3][2] / (texture2D(depthMap,uv).r*2.-1.+projection[2][2]);
}

float border(vec2 uv){
  vec2 margin=min(uv,1.-uv);
  return min(margin.x,margin.y);
}

// Trace in view space. The sky supplies a low-contrast fallback for
// off-screen rays. Only the river follows the animated surface normals.
vec3 reflection(vec3 color,vec3 origin,vec3 normal,vec2 focal,bool water){
  vec3 view=normalize(origin);
  vec3 up=water?normalize(mix(cameraUp,normal,.52)):cameraUp;
  vec3 ray=reflect(view,up);
  float elevation=dot(ray,cameraUp);
  if(elevation<=0.)return color;
  float grazing=pow(1.-clamp(-dot(view,up),0.,1.),3.);
  float gloss=water?.36+.27*grazing:wetness*(.31+.34*grazing);
  float strength=gloss*smoothstep(0.,.09,elevation)*(1.-smoothstep(22.,42.,-origin.z));
  vec3 sky=mix(color,horizon,water?.34:.25);
  vec3 reflected=sky;
  vec3 base=origin+cameraUp*(water?.075:.035);
  float previous=0.;
  bool inFront=false;
  int count=fineTrace?18:11;
  for(int i=1;i<=18;i++){
    if(i>count)break;
    float u=float(i)/float(count);
    float distanceAlong=.07+u*u*29.;
    vec3 p=base+ray*distanceAlong;
    if(p.z>-.1)break;
    vec2 q=.5-.5*focal*p.xy/p.z;
    if(border(q)<=0.)break;
    float gap=-p.z-eyeDepth(q);
    if(gap<0.){
      previous=distanceAlong;
      inFront=true;
      continue;
    }
    // A foreground silhouette is not a surface crossing at the ray origin.
    if(!inFront)continue;
    float lo=previous,hi=distanceAlong;
    for(int j=0;j<5;j++){
      float mid=(lo+hi)*.5;
      vec3 r=base+ray*mid;
      vec2 coord=.5-.5*focal*r.xy/r.z;
      float dz=-r.z-eyeDepth(coord);
      if(dz>=0.){hi=mid;q=coord;gap=dz;}
      else lo=mid;
    }
    float confidence=(1.-smoothstep(.08,.32+.015*hi,gap))*
      smoothstep(.0,.075,border(q))*(1.-smoothstep(12.,29.,hi));
    if(confidence>0.){
      // Broaden distant reflections in texels, preserving the pixel grid.
      vec2 blur=vec2(.55,1.15)*(1.+hi*.105)/res;
      vec3 hit=sampleColor(q)*.5+.25*(sampleColor(q+blur)+sampleColor(q-blur));
      reflected=mix(sky,hit,confidence);
    }
    break;
  }
  float glint=pow(max(0.,dot(ray,lightRay)),water?90.:58.)*sunlight;
  return mix(color,reflected,strength)+vec3(1.,.83,.54)*strength*glint*.52;
}

// Use the neighbour on the same surface at a silhouette.
vec3 slopeAt(vec2 uv, vec2 stepUV, vec2 focal, vec3 center) {
  float a=eyeDepth(uv+stepUV), b=eyeDepth(uv-stepUV);
  bool positive=abs(a+center.z)<=abs(b+center.z);
  float d=positive?a:b, side=positive?1.:-1.;
  return side*(vec3(((uv+stepUV*side)*2.-1.)*d/focal,-d)-center);
}

vec3 traceLight(vec2 uv,vec3 color) {
  float z=eyeDepth(uv);
  if(z>48.) return color;
  vec2 focal=vec2(projection[0][0],projection[1][1]);
  vec3 origin=vec3((uv*2.-1.)*z/focal,-z);
  vec3 n=normalize(cross(slopeAt(uv,vec2(1./res.x,0.),focal,origin),
                         slopeAt(uv,vec2(0.,1./res.y),focal,origin)));
  if(!(n.z>=0.)) return color;
  vec3 world=(cameraWorld*vec4(origin,1.)).xyz;
  float up=dot(n,cameraUp);
  bool water=world.y>.055&&world.y<.266&&up>.89&&
    all(lessThan(abs(world.xz-riverBounds.xy),riverBounds.zw));
  if(water||(wetness>.001&&abs(world.y-.065)<.09&&up>.94))
    color=reflection(color,origin,n,focal,water);

  float bias=max(.012,z*.0018);
  vec3 start=origin+n*bias;
  float contact=0.;
  float facing=dot(n,lightRay);
  if(facing>.04){
    int count=fineTrace?11:7;
    for(int i=1;i<=11;i++){
      if(i>count)break;
      float u=float(i)/float(count);
      vec3 p=start+lightRay*(.025+u*u*2.15);
      if(p.z>-.1)break;
      vec2 q=.5-.5*focal*p.xy/p.z;
      if(border(q)<=0.)break;
      float dz=-p.z-eyeDepth(q);
      float thickness=.085+.32*u;
      if(dz>bias&&dz<thickness){
        contact=max(contact,(1.-.72*u)*smoothstep(0.,.045,border(q))*
          smoothstep(bias,bias*2.4,dz)*(1.-smoothstep(.55,1.,dz/thickness)));
        if(contact>.3)break;
      }
    }
    contact*=smoothstep(.04,.29,facing)*(.55+.45*sunlight);
  }
  // A fixed spiral avoids temporal noise. Use the same visible neighbours
  // for cavity shading and a single, short-range diffuse colour bounce.
  float occlusion=0.;
  vec3 bounce=vec3(0.);
  vec2 axis=vec2(.93,.36);
  int taps=fineTrace?8:5;
  for(int i=0;i<8;i++){
    if(i>=taps)break;
    float scale=(float(i)+.5)/float(taps);
    vec2 q=(floor((uv+axis*focal*(.027+.255*scale*scale)/z)*res)+.5)/res;
    axis=mat2(-.737,.676,-.676,-.737)*axis;
    if(border(q)<=0.)continue;
    float dist=eyeDepth(q);
    vec3 delta=vec3((q*2.-1.)*dist/focal,-dist)-origin;
    float len=max(.001,length(delta));
    float weight=max(0.,dot(n,delta)/len-.105)*(1.-smoothstep(.11,.78,len));
    occlusion+=weight;
    if(weight>.03&&fineTrace)bounce+=texture2D(t,q).rgb*weight;
  }
  float nearFade=1.-smoothstep(22.,48.,z);
  float shade=min(.48,.31*contact+1.02*occlusion/float(taps));
  vec3 indirect=bounce/float(taps)*(.54+.34*(1.-sunlight));
  return color*(1.-nearFade*shade)+nearFade*indirect*(1.-color);
}

vec3 antialias(vec2 uv,vec3 center) {
  vec2 d=.58/res;
  vec3 a=sampleColor(uv+vec2(d.x,d.y)), b=sampleColor(uv+vec2(-d.x,d.y));
  vec3 c=sampleColor(uv+vec2(d.x,-d.y)), e=sampleColor(uv-d);
  vec3 lum=vec3(.299,.587,.114);
  vec2 edge=vec2(dot(a+c-b-e,lum),dot(a+b-c-e,lum));
  float contrast=length(edge);
  if(contrast<.10)return center;
  vec2 along=vec2(edge.y,-edge.x)/contrast/res;
  vec3 smoothColor=(sampleColor(uv+along*.52)+sampleColor(uv-along*.52))*.5;
  return mix(center,smoothColor,.62*smoothstep(.10,.44,contrast));
}

// Detect a silhouette on the background side only. A continuous slope has
// comparable opposite differences, even when the camera grazes the pavement.
float inkEdge(vec2 uv) {
  vec2 pixel=1./res;
  float z=eyeDepth(uv);
  vec2 l=vec2(eyeDepth(uv-vec2(pixel.x,0.)),eyeDepth(uv-vec2(0.,pixel.y)));
  vec2 r=vec2(eyeDepth(uv+vec2(pixel.x,0.)),eyeDepth(uv+vec2(0.,pixel.y)));
  vec2 discontinuity=z-min(l,r)-min(abs(z-l),abs(z-r))*.82;
  float nearest=min(min(l.x,r.x),min(l.y,r.y));
  float width=max(.025,nearest*.016);
  return smoothstep(width,3.*width,max(discontinuity.x,discontinuity.y))*
    (1.-smoothstep(15.,64.,nearest));
}

void main() {
  vec2 uv = vUv;
  bool tube = crt > .001;
  if (tube) {
    vec2 curve = uv * 2. - 1.;
    vec2 offset = abs(curve.yx) / vec2(12., 9.);
    curve += curve * offset * offset * crt;
    uv = curve * .5 + .5;
  }
  if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) {
    gl_FragColor = vec4(0., 0., 0., 1.);
    return;
  }

  if (tube) {
    float row = floor(uv.y * res.y);
    float band = smoothstep(.985, 1., sin(uv.y * 5. + time * .7));
    uv.x += sin(uv.y * res.y * .45 + time * 2.3) * .00015 * crt;
    uv.x += band * (noise(vec2(row, floor(time * 24.))) - .5) * .003 * crt;
    uv.x += (noise(vec2(row, floor(time * 40.))) - .5) * kick * .018;
    uv.y += kick * .002 * sin(time * 90.);
  }

  if(!nativeImage) uv=(floor(uv*res)+.5)/res;
  vec3 color = sampleColor(uv);
  if(nativeImage) color=antialias(uv,color);
  if(traceEnabled) color=traceLight(uv,color);
  if (tube) {
    float split = (.0004 + pow(length(uv - .5), 2.) * .003) * crt + kick * .006;
    color.r = sampleColor(uv + vec2(split, 0.)).r;
    color.b = sampleColor(uv - vec2(split, 0.)).b;
    vec2 texel = 1. / res;
    vec3 bleed = (sampleColor(uv + vec2(texel.x, 0.)) + sampleColor(uv - vec2(texel.x, 0.))) * .5;
    color = mix(color, bleed, .1 * crt);
    vec3 glow = (
      sampleColor(uv + vec2(2.5 * texel.x, 0.)) + sampleColor(uv - vec2(2.5 * texel.x, 0.)) +
      sampleColor(uv + vec2(0., 2.5 * texel.y)) + sampleColor(uv - vec2(0., 2.5 * texel.y))
    ) * .25;
    color += max(glow - .5, 0.) * .15 * crt;
  }

  color = pow(max(color, 0.), vec3(.99));
  float luminance = dot(color, vec3(.299, .587, .114));
  color = clamp(mix(vec3(luminance), color, 1.035), 0., 1.);
  if (pal > .5) {
    float dither=(bayer4(floor(uv*res))-.47)*.39;
    vec3 tint=mix(vec3(.036,-.014,.068),vec3(.035,.015,-.015),smoothstep(.1,.83,luminance));
    color=clamp(mix(vec3(luminance),color,1.12)+tint,0.,1.);
    color=floor(color*18.+.5+dither)/18.;
  }

  if(!nativeImage)color=mix(color,vec3(.105,.063,.196),inkEdge(uv)*.86);
  if (tube) {
    float scan = .88 + .12 * sin(uv.y * min(res.y, 360.) * 6.28318 - 1.5708);
    color *= mix(1., scan, .7 * crt);
    float phosphor = mod(gl_FragCoord.x, 3.);
    vec3 triad = vec3(.92) + vec3(
      phosphor < 1. ? .18 : 0.,
      phosphor >= 1. && phosphor < 2. ? .18 : 0.,
      phosphor >= 2. ? .18 : 0.
    );
    color *= mix(vec3(1.), triad * 1.03, crt);
    color *= mix(1., .99 + .01 * sin(time * 95.), crt);
    color *= 1. + .025 * crt * exp(-pow((fract(uv.y * .7 + time * .06) - .5) * 7., 2.));
    color += (noise(uv * res + fract(time)) - .5) * .012 * crt;
    vec2 edge = clamp(uv, 0., 1.);
    vec2 vignette = edge * (1. - edge);
    color *= mix(1., pow(vignette.x * vignette.y * 15., .2), .4 * crt);
    vec2 rounded = smoothstep(vec2(0.), vec2(.006, .008), edge) *
      (1. - smoothstep(vec2(.994, .992), vec2(1.), edge));
    color *= mix(1., rounded.x * rounded.y, crt);
  }

  gl_FragColor = vec4(color, 1.);
}
