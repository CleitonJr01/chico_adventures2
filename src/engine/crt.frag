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

  vec3 color = sampleColor(uv);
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

  color = pow(max(color, 0.), vec3(.96));
  float luminance = dot(color, vec3(.299, .587, .114));
  color = clamp(mix(vec3(luminance), color, 1.1), 0., 1.);
  if (pal > .5) {
    color = floor(color * 14. + bayer4(floor(uv * res))) / 14.;
  }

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
