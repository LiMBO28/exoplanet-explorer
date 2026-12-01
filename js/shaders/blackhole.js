// A planet in orbit around a (hypothetical, dormant-then-feeding) supermassive black hole.
// Light rays are bent with the Schwarzschild null-geodesic acceleration a = -1.5 * rs * h^2 * r / |r|^5.
export default {
  terrain: true,
  rocks: 1,
  height: `
float Hb(vec2 p){
  float r = length(p);
  float m = smoothstep(3., 24., r);
  float h = fbm2(p * .035) * 5. + (1. - abs(fbm2(p * .11 + 2.) * 2. - 1.)) * 1.6;
  h += (fbm2l(p * .8) - .5) * .4 * m;
  // keep far terrain low so it never hides the black hole, which sits just above the horizon
  return mix(0., h, m) * mix(1., .55, smoothstep(40., 160., r)) - 2.2;
}
float Hbl(vec2 p){
  float r = length(p);
  float m = smoothstep(3., 24., r);
  return mix(0., fbm2l(p * .035) * 5. * 1.1, m) * mix(1., .55, smoothstep(40., 160., r)) - 2.2;
}
`,
  code: `
const float RS = 1.0;
const float D = 38.0;             // observer distance from the hole, in Schwarzschild radii
const float R_IN = 3.0;           // innermost stable circular orbit (non-spinning)
const float R_OUT = 15.0;

vec3 diskNormal(){ return normalize(vec3(.12, .97, .34)); }
vec3 bhDir(){ return normalize(vec3(.10, .17, -1.)); }

vec3 diskColour(vec3 pc, vec3 vel, float t){
  float r = length(pc);
  vec3 N = diskNormal();
  float edge = pow(max(1. - sqrt(R_IN / r), .001), .25);
  float Tn = pow(R_IN / r, .75) * edge * 2.4;
  float vo = sqrt(.5 / max(r - 1., .2));
  vec3 vdir = normalize(cross(N, pc));
  vec3 toObs = -vel;
  float gam = 1. / sqrt(1. - vo * vo);
  float g = 1. / (gam * (1. - vo * dot(vdir, toObs)));
  g *= sqrt(max(1. - RS / r, .02));
  // orbiting turbulence
  vec3 e1 = normalize(cross(N, vec3(0., 0., 1.)));
  vec3 e2 = cross(N, e1);
  float u = dot(pc, e1), w = dot(pc, e2);
  float om = vo / r * 1.6;
  float a = -om * t;
  vec2 q = vec2(u * cos(a) - w * sin(a), u * sin(a) + w * cos(a));
  float tex = .35 + 1.0 * fbm2(q * 1.6);
  float rings = .88 + .12 * sin(r * 7. + fbm2(q * .6) * 6.);
  float T = mix(1500., 5200., clamp(Tn, 0., 1.)) * clamp(g, .35, 1.7);
  float bright = pow(clamp(g, .05, 3.), 3.) * (.12 + .9 * Tn);
  return blackbody(T) * bright * tex * rings * .85;
}

vec3 render(vec3 rd, vec2 fc){
  vec3 up = vec3(0., 1., 0.);
  vec3 bd = bhDir();
  vec3 pos = -bd * D;     // observer relative to the black hole
  vec3 vel = rd;
  vec3 N = diskNormal();

  // standing on the planet: real terrain under the horizon, lit by the disk
  vec3 ro = vec3(0., H(vec2(0.)) + 1.7, 0.);
  if(rd.y < .14){
    float tmax = 200.;
    float tg = tmarch(ro, rd, tmax);
    if(tg < tmax){
      vec3 p = ro + rd * tg;
      Ground g = groundDetail(p, tg, 1., 1.);
      vec3 n = g.n;
      vec3 warm = vec3(1., .55, .22);
      float sh = tshadow(p + n * .03, bd);
      float dif = max(dot(n, bd) * .85 + .15, 0.);                          // the disk is a wide light, so wrap it
      vec3 soil = mix(vec3(.07, .06, .055), vec3(.16, .12, .09), smoothstep(.4, .8, fbm2(p.xz * .4)));
      vec3 alb = groundAlbedo(g, p, tg, soil, vec3(.05, .045, .045), vec3(.14, .11, .09));
      vec3 lit = alb * (warm * dif * sh * 2.4 * mix(.7, 1., g.ao) + vec3(.012, .016, .03) * g.ao);
      lit += warm * pow(max(dot(reflect(rd, n), bd), 0.), 20.) * .15 * sh * g.rock;
      float haze = 1. - exp(-tg * .014);
      return mix(lit, warm * .03, haze);
    }
  }

  float h2 = dot(cross(pos, vel), cross(pos, vel));
  vec3 col = vec3(0.);
  float trans = 1.;
  bool escaped = false;
  for(int i = 0; i < 190; i++){
    float r = length(pos);
    if(r < RS * 1.005){ trans = 0.; break; }
    if(r > 46. && dot(pos, vel) > 0.){ escaped = true; break; }
    float dt = .04 + .06 * r * smoothstep(1., 12., r);
    vec3 acc = -1.5 * RS * h2 * pos / pow(r, 5.);
    vec3 nv = normalize(vel + acc * dt);
    vec3 np = pos + nv * dt;
    float s0 = dot(pos, N), s1 = dot(np, N);
    if(s0 * s1 < 0.){
      float f = s0 / (s0 - s1);
      vec3 pc = mix(pos, np, f);
      float rr = length(pc);
      if(rr > R_IN && rr < R_OUT){
        float a = smoothstep(R_IN, R_IN + .35, rr) * smoothstep(R_OUT, R_OUT - 5., rr);
        col += trans * a * diskColour(pc, nv, uTime);
        trans *= 1. - a * .88;
      }
    }
    pos = np; vel = nv;
  }
  vec3 bg = vec3(0.);
  if(escaped) bg = stars(vel, .5) * 1.1 + milkyway(vel) * .22;
  col += trans * bg;

  // soft glare around the hole's light
  float ang = acos(clamp(dot(rd, bd), -1., 1.));
  col += vec3(1., .6, .3) * exp(-ang * 9.) * .012;
  col += vec3(1., .55, .22) * .03 * exp(-max(rd.y, 0.) * 60.);   // dust haze along the horizon, matching the ground fog
  return col;
}
`
};
