// Europa's ocean: the black water beneath kilometres of ice. Hydrothermal vents, forests of glowing spires on the seafloor,
// drifting lantern-jellies, a vast creature gliding through the murk, and eyes in the dark.
// ALL life here is speculative (inspired by Earth's deep sea). The water itself is real-world plausible; the creatures are not data.
export default {
  terrain: true,
  height: `
float Hbase(vec2 p){
  float h = fbm2(p * .045) * 16.;
  float r = 1. - abs(fbm2(p * .1 + 4.) * 2. - 1.);
  h += r * r * 8.;
  return -38. + h * .8;
}
// cones on a jittered grid: a field of thin spires. frac = 1 at the tip, hid = per-spire random id.
float spireField(vec2 p, float cell, float hmin, float hvar, float slope, out float frac, out float hid){
  frac = 0.; hid = 0.;
  float best = 0.;
  vec2 id = floor(p / cell);
  for(int j = -1; j <= 1; j++){
    for(int i = -1; i <= 1; i++){
      vec2 c = id + vec2(float(i), float(j));
      vec2 r = hash22(c);
      if(r.x < .6){
        vec2 ctr = (c + hash22(c + 7.31)) * cell;
        float hg = hmin + hvar * hash21(c + 3.7);
        float s = hg - length(p - ctr) * (slope + 2.4 * hash21(c + 5.9));
        if(s > best){ best = s; frac = s / hg; hid = hash21(c + 11.1); }
      }
    }
  }
  return max(best, 0.);
}
float forestMask(vec2 p){ return smoothstep(.56, .72, fbm2l(p * .032 + 3.)); }
float H(vec2 p){
  float f, h;
  return Hbase(p) + forestMask(p) * spireField(p, 2.8, 2.2, 4.4, 4.2, f, h);
}
float Hl(vec2 p){ return H(p); }
`,
  code: `
const float CEIL = 40.;
const vec3 ABS = vec3(.050, .022, .016);

// --- plumes and light shaft --------------------------------------------------------------------------------------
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

// --- lantern jellies: a pulsing glass dome and a veil of fibres ---------------------------------------------------
vec3 jellyPos(int k){
  float fk = float(k), t = uTime;
  return vec3(-16. + fk * 18. + sin(t * .08 + fk * 2.) * 6., -16. + fk * 6. + sin(t * .11 + fk) * 3., -22. - fk * 9. + cos(t * .07 + fk * 3.) * 5.);
}
vec3 jellyGlow(vec3 p){
  vec3 e = vec3(0.);
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    vec3 q = p - jellyPos(k);
    if(dot(q, q) > 220.) continue;
    float pulse = .5 + .5 * sin(uTime * 1.2 + fk * 2.1);
    float bellR = 3.2 + .45 * pulse;
    vec3 qq = vec3(q.x, q.y * 1.25, q.z);
    float shell = exp(-pow((length(qq) - bellR) / .9, 2.)) * smoothstep(-.7, .5, q.y);
    float fibre = .4 + .9 * fbm3l(vec3(q.x * 1.6, q.y * .3 - uTime * .25, q.z * 1.6));
    float veil = exp(-dot(q.xz, q.xz) / 3.) * smoothstep(-10., 0., q.y) * step(q.y, 0.) * fibre;
    float ring = exp(-pow((q.y + .2) * 2., 2.)) * exp(-pow((length(q.xz) - bellR * .9) / .35, 2.)) * (.5 + .5 * sin(atan(q.z, q.x) * 9. + uTime * 2.));
    vec3 tint = mix(vec3(.15, .85, .95), vec3(.75, .3, 1.), fk * .5);
    e += tint * (shell * .55 + veil * .22 + ring * 1.4) * (.55 + .6 * pulse);
  }
  return e;
}

// --- the leviathan: a chain of soft bodies sliding across the scene every 72 s ------------------------------------
float levHead(){ return -80. + 2.5 * mod(uTime, 72.); }
vec3 levSpine(int i){
  float fi = float(i);
  return vec3(levHead() - 3.2 * fi, -12. + 1.6 * sin(.55 * fi - uTime * .9), -44. + 2.4 * sin(.4 * fi - uTime * .7));
}
float levDensity(vec3 p, out float glow){
  glow = 0.;
  float cx = levHead() - 22.;
  if(abs(p.x - cx) > 34. || abs(p.z + 44.) > 14. || abs(p.y + 12.) > 13.) return 0.;
  float dens = 0.;
  for(int i = 0; i < 14; i++){
    float fi = float(i);
    vec3 P = levSpine(i);
    float ri = mix(2.7, .55, pow(fi / 13., .8)) + (i < 2 ? .5 : 0.);
    vec3 d = p - P;
    dens += exp(-dot(d, d) / (ri * ri));
  }
  float s = (levHead() - p.x) / 3.2;
  glow = dens * (.04 + .9 * pow(.5 + .5 * sin(s * 4.6 + uTime * .8), 22.));
  return dens;
}
float eyeGlow(vec3 rd, vec3 E, float tEnd, float r){
  float s = dot(E, rd);
  if(s <= 0. || s > tEnd) return 0.;
  vec3 q = E - rd * s;
  return exp(-dot(q, q) / (r * r * (1. + s * .004)));
}

// --- eyes in the dark: pairs of pale lights that always face you and blink at their own pace -----------------------
vec3 watchers(vec3 rd, float tEnd){
  vec3 col = vec3(0.);
  vec3 g = rd * 5.;
  vec3 id = floor(g);
  for(int k = 0; k < 3; k++){
    // also inspect the neighbouring cell nearest to the ray so pairs near a cell edge are not clipped
    vec3 fr = fract(g) - .5;
    vec3 cell = id;
    if(k == 1) cell = id + vec3(sign(fr.x), 0., 0.);
    if(k == 2) cell = id + vec3(0., 0., sign(fr.z));
    float h = hash31(cell + 91.7);
    if(h < .12){
      vec3 ctr = normalize((cell + .2 + .6 * hash33(cell + 3.3)) / 5.);
      float dist = 24. + 40. * hash31(cell + 5.5);
      if(dist > tEnd) continue;
      vec3 rt = normalize(cross(vec3(0., 1., 0.), ctr));
      float sep = .010 + .006 * hash31(cell + 8.8);
      float rad = .0045 + .002 * hash31(cell + 2.2);
      vec3 e1 = normalize(ctr + rt * sep), e2 = normalize(ctr - rt * sep);
      float blink = smoothstep(.0, .03, abs(fract(uTime * (.12 + .1 * hash31(cell)) + hash31(cell + 1.)) - .5) - .035);
      float seen = smoothstep(.3, 1., .5 + .5 * sin(uTime * .15 + h * 60.));
      float a1 = acos(clamp(dot(rd, e1), -1., 1.)), a2 = acos(clamp(dot(rd, e2), -1., 1.));
      float glowR = exp(-a1 * a1 / (rad * rad)) + exp(-a2 * a2 / (rad * rad));
      vec3 tint = mix(vec3(.9, 1., .55), vec3(1., .25, .15), step(.7, hash31(cell + 6.6)));
      col += tint * glowR * blink * seen * 1.6 * exp(-dist * .012);
    }
  }
  return col;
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

vec3 render(vec3 rd, vec2 fc){
  vec3 ro = vec3(0.);
  vec3 V[4];
  V[0] = vec3(10., 0., -24.);  V[1] = vec3(-18., 0., -36.);
  V[2] = vec3(26., 0., -52.);  V[3] = vec3(-6., 0., -64.);
  for(int k = 0; k < 4; k++) V[k].y = Hbase(V[k].xz);

  float tmax = 100.;
  float tEnd = tmax;
  vec3 surf = vec3(0., .006, .011);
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
      vec3 alb = mix(vec3(.05, .05, .055), vec3(.20, .10, .06), smoothstep(.5, .8, mineral));
      float fr, hid;
      float sp = spireField(p.xz, 2.8, 2.2, 4.4, 4.2, fr, hid) * forestMask(p.xz);
      if(sp > .05){
        alb = vec3(.03, .03, .04);                                                  // slick, dark, flesh-like surface
        float pul = .5 + .5 * sin(uTime * 1.4 + hid * 40.);
        vec3 tint = mix(vec3(.1, .95, .85), vec3(.95, .2, .8), step(.7, hid));
        surf += tint * pow(clamp(fr, 0., 1.), 12.) * (.25 + 1.6 * pul) * .9;        // glowing tips only
        surf += tint * .035 * pow(.5 + .5 * sin(p.y * 7. + hid * 20. - uTime * 2.), 12.);   // slow bands crawling up the stalks
      }
      float surfDark = 1.;
      vec3 sf = shaft(p + vec3(0., 30., 0.)) * vec3(.0, .1, .14) + vec3(.003, .010, .015);
      surf += alb * (lightV * .55 + sf * (.5 + .5 * n.y) * 3.);
    }
  } else {
    float tc = (CEIL - ro.y) / rd.y;
    if(tc < tmax){
      float fr, hid;
      float t = tc;
      for(int k = 0; k < 3; k++){
        vec3 pp = ro + rd * t;
        float sl = spireField(pp.xz * .5 + 17., 3.5, 2., 6., 2.2, fr, hid) * 1.6 * smoothstep(.42, .6, fbm2l(pp.xz * .03 + 8.));
        t = (CEIL - sl - ro.y) / rd.y;
      }
      tEnd = min(t, tmax);
      vec3 p = ro + rd * t;
      float sl = spireField(p.xz * .5 + 17., 3.5, 2., 6., 2.2, fr, hid) * 1.6 * smoothstep(.42, .6, fbm2l(p.xz * .03 + 8.));
      float e = .25;
      float f0 = fbm2(p.xz * .22);
      vec3 n = normalize(vec3(-(fbm2((p.xz + vec2(e, 0.)) * .22) - f0) * 3.2, -1., -(fbm2((p.xz + vec2(0., e)) * .22) - f0) * 3.2));
      float g = exp(-dot(p.xz - vec2(-8., -34.), p.xz - vec2(-8., -34.)) / 300.);
      float crack = smoothstep(.02, .0, abs(fbm2(p.xz * .1 + 3.) - .5));
      float ridge = smoothstep(.0, 1., fbm2(p.xz * .5 + 7.));
      surf = vec3(.05, .09, .10) * (.3 + .7 * ridge) * (.4 + 1.8 * g) * (.5 + .5 * dot(n, vec3(0., -1., 0.)));
      surf += vec3(.25, .65, .8) * crack * (.04 + .9 * g);
      if(sl > .05){
        surf = mix(surf, vec3(.04, .07, .09), .6);
        surf += vec3(.35, .8, .95) * pow(clamp(fr, 0., 1.), 5.) * (.25 + .5 * (.5 + .5 * sin(uTime * .9 + hid * 30.)));   // brinicle tips glow
      }
    }
  }
  surf *= exp(-tEnd * ABS);

  vec3 vol = vec3(0.);
  float tr = 1.;
  float dt = tEnd / 44.;
  float jit = hash21(fc + fract(uTime));
  for(int i = 0; i < 44; i++){
    float tt = (float(i) + jit) * dt;
    vec3 p = ro + rd * tt;
    float dn = 0., em = 0.;
    for(int k = 0; k < 4; k++){
      float pl = plume(p, V[k]);
      dn += pl;
      em += pl * exp(-(p.y - V[k].y) * .16);
    }
    float sh = shaft(p);
    float lg;
    float ld = levDensity(p, lg);
    vec3 insc = vec3(.0, .0003, .0006) + vec3(.28, .7, .9) * sh * .006;
    vec3 emit = vec3(1., .36, .08) * em * .11 + jellyGlow(p) * .09 + vec3(.3, .9, 1.) * lg * .5;
    vol += tr * dt * (insc * exp(-tt * ABS) + emit);
    tr *= exp(-(dn * .55 + ld * .9) * dt);
  }
  vec3 col = surf * tr + vol;
  col += snow(rd) * tr;

  // leviathan's eyes
  vec3 headP = levSpine(0);
  float eg = eyeGlow(rd, headP + vec3(1.6, 1.3, 1.25), tEnd, .22) + eyeGlow(rd, headP + vec3(1.6, 1.3, -1.25), tEnd, .22);
  float lid = smoothstep(.0, .05, abs(fract(uTime * .07) - .5) - .03);
  col += vec3(.85, 1., .75) * eg * lid * 2.2 * tr;
  col += watchers(rd, tEnd) * tr;
  return col * 1.25;
}
`
};
