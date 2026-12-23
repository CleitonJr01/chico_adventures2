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
uniform float rayPower, eyeHeight, wetness;
uniform vec3 cameraUp;
uniform bool nativeImage;

// Positive eye distance for Three's perspective projection.
float eyeDepth(vec2 uv) {
  return projection[3][2] / (texture2D(depthMap,uv).r*2.-1.+projection[2][2]);
}

// March only on low, horizontal surfaces after rain. Fade off-frame hits.
vec3 rainReflection(vec3 color, vec3 origin, vec2 focal) {
  vec3 ray=reflect(normalize(origin),cameraUp);
  if(dot(ray,cameraUp)<.02)return color;
  for(int i=1;i<=18;i++){
    float stepIndex=float(i);
    vec3 p=origin+cameraUp*.045+ray*(.047*stepIndex*stepIndex);
    if(p.z>-.1)break;
    vec2 uv=.5-.5*focal*p.xy/p.z;
    vec2 edge=min(uv,1.-uv);
    if(min(edge.x,edge.y)<0.)break;
    float gap=-p.z-eyeDepth(uv);
    if(gap>.018&&gap<.11*stepIndex){
      // Refine the first crossing so reflected silhouettes do not split into bands.
      float lo=.047*(stepIndex-1.)*(stepIndex-1.), hi=.047*stepIndex*stepIndex;
      for(int j=0;j<4;j++){
        float mid=(lo+hi)*.5;
        vec3 q=origin+cameraUp*.045+ray*mid;
        vec2 projected=.5-.5*focal*q.xy/q.z;
        if(-q.z>eyeDepth(projected)){ hi=mid; uv=projected; }
        else lo=mid;
      }
      float fade=smoothstep(0.,.09,min(edge.x,edge.y))*(1.-stepIndex/20.);
      vec3 reflected=(sampleColor(uv)+sampleColor(uv+vec2(.001,.003))+sampleColor(uv-vec2(.001,.003)))/3.;
      return mix(color,reflected,.43*wetness*fade);
    }
  }
  return color;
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

  vec2 focal=vec2(projection[0][0],projection[1][1]);
  vec3 origin=vec3((uv*2.-1.)*z/focal,-z);
  if(z>48.) return color;
  vec3 n=normalize(cross(slopeAt(uv,vec2(1./res.x,0.),focal,origin),
                         slopeAt(uv,vec2(0.,1./res.y),focal,origin)));
  if(!(n.z>=0.)) return color;
  float height=eyeHeight+dot(origin,cameraUp);
  if(wetness>0. && abs(height-.065)<.09 && dot(n,cameraUp)>.94)
    color=rainReflection(color,origin,focal);
  float bias=max(.012,z*.002);
  vec3 start=origin+n*bias;
  float contact=0.;
  if(dot(n,lightRay)>.045) {
    for(int i=1;i<=12;i++) {
      float t=float(i)/12.;
      vec3 p=start+lightRay*(.035+t*t*1.65);
      if(p.z>-.1)break;
      vec2 q=.5-.5*focal*p.xy/p.z;
      if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))break;
      float dz=-p.z-eyeDepth(q);
      if(dz>bias && dz<.09+.28*t){
        contact=(1.-.6*t)*smoothstep(0.,.045,min(min(q.x,q.y),min(1.-q.x,1.-q.y)));
        break;
      }
    }
  }
  // Short horizon samples keep feet and wall junctions grounded.
  float occlusion=0.;
  vec2 axis=vec2(.93,.36);
  for(int i=0;i<8;i++){
    vec2 q=(floor((uv+axis*focal*(.035+.019*float(i))/z)*res)+.5)/res;
    if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))) continue;
    float dist=eyeDepth(q);
    vec3 delta=vec3((q*2.-1.)*dist/focal,-dist)-origin;
    float len=max(.001,length(delta));
    occlusion+=max(0.,dot(n,delta)/len-.13)*(1.-smoothstep(.08,.58,len));
    axis=mat2(-.737,.676,-.676,-.737)*axis;
  }
  return color*(1.-(1.-smoothstep(22.,48.,z))*(.28*contact+.092*occlusion));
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
  if(rayPower>0.) color=mix(color,traceLight(uv,color),rayPower);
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
