// Europa's ocean: the dark water beneath kilometres of ice, with hydrothermal vents on the seafloor.
// Light here is speculative - vents glow with heat, and one fracture leaks a faint shaft of light through thin ice.
export default {
  terrain: true,
  height: `
float H(vec2 p){
  float h = fbm2(p * .045) * 16.;
  float r = 1. - abs(fbm2(p * .1 + 4.) * 2. - 1.);
  h += r * r * 8.;
  return -38. + h * .8;
}
float Hl(vec2 p){ return H(p); }
`,
  code: `
const float CEIL = 40.;
const vec3 ABS = vec3(.040, .018, .012);

float plume(vec3 p, vec3 b){
  vec3 q = p - b;
  float h = q.y;
  if(h < 0. || h > 30.) return 0.;
  vec2 drift = vec2(sin(h * .17 + uTime * .15 + b.x), cos(h * .13 + b.z)) * (.5 + h * .12);
  vec2 dq = q.xz - drift;
  float r2 = dot(dq, dq);
  float w = 1.3 + h * .22;
  if(r2 > w * w * 6.) return 0.;
  float d = exp(-r2 / (w * w));
  d *= .3 + fbm3l(vec3(q.x * .3, q.y * .12 - uTime * .35, q.z * .3));
  return d * smoothstep(30., 12., h) * smoothstep(0., 1.5, h);
}
float shaft(vec3 p){
  float hh = CEIL - p.y;
  vec2 c = vec2(-8., -34.) + vec2(sin(p.y * .08 + uTime * .1), cos(p.y * .07)) * (1. + hh * .03);
  vec2 d = p.xz - c;
  float w = 3.5 + hh * .06;
  float up = smoothstep(-34., CEIL - 2., p.y);
  return exp(-dot(d, d) / (w * w)) * up * (.55 + .8 * fbm3l(vec3(p.xz * .25, p.y * .08 + uTime * .05)));
}
vec3 snow(vec3 rd){
  vec3 col = vec3(0.);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float dist = 4. + fi * fi * 3.6;
    vec3 p = rd * dist;
    p.y += uTime * (.35 + .1 * fi);
    p.x += uTime * .08 * fi;
    float c = .9 + .5 * fi;
    vec3 q = p / c, id = floor(q), f = fract(q) - .5;
    float h = hash31(id + fi * 5.3);
    if(h < .4){
      vec3 o = (hash33(id) - .5) * .6;
      float d = length((f - o) * c);
      float sz = .03 + .0045 * dist;
      col += vec3(.5, .75, .85) * exp(-d * d / (sz * sz)) * (.12 + .5 * hash31(id + 2.)) * exp(-dist * .03);
    }
  }
  return col;
}
vec3 glowers(vec3 rd){
  vec3 col = vec3(0.);
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    float dist = 12. + fi * 14.;
    vec3 p = rd * dist + vec3(uTime * .5, sin(uTime * .2 + fi) * 2., uTime * .3 * fi);
    float c = 9. + fi * 3.;
    vec3 q = p / c, id = floor(q), f = fract(q) - .5;
    float h = hash31(id + fi * 11.1);
    if(h < .16){
      vec3 o = (hash33(id + 4.) - .5) * .5;
      float d = length((f - o) * c);
      float sz = .35 + .5 * hash31(id + 1.);
      float pulse = .55 + .45 * sin(uTime * .8 + h * 40.);
      vec3 tint = mix(vec3(.1, .9, .75), vec3(.35, .5, 1.), hash31(id + 8.));
      col += tint * exp(-d * d / (sz * sz)) * pulse * .5 * exp(-dist * .012);
    }
  }
  return col;
}

vec3 render(vec3 rd, vec2 fc){
  vec3 ro = vec3(0.);
  vec3 V[4];
  V[0] = vec3(10., 0., -24.);  V[1] = vec3(-18., 0., -36.);
  V[2] = vec3(26., 0., -52.);  V[3] = vec3(-6., 0., -64.);
  for(int k = 0; k < 4; k++) V[k].y = H(V[k].xz);

  float tmax = 100.;
  float tEnd = tmax;
  vec3 surf = vec3(0., .008, .014);
  if(rd.y < 0.){
    float tg = tmarch(ro, rd, tmax);
    if(tg < tmax){
      tEnd = tg;
      vec3 p = ro + rd * tg;
      vec3 n = tnormal(p, tg);
      vec3 lightV = vec3(0.);
      for(int k = 0; k < 4; k++){
        vec3 dv = p - V[k];
        lightV += vec3(1., .42, .12) * (1.6 / (1. + dot(dv, dv) * .012)) * max(dot(n, normalize(-dv)) * .5 + .6, 0.);
        surf += vec3(1., .3, .06) * exp(-dot(dv.xz, dv.xz) / 1.8) * .7 * smoothstep(3., 0., dv.y);
      }
      float mineral = fbm2(p.xz * .7);
      vec3 alb = mix(vec3(.07, .06, .06), vec3(.22, .12, .07), smoothstep(.5, .8, mineral));
      vec3 sf = shaft(p + vec3(0., 30., 0.)) * vec3(.0, .1, .14) + vec3(.004, .012, .018);
      surf += alb * (lightV * .8 + sf * (.5 + .5 * n.y) * 3.);
    }
  } else {
    float tc = (CEIL - ro.y) / rd.y;
    if(tc < tmax){
      tEnd = tc;
      vec3 p = ro + rd * tc;
      float e = .25;
      float f0 = fbm2(p.xz * .22);
      vec3 n = normalize(vec3(-(fbm2((p.xz + vec2(e, 0.)) * .22) - f0) * 3.2, -1., -(fbm2((p.xz + vec2(0., e)) * .22) - f0) * 3.2));
      float g = exp(-dot(p.xz - vec2(-8., -34.), p.xz - vec2(-8., -34.)) / 300.);
      float crack = smoothstep(.02, .0, abs(fbm2(p.xz * .1 + 3.) - .5));
      float ridge = smoothstep(.0, 1., fbm2(p.xz * .5 + 7.));
      surf = vec3(.05, .09, .10) * (.3 + .7 * ridge) * (.4 + 1.8 * g) * (.5 + .5 * dot(n, vec3(0., -1., 0.)));
      surf += vec3(.25, .65, .8) * crack * (.04 + .9 * g);
    }
  }
  surf *= exp(-tEnd * ABS);

  vec3 vol = vec3(0.);
  float tr = 1.;
  float dt = tEnd / 40.;
  float jit = hash21(fc + fract(uTime));
  for(int i = 0; i < 40; i++){
    float tt = (float(i) + jit) * dt;
    vec3 p = ro + rd * tt;
    float dn = 0., em = 0.;
    for(int k = 0; k < 4; k++){
      float pl = plume(p, V[k]);
      dn += pl;
      em += pl * exp(-(p.y - V[k].y) * .16);
    }
    float sh = shaft(p);
    vec3 insc = vec3(.0, .0003, .0006) + vec3(.28, .7, .9) * sh * .006;
    vol += tr * dt * (insc * exp(-tt * ABS) + vec3(1., .36, .08) * em * .11);
    tr *= exp(-dn * dt * .55);
  }
  vec3 col = surf * tr + vol;
  col += (snow(rd) + glowers(rd)) * tr;
  return col * 1.2;
}
`
};
