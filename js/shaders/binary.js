// A hypothetical frost-desert moon of Kepler-16b, under a real binary: a K dwarf and a small red dwarf that orbit
// each other every 41 days (sped up here). The red dwarf crosses in front of the bigger star - the eclipses
// that let Kepler discover the system.
export default {
  terrain: true,
  rocks: .5,
  height: `
float Hb(vec2 p){
  float w = fbm2l(p * .05) * 6.;
  float dune = pow(1. - abs(sin(p.x * .20 + w + p.y * .05)), 2.) * (.5 + fbm2l(p * .03));
  float h = fbm2(p * .03) * 7. + dune * 1.2;
  // wind ripples on the sand, and ragged outcrops of bedrock breaking through
  h += sin(p.x * 3.1 + p.y * .9 + noise2(p * .4) * 4.) * .03 * smoothstep(30., 4., length(p));
  float crag = smoothstep(.62, .78, fbm2l(p * .07 + 9.));
  if(crag > 0.) h += crag * (1.8 + fbm2(p * .5) * 1.6);
  return mix(0., h, smoothstep(2., 16., length(p))) - 3.;
}
float Hbl(vec2 p){
  float w = fbm2l(p * .05) * 6.;
  float dune = pow(1. - abs(sin(p.x * .20 + w + p.y * .05)), 2.) * (.5 + fbm2l(p * .03));
  float h = fbm2l(p * .03) * 7. * 1.1 + dune * 1.2 + smoothstep(.62, .78, fbm2l(p * .07 + 9.)) * 2.4;
  return mix(0., h, smoothstep(2., 16., length(p))) - 3.;
}
`,
  code: `
const float RA = .013;     // angular radii (enlarged ~3x so the eclipse is easy to see)
const float RB = .0048;

void starSys(out vec3 dA, out vec3 dB, out float zB){
  float ph = uTime * TAU / 38.;
  vec3 bary = normalize(vec3(.22, .40, -.90));
  vec3 e1 = normalize(cross(bary, vec3(0., 1., 0.)));
  vec3 e2 = cross(e1, bary);
  float sep = .30, incl = .014, fA = .225, fB = .775;
  vec2 oA = vec2(-fA * sep * sin(ph), -fA * sep * cos(ph) * incl);
  vec2 oB = vec2( fB * sep * sin(ph),  fB * sep * cos(ph) * incl);
  dA = normalize(bary + e1 * oA.x + e2 * oA.y);
  dB = normalize(bary + e1 * oB.x + e2 * oB.y);
  zB = cos(ph);
}
float discAt(vec3 rd, vec3 d, float r){ return smoothstep(r, r * .8, acos(clamp(dot(rd, d), -1., 1.))); }

vec4 planetSky(vec3 rd, vec3 dA){
  vec3 dP = normalize(vec3(-.62, .34, -.70));
  float rP = .17;
  if(dot(rd, dP) < 0.) return vec4(0.);
  vec3 bx = normalize(cross(dP, vec3(0., 1., 0.)));
  vec3 by = cross(bx, dP);
  vec2 uv = vec2(dot(rd, bx), dot(rd, by));
  float r = length(uv) / rP;
  if(r > 1.) return vec4(0.);
  float z = sqrt(1. - r * r);
  vec3 n = bx * (uv.x / rP) + by * (uv.y / rP) - dP * z;
  float lit = max(dot(n, dA), 0.);
  float bands = .5 + .5 * sin(n.y * 15. + fbm2(vec2(n.x * 3., n.y * 9.)) * 3.);
  vec3 alb = mix(vec3(.50, .46, .38), vec3(.72, .66, .54), bands);
  return vec4(alb * (lit * 1.5 + .012), smoothstep(1., .97, r));
}

vec3 skyc(vec3 rd, vec3 dA, vec3 dB, vec3 sunA){
  float h = clamp(rd.y, 0., 1.);
  vec3 c = mix(vec3(.30, .30, .38), vec3(.012, .02, .07), pow(h, .45));
  float mu = max(dot(rd, dA), 0.);
  c += sunA * (pow(mu, 6.) * .12 + pow(mu, 120.) * .8);
  c += vec3(.8, .2, .1) * pow(max(dot(rd, dB), 0.), 400.) * .12;
  c += stars(rd, .30) * smoothstep(.1, .6, h) * .5;
  return c;
}

vec3 render(vec3 rd, vec2 fc){
  vec3 dA, dB; float zB;
  starSys(dA, dB, zB);
  float dAB = acos(clamp(dot(dA, dB), -1., 1.));
  float ov = zB > 0. ? smoothstep(RA + RB, RA - RB, dAB) : 0.;
  float dimA = 1. - .14 * ov;
  vec3 sunA = vec3(1., .70, .42) * dimA;
  vec3 ro = vec3(0., H(vec2(0.)) + 1.7, 0.);

  vec3 sky = skyc(rd, dA, dB, sunA);
  vec4 pl = planetSky(rd, dA);
  sky = mix(sky, pl.rgb, pl.a);
  float dA_ = discAt(rd, dA, RA), dB_ = discAt(rd, dB, RB);
  vec3 colA = vec3(1., .68, .36) * 4.2 * dimA, colB = vec3(.55, .09, .04) * 1.4;
  if(zB > 0.){ sky = mix(sky, colA, dA_); sky = mix(sky, colB, dB_); }
  else { sky = mix(sky, colB, dB_); sky = mix(sky, colA, dA_); }

  float tmax = 120.;
  float t = tmarch(ro, rd, tmax);
  vec3 col = sky;
  if(t < tmax){
    vec3 p = ro + rd * t;
    Ground g = groundDetail(p, t, .5, .7);
    vec3 n = g.n;
    float dif = max(dot(n, dA), 0.);
    float sh = tshadow(p + n * .03, dA);
    float difB = max(dot(n, dB), 0.);
    float f = fbm2(p.xz * .5);
    vec3 sand = mix(vec3(.50, .52, .56), vec3(.38, .36, .35), smoothstep(.45, .8, f));
    vec3 alb = groundAlbedo(g, p, t, sand, vec3(.17, .15, .15), vec3(.33, .29, .27));
    float frost = smoothstep(.62, .75, fbm2(p.xz * .18 + 3.)) * smoothstep(.6, .9, n.y) * (1. - g.rock);
    alb = mix(alb, vec3(.74, .80, .88), frost * .6);
    vec3 amb = vec3(.07, .09, .14) * (.5 + .5 * n.y);
    float glint = frost * step(.985, hash21(floor(p.xz * 40.))) * pow(max(dot(reflect(rd, n), dA), 0.), 8.) * 3.;
    vec3 lit = alb * (sunA * dif * sh * 2.8 * mix(.75, 1., g.ao) + vec3(.9, .12, .05) * difB * .12 + amb * g.ao) + sunA * glint * sh;
    col = mix(lit, skyc(normalize(vec3(rd.x, .02, rd.z)), dA, dB, sunA) * .85, 1. - exp(-t * .007));
  }
  return col * 1.1;
}
`
};
