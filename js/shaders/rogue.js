// A hypothetical rocky rogue planet drifting between stars: no sun, only starlight, a mirror-still frozen lake,
// and a few geothermal fissures glowing in the dark.
export default {
  terrain: true,
  rocks: 1.1,
  height: `
float Hb(vec2 p){
  float m = smoothstep(3., 20., length(p));
  float h = fbm2(p * .04) * 9.;
  float r = 1. - abs(fbm2(p * .12 + 5.) * 2. - 1.);
  h += r * r * 2.6;
  h += (fbm2l(p * .9) - .5) * .4 * m;
  return mix(.4, h, m) - 3.6;
}
float Hbl(vec2 p){
  float m = smoothstep(3., 20., length(p));
  return mix(.4, fbm2l(p * .04) * 9. * 1.1, m) - 3.6;
}
`,
  code: `
const float WATER = -1.1;

vec3 skyc(vec3 rd){
  float h = max(rd.y, 0.);
  vec3 c = stars(rd, .55) * 1.5 + milkyway(rd) * .6;
  c += vec3(.012, .016, .022) * pow(1. - h, 4.);
  return c;
}
vec3 ventPos(int i){
  if(i == 0) return vec3(14., 0., -30.);
  if(i == 1) return vec3(-22., 0., -48.);
  return vec3(6., 0., -72.);
}

vec3 render(vec3 rd, vec2 fc){
  vec3 ro = vec3(0., H(vec2(0.)) + 1.7, 0.);
  float tmax = 150.;
  float t = tmarch(ro, rd, tmax);
  float tw = rd.y < -.0001 ? (WATER - ro.y) / rd.y : 1e9;
  vec3 V[3];
  for(int k = 0; k < 3; k++){ V[k] = ventPos(k); V[k].y = H(V[k].xz) + .3; }

  vec3 col;
  float tHit = 1e9;
  if(t < tmax && t < tw){
    tHit = t;
    vec3 p = ro + rd * t;
    Ground g = groundDetail(p, t, 1.1, 1.);
    vec3 n = g.n;
    float f = fbm2(p.xz * .5);
    vec3 soil = mix(vec3(.20, .21, .24), vec3(.10, .09, .09), smoothstep(.45, .8, f));
    vec3 alb = groundAlbedo(g, p, t, soil, vec3(.07, .07, .08), vec3(.18, .18, .20));
    float frost = smoothstep(.62, .78, fbm2(p.xz * .09 + 5.)) * smoothstep(.5, .9, n.y) + (1. - g.ao) * .3;
    alb = mix(alb, vec3(.55, .6, .68), clamp(frost, 0., 1.) * .6);   // nitrogen frost, thicker in hollows
    vec3 amb = (vec3(.030, .034, .052) * (.45 + .55 * n.y) + milkyway(vec3(n.x, abs(n.y), n.z)) * .05) * g.ao;
    vec3 vent = vec3(0.);
    for(int k = 0; k < 3; k++){
      vec3 dv = V[k] - p;
      float d2 = dot(dv, dv);
      vent += vec3(1., .38, .10) * (14. / (6. + d2)) * max(dot(n, normalize(dv)) * .7 + .35, 0.);
    }
    col = alb * (amb + vent * .6 * mix(.6, 1., g.ao));
    col = mix(col, vec3(.01, .012, .018), 1. - exp(-t * .004));
  } else if(tw < 1e8){
    tHit = tw;
    vec3 p = ro + rd * tw;
    vec3 n = normalize(vec3((noise2(p.xz * 1.3 + uTime * .05) - .5) * .015, 1., (noise2(p.xz * 1.3 + 7. - uTime * .04) - .5) * .015));
    vec3 rr = reflect(rd, n);
    float F = .08 + .9 * pow(1. - max(dot(n, -rd), 0.), 4.);
    col = mix(vec3(.002, .003, .005), skyc(rr), clamp(F, 0., 1.));
    for(int k = 0; k < 3; k++){
      vec3 vr = V[k] * vec3(1., -1., 1.);        // mirrored glow of each fissure
      vec3 q = vr - rd * dot(vr, rd);
      col += vec3(1., .35, .08) * exp(-dot(q, q) / 3.5) * .5 * step(0., dot(vr, rd));
    }
  } else {
    col = skyc(rd);
  }
  // haze of heat above each fissure
  for(int k = 0; k < 3; k++){
    float s = dot(V[k], rd);
    if(s > 0. && s < tHit){
      vec3 q = V[k] - rd * s;
      col += vec3(1., .36, .08) * exp(-dot(q, q) / (2. + s * .05)) * 2.2 * (.6 + .4 * noise2(vec2(uTime * .6 + float(k) * 5., s * .1)));
    }
  }
  // something stands on the ridges and watches
  col += eyesInDark(rd, tHit, .10, vec3(.95, 1., .7), true);
  return col * 1.8;
}
`
};
