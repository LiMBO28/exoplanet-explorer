// HD 189733 b: a deep-blue hot Jupiter. Silicate clouds, supersonic sideways winds, and (by inference) glass rain.
export default {
  terrain: false,
  code: `
vec3 starDir(){ return normalize(vec3(.30, .36, -.88)); }

vec3 skyc(vec3 rd){
  vec3 sd = starDir();
  float mu = max(dot(rd, sd), 0.);
  float h = clamp(rd.y, 0., 1.);
  vec3 c = mix(vec3(.24, .08, .05), vec3(.004, .006, .04), pow(h, .30));
  c += vec3(1., .5, .2) * (pow(mu, 5.) * .12 + pow(mu, 90.) * 1.1);
  float ang = acos(clamp(dot(rd, sd), -1., 1.));
  float rad = .11;
  vec3 limb = mix(vec3(1., .52, .22), vec3(1., .86, .6), smoothstep(rad, 0., ang));
  c += limb * smoothstep(rad, rad * .97, ang) * 2.6;
  c += stars(rd, .25) * smoothstep(.25, .8, h) * .5;
  return c;
}

float deckH(vec2 xz, float seed){
  vec2 q = vec2(xz.x * .014 - uTime * (.12 + seed * .02), xz.y * .10);
  float w = fbm2(q * .7 + seed);
  float a = fbm2(vec2(q.x + w * .6, q.y * 1.1 + seed * 3.));
  float b = fbm2(vec2(xz.x * .004 - uTime * .08, xz.y * .30 + seed));
  return a * .7 + b * .5;
}
vec4 deck(vec3 ro, vec3 rd, float y, float seed){
  if(rd.y > -.002) return vec4(0.);
  float t = (y - ro.y) / rd.y;
  vec3 p = ro + rd * t;
  float v = deckH(p.xz, seed);
  float e = .8 + t * .01;
  float dx = (deckH(p.xz + vec2(e, 0.), seed) - v) / e;
  float dz = (deckH(p.xz + vec2(0., e), seed) - v) / e;
  vec3 nrm = normalize(vec3(-dx * 7., 1., -dz * 7.));
  vec3 sd = starDir();
  float diff = max(dot(nrm, sd), 0.);
  vec3 deep = vec3(.006, .018, .12), light = vec3(.10, .24, .85);
  vec3 col = deep + light * (.06 + 1.5 * diff) * smoothstep(.2, .9, v + .15);
  float glint = pow(max(dot(reflect(rd, nrm), sd), 0.), 40.);
  col += vec3(1., .72, .45) * glint * 1.6;
  float fog = exp(-t * .0070);
  return vec4(col, mix(.55, 1., smoothstep(.35, .8, v)) * fog);
}

// thin streaks of glass blown sideways along +x
vec3 glassRain(vec3 rd){
  vec3 sd = starDir();
  float facing = max(dot(rd, sd), 0.);
  vec3 col = vec3(0.);
  for(int i = 0; i < 8; i++){
    float fi = float(i);
    float dist = 2.5 + fi * fi * 1.5;
    vec3 p = rd * dist;
    p.x += uTime * (36. + fi * 4.);
    float c = .45 + fi * .32;
    float cx = 3.5;
    vec3 q = vec3(p.x / (c * cx), p.y / c, p.z / c);
    vec3 id = floor(q), f = fract(q) - .5;
    float h = hash31(id + fi * 7.7);
    if(h < .2){
      vec3 o = (hash33(id + 2.) - .5) * .6;
      float dx = (f.x - o.x) * c * cx;
      float dy = (f.y - o.y) * c, dz = (f.z - o.z) * c;
      float len = .9 + dist * .10;
      float w = .0016 * dist + .005;
      float streak = exp(-(dy * dy + dz * dz) / (w * w)) * smoothstep(len, len * .2, abs(dx));
      float glint = .3 + .7 * pow(.5 + .5 * sin(h * 80. + fi), 2.);
      col += mix(vec3(.6, .78, 1.), vec3(1., .82, .55), facing * facing) * streak * glint * (.7 + 2.2 * facing) * (1.6 - .13 * fi) * exp(-dist * .006);
    }
  }
  return col;
}

vec3 render(vec3 rd, vec2 fc){
  vec3 ro = vec3(0.);
  vec3 col = skyc(rd);
  vec4 d1 = deck(ro, rd, -10., 1.);
  vec4 d2 = deck(ro, rd, -24., 4.);
  vec3 below = mix(vec3(.004, .01, .06), d2.rgb, d2.a);
  below = mix(below, d1.rgb, d1.a);
  float isBelow = step(rd.y, -.002);
  vec3 hz = vec3(.55, .2, .1);
  col = mix(col, mix(below, hz * .6, exp(rd.y * 30.) * .65), isBelow);
  col += glassRain(rd);
  return col * 1.1;
}
`
};
