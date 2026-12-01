// Proxima b, imagined: a tidally locked world standing in permanent twilight on the day/night terminator.
// The red dwarf never moves; ahead is the sunlit ocean, behind is frozen night. Proxima is a flare star.
export default {
  terrain: true,
  rocks: .8,
  height: `
float Hb(vec2 p){
  float m = smoothstep(3., 20., length(p));
  float h = fbm2(p * .05) * 8. + (1. - abs(fbm2(p * .14 + 2.) * 2. - 1.)) * 2.4;
  h += (fbm2l(p * .7) - .5) * .45 * m;
  return 1.2 + p.y * .06 + m * (h - 3.4);
}
float Hbl(vec2 p){
  float m = smoothstep(3., 20., length(p));
  return 1.2 + p.y * .06 + m * (fbm2l(p * .05) * 8. * 1.1 - 3.4);
}
`,
  code: `
vec3 sunDir(){ return normalize(vec3(.06, .05, -1.)); }

float flareAmt(){
  float per = 17.;
  float x = uTime / per, e = floor(x), f = fract(x) * per;
  float on = step(.4, hash11(e * 3.3 + 1.));
  return on * (1. - exp(-f * 5.)) * exp(-f * .55) * 1.8 * mix(.3, 1., uFlash);
}
vec3 aurora(vec3 rd){
  float h = max(rd.y, 0.);
  float az = atan(rd.x, -rd.z);
  float n = fbm2(vec2(az * 2.2 + uTime * .05, h * 5. - uTime * .03));
  float cur = smoothstep(.5, .85, n) * smoothstep(.04, .2, h) * smoothstep(.9, .3, h);
  return mix(vec3(.1, 1., .5), vec3(.6, .2, 1.), h) * cur * .35;
}
vec3 skyc(vec3 rd, float FL){
  vec3 sd = sunDir();
  float mu = dot(rd, sd);
  float h = max(rd.y, 0.);
  float sunside = smoothstep(-.4, 1., mu);
  vec3 zen = vec3(.010, .007, .028), mid = vec3(.18, .05, .08), hor = vec3(.95, .30, .10);
  vec3 c = mix(zen, mid, pow(1. - h, 2.2));
  c = mix(c, hor * sunside + mid * (1. - sunside) * .35, pow(1. - h, 6.));
  c += vec3(1., .38, .12) * (pow(max(mu, 0.), 6.) * .30 + pow(max(mu, 0.), 40.) * 1.0) * (1. + FL);
  float ang = acos(clamp(mu, -1., 1.));
  float rad = .017;
  c += vec3(1., .34, .10) * smoothstep(rad, rad * .88, ang) * 5.5 * (1. + FL * 1.2);
  float night = 1. - sunside;
  c += stars(rd, .45) * night * smoothstep(-.02, .2, rd.y) * 1.3;
  c += aurora(rd) * night;
  return c;
}
vec4 clouds(vec3 ro, vec3 rd, float FL){
  if(rd.y < .02) return vec4(0.);
  vec3 sd = sunDir();
  float tc = (20. - ro.y) / rd.y;
  vec3 p = ro + rd * tc;
  float cover = mix(.1, 1., smoothstep(-.2, 1., dot(normalize(rd.xz + 1e-4), normalize(sd.xz))));
  float n = fbm2(p.xz * .014 + vec2(uTime * .02, 0.));
  float d = smoothstep(.62 - .22 * cover, .86, n);
  float lit = pow(max(dot(rd, sd), 0.), 1.5) * .9 + .06;
  vec3 c = mix(vec3(.10, .035, .07), vec3(1., .45, .18), lit) * (1. + FL * .8) * (.6 + .8 * n);
  return vec4(c, d * smoothstep(.02, .12, rd.y) * exp(-tc * .004));
}

vec3 render(vec3 rd, vec2 fc){
  float FL = flareAmt();
  vec3 sd = sunDir();
  vec3 ro = vec3(0., H(vec2(0.)) + 1.7, 0.);
  vec3 sunCol = vec3(1., .42, .16) * 2.6 * (1. + FL);
  float tmax = 150.;
  float t = tmarch(ro, rd, tmax);
  float tw = rd.y < -.0001 ? -ro.y / rd.y : 1e9;
  vec3 horizon = skyc(normalize(vec3(rd.x, .01, rd.z)), FL);
  vec3 col;
  if(t < tmax && t < tw){
    vec3 p = ro + rd * t;
    Ground g = groundDetail(p, t, .8, 1.);
    vec3 n = g.n;
    float dif = max(dot(n, sd), 0.);
    float sh = tshadow(p + n * .03, sd);
    // snow collects on flat ground and in hollows; rock shows on slopes, ridges and boulders
    float snow = smoothstep(.55, .85, n.y) * smoothstep(.35, .7, fbm2(p.xz * .3) + (1. - g.ao) * .6) * (1. - g.rock);
    vec3 alb = groundAlbedo(g, p, t, vec3(.30, .27, .27), vec3(.11, .09, .09), vec3(.24, .19, .18));
    vec3 snowCol = vec3(.40, .42, .48) * (.88 + .24 * noise2(p.xz * 6.));
    alb = mix(alb, snowCol, snow);
    float sss = snow * pow(max(dot(rd, sd), 0.), 2.) * .25;                // light glowing through thin snow edges
    vec3 amb = mix(vec3(.05, .03, .07), vec3(.20, .08, .08), smoothstep(-.3, .6, dot(n.xz, sd.xz))) * (.5 + .5 * n.y);
    float spec = snow * pow(max(dot(reflect(rd, n), sd), 0.), 40.) * .6;   // icy glints
    col = alb * (sunCol * dif * sh * .42 * mix(.75, 1., g.ao) + amb * g.ao * (1. + FL * .5)) + sunCol * (spec * sh + sss) * .7;
    col = mix(col, horizon * .8, 1. - exp(-t * .006));
  } else if(tw < 1e8){
    vec3 p = ro + rd * tw;
    vec2 w = p.xz;
    vec3 n = normalize(vec3((noise2(w * .5 + uTime * .25) - .5) * .10 + (noise2(w * 2.1 - uTime * .4) - .5) * .05, 1.,
                            (noise2(w * .5 + 8. - uTime * .2) - .5) * .10 + (noise2(w * 2.1 + 5. + uTime * .3) - .5) * .05));
    vec3 rr = reflect(rd, n); rr.y = abs(rr.y);
    float F = .02 + .98 * pow(1. - max(dot(n, -rd), 0.), 5.);
    vec3 refl = skyc(rr, FL) + clouds(p, rr, FL).rgb * clouds(p, rr, FL).a;
    vec3 base = vec3(.004, .016, .022) * (1. + FL);
    col = mix(base, refl, clamp(F * 1.1, 0., 1.));
    float floe = smoothstep(.60, .66, fbm2(w * .045 + 3.));
    col = mix(col, vec3(.45, .30, .32) * (.4 + .9 * pow(max(dot(rd, sd), 0.), 2.)) * (1. + FL), floe * .8);
    col = mix(col, horizon, 1. - exp(-tw * .0035));
  } else {
    col = skyc(rd, FL);
    vec4 cl = clouds(ro, rd, FL);
    col = mix(col, cl.rgb, cl.a);
  }
  return col * 1.15;
}
`
};
