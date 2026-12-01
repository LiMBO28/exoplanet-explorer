// A planet of the millisecond pulsar PSR B1257+12 - the first exoplanets ever confirmed. The star is a 1.4-solar-mass
// neutron star left by a supernova, spinning 160x per second. Here the spin is slowed ~800x so you can watch the beams sweep.
export default {
  terrain: true,
  height: `
float H(vec2 p){
  float m = smoothstep(3., 26., length(p));
  float h = fbm2(p * .05) * 6. + (1. - abs(fbm2(p * .2 + 1.) * 2. - 1.)) * 2.;
  return mix(0., h, m) - 2.;
}
float Hl(vec2 p){
  float m = smoothstep(3., 26., length(p));
  return mix(0., fbm2l(p * .05) * 6. * 1.1, m) - 2.;
}
`,
  code: `
const float PERIOD = 5.2;

vec3 PN(){ return normalize(vec3(-.40, .42, -.81)); }

void beams(out vec3 B, out float flash){
  vec3 toObs = -PN();
  vec3 S = normalize(toObs * .5 + vec3(.1, .9, .2));
  float ca = dot(S, toObs), sa = sqrt(1. - ca * ca);
  vec3 U = normalize(toObs - ca * S);
  vec3 W = cross(S, U);
  float w = TAU / PERIOD;
  B = normalize(ca * S + sa * (cos(w * uTime) * U + sin(w * uTime) * W));
  flash = pow(max(dot(B, toObs), 0.), 28.) * mix(.3, 1., uFlash);
}

// glow where the view ray passes close to a beam line leaving the pulsar
float beamGlow(vec3 rd, vec3 Pp, vec3 Bd){
  vec3 w0 = -Pp;
  float b = dot(rd, Bd), d = dot(rd, w0), e = dot(Bd, w0);
  float den = 1. - b * b;
  if(den < 1e-4) return 0.;
  float s = max((b * e - d) / den, 0.);
  float u = max((e - b * d) / den, 0.);
  vec3 q = rd * s - (Pp + Bd * u);
  float w = .085 + .032 * u;
  return exp(-dot(q, q) / (w * w)) * exp(-u * .02);
}

vec3 aurora(vec3 rd, float pulse){
  float h = max(rd.y, 0.);
  float az = atan(rd.x, -rd.z);
  float n = fbm2(vec2(az * 2.6 + uTime * .07, h * 5.5 - uTime * .04));
  float cur = smoothstep(.46, .86, n) * smoothstep(.02, .16, h) * smoothstep(.95, .25, h);
  return mix(vec3(.15, 1., .55), vec3(.6, .2, 1.), clamp(h * 1.6, 0., 1.)) * cur * (.35 + .5 * pulse);
}
vec3 nebula(vec3 rd){
  float f = fbm3(rd * 3.2 + vec3(0., uTime * .004, 0.));
  float g = fbm3(rd * 6.5 + 4.);
  float fil = smoothstep(.50, .86, f) * (.4 + g);
  return mix(vec3(.05, .10, .30), vec3(.45, .08, .16), g) * fil * .5;
}

vec3 render(vec3 rd, vec2 fc){
  vec3 Pn = PN();
  vec3 Pp = Pn * 14.;
  vec3 B; float flash;
  beams(B, flash);
  float pulse = flash;
  vec3 ro = vec3(0., H(vec2(0.)) + 1.7, 0.);

  vec3 sky = stars(rd, .45) * 1.1 + nebula(rd) + aurora(rd, pulse);
  float ang = acos(clamp(dot(rd, Pn), -1., 1.));
  sky += vec3(.7, .85, 1.) * (exp(-ang * 260.) * 9. + exp(-ang * 22.) * .35) * (.5 + .5 * flash);
  float bg = beamGlow(rd, Pp, B) + beamGlow(rd, Pp, -B);
  sky += vec3(.55, .75, 1.) * bg * 1.1;
  sky += vec3(.5, .7, 1.) * flash * 1.1 * exp(-ang * 2.);

  float tmax = 130.;
  float t = tmarch(ro, rd, tmax);
  vec3 col = sky;
  if(t < tmax){
    vec3 p = ro + rd * t;
    vec3 n = tnormal(p, t);
    float f = fbm2(p.xz * .5);
    vec3 alb = mix(vec3(.20, .17, .16), vec3(.07, .07, .09), smoothstep(.4, .75, f));
    float sh = tshadow(p + n * .03, Pn);
    float dif = max(dot(n, Pn), 0.) * sh;
    vec3 amb = vec3(.020, .050, .040) * (.4 + .6 * n.y) * (.5 + .8 * pulse) + vec3(.01, .015, .03);
    vec3 lit = alb * (amb * 2. + vec3(.65, .8, 1.) * dif * (.05 + 3.4 * flash));
    col = mix(lit, vec3(.008, .012, .02), 1. - exp(-t * .006));
  }
  col += eyesInDark(rd, t < tmax ? t : 1e9, .07, vec3(1., .22, .12), true) * (.4 + .6 * (1. - flash));
  return col * 1.5;
}
`
};
