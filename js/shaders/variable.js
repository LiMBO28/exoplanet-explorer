// A rocky world lit by a pulsating variable star (RR Lyrae type). The whole landscape breathes with the star.
export default {
  terrain: true,
  rocks: 1,
  height: `
float Hb(vec2 p){
  float m = smoothstep(3., 22., length(p));
  float h = fbm2(p * .06) * 11.;
  float r = 1. - abs(fbm2(p * .17 + 3.) * 2. - 1.);
  h += r * r * 3.4;
  h += (fbm2l(p * .8) - .5) * .5 * m;                 // weathered mid-scale lumps
  return mix(0., h, m) - 5.;
}
float Hbl(vec2 p){
  float m = smoothstep(3., 22., length(p));
  return mix(0., fbm2l(p * .06) * 11. * 1.1, m) - 5.;
}
`,
  code: `
const float PER = 3.4;
float lum(float t){
  float w = TAU / PER;
  float v = .69 + .22 * sin(w * t) + .08 * sin(2. * w * t + 1.2);
  return mix(.69, v, uFlash);
}
vec3 skyc(vec3 rd, vec3 sunDir, vec3 sunCol, float L){
  float mu = max(dot(rd, sunDir), 0.);
  float hor = pow(1. - max(rd.y, 0.), 4.);
  vec3 c = mix(vec3(.008, .014, .05), vec3(.22, .12, .18), hor);
  c *= .3 + 1.0 * L;
  c += sunCol * L * (pow(mu, 14.) * .22 + pow(mu, 140.) * 1.2);
  return c;
}
vec3 render(vec3 rd, vec2 fc){
  float L = lum(uTime);
  vec3 sunDir = normalize(vec3(.34, .42, -.9));
  vec3 sunCol = mix(vec3(1., .5, .24), vec3(.7, .86, 1.), smoothstep(.3, .95, L));
  float rad = .06 * (1. + .25 * (L - .62));
  vec3 ro = vec3(0., H(vec2(0.)) + 1.7, 0.);

  vec3 sky = skyc(rd, sunDir, sunCol, L);
  float ang = acos(clamp(dot(rd, sunDir), -1., 1.));
  sky += sunCol * (smoothstep(rad, rad * .93, ang) * 40. * L + exp(-ang * 9.) * .35 * L);
  sky += stars(rd, .35) * (.7 - .6 * L) * smoothstep(-.05, .4, rd.y);

  float tmax = 120.;
  float t = tmarch(ro, rd, tmax);
  vec3 col = sky;
  if(t < tmax){
    vec3 p = ro + rd * t;
    Ground g = groundDetail(p, t, 1., 1.);
    vec3 n = g.n;
    float dif = max(dot(n, sunDir), 0.);
    float sh = tshadow(p + n * .03, sunDir);
    float band = fbm2(p.xz * .45);
    vec3 soil = mix(vec3(.30, .17, .10), vec3(.55, .38, .24), band);
    soil = mix(soil, vec3(.12, .08, .07), smoothstep(.55, .85, fbm2(p.xz * .12 + 7.)));
    vec3 alb = groundAlbedo(g, p, t, soil, vec3(.26, .15, .10), vec3(.46, .36, .30));
    vec3 amb = (vec3(.07, .09, .20) * (.5 + .5 * n.y) + vec3(.16, .08, .05) * max(-n.y, 0.)) * (.25 + L);
    vec3 lit = alb * (sunCol * dif * sh * L * 3.1 * mix(.7, 1., g.ao) + amb * g.ao);
    float fog = 1. - exp(-t * .007);
    col = mix(lit, skyc(normalize(vec3(rd.x, .02, rd.z)), sunDir, sunCol, L) * .8, fog);
  }
  return col * 1.2;
}
`
};
