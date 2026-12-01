// 55 Cancri e, rebuilt as a landscape: black basalt ridges, rivers and lakes of lava, a distant erupting volcano,
// and a thick smoke-filled atmosphere lit from underneath by the glow of the ground. Ash is blown past at storm speed.
export default {
  terrain: true,
  rocks: .9,
  height: `
const float LV = -1.2;   // lava level
float Hb(vec2 p){
  float m = smoothstep(2., 11., length(p));
  float h = fbm2(p * .045) * 9.;
  float r = 1. - abs(fbm2(p * .13 + 3.) * 2. - 1.);
  h += r * r * 4.2;
  h += fbm2(p * .6) * .35;
  // a few deep channels so lava forms long rivers rather than round puddles
  float ch = abs(fbm2(p * .028 + 7.) - .5);
  h -= smoothstep(.09, .0, ch) * 5.5;
  // a'a lava: rough, clinkery crust with jagged ridges up close
  h += (1. - abs(noise2(p * 1.3) * 2. - 1.)) * .22 * smoothstep(30., 4., length(p));
  return mix(1.4, h - 4.2, m);
}
float Hbl(vec2 p){
  float m = smoothstep(2., 11., length(p));
  float h = fbm2l(p * .045) * 9. * 1.05 - 4.2;
  float ch = abs(fbm2l(p * .028 + 7.) - .5);
  h -= smoothstep(.09, .0, ch) * 5.5;
  return mix(1.4, h, m);
}
`,
  code: `
vec3 sunDir(){ return normalize(vec3(.22, .24, -1.)); }

vec2 voronoi(vec2 p){
  vec2 n = floor(p), f = fract(p);
  float d1 = 8., d2 = 8.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j));
    vec2 o = hash22(n + g);
    o = .5 + .5 * sin(uTime * .12 + 6.2831 * o);
    vec2 r = g + o - f;
    float d = dot(r, r);
    if(d < d1){ d2 = d1; d1 = d; } else if(d < d2) d2 = d;
  }
  return vec2(sqrt(d1), sqrt(d2));
}

vec3 lavaGlow(float heat){
  return heat < .5 ? mix(vec3(.10, .0, .0), vec3(.9, .12, .0), heat * 2.) : mix(vec3(.9, .12, .0), vec3(1., .6, .16), (heat - .5) * 2.);
}

vec3 lavaSurface(vec2 xz){
  vec2 warp = vec2(fbm2(xz * .07 + uTime * .04), fbm2(xz * .07 + 9. - uTime * .03)) * 2.2;
  vec2 v = voronoi(xz * .38 + warp + vec2(uTime * .015, 0.));
  float edge = v.y - v.x;
  float crust = smoothstep(.02, .14, edge);
  float heat = (1. - crust) * (.55 + .7 * noise2(xz * 1.7 + uTime * .8));
  vec3 plate = vec3(.016, .012, .012) * (.5 + fbm2(xz * 2.2));
  plate += vec3(.9, .16, .02) * .30 * smoothstep(.55, .0, edge) * crust;
  return mix(plate, lavaGlow(heat) * 2.2, 1. - crust);
}

// the volcano on the horizon: a tower of fire-lit ash
float volcano(vec3 p){
  vec3 q = p - vec3(34., 0., -120.);
  float h = q.y + 8.;
  if(h < 0. || h > 90.) return 0.;
  float w = 5. + h * .30;
  vec2 dr = vec2(sin(h * .09 + uTime * .2), cos(h * .07)) * (1.5 + h * .10);
  float r2 = dot(q.xz - dr, q.xz - dr);
  float d = exp(-r2 / (w * w));
  d *= .35 + fbm3l(vec3(q.x * .12, h * .06 - uTime * .45, q.z * .12));
  return d * smoothstep(90., 55., h);
}

float smokeDensity(vec3 p){
  float y = p.y - LV;
  float wind = uTime * 9.;                                      // fast scouring wind along +x
  vec3 q = vec3(p.x * .05 - wind * .05, p.y * .09, p.z * .05);
  float n = fbm3l(q + fbm3l(q * 1.7 + 3.) * .8);
  float low = exp(-max(y, 0.) * .075);                          // thick ground fog
  float layer = exp(-pow((y - 10.) * .09, 2.));                // dense smoke deck above the ridges
  float base = .020 * low + .05 * layer * smoothstep(.35, .8, n);
  return (base * (.35 + 1.3 * n) + .012 * smoothstep(.5, .85, n) * low) * smoothstep(-8., 2., p.y + 6.);
}

vec3 skyc(vec3 rd){
  vec3 sd = sunDir();
  float mu = dot(rd, sd);
  float h = clamp(rd.y, 0., 1.);
  vec3 c = mix(vec3(.17, .042, .015), vec3(.010, .005, .010), pow(h, .38));
  vec2 uv = rd.xz / (rd.y + .35) * 1.1;
  float sm = fbm2(uv * .8 + vec2(uTime * .045, 0.));
  float sm2 = fbm2(uv * 2.3 - vec2(uTime * .07, 0.));
  float smoke = smoothstep(.36, .74, sm * .7 + sm2 * .3);
  float ang = acos(clamp(mu, -1., 1.)), rad = .24;
  vec3 sun = vec3(1., .40, .12) * smoothstep(rad, rad * .88, ang) * 1.3 + vec3(1., .33, .1) * pow(max(mu, 0.), 4.) * .28;
  c += sun * (1. - smoke * .9);
  c = mix(c, vec3(.015, .007, .006) + vec3(.55, .14, .03) * pow(max(mu, 0.), 2.) * .14 * (1. - h), smoke * .92);
  return c;
}

// ash and sparks screaming past sideways
vec3 ash(vec3 rd, float tEnd){
  vec3 col = vec3(0.);
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    float dist = 3. + fi * fi * 2.6;
    if(dist > tEnd) break;
    vec3 p = rd * dist;
    p.x += uTime * (30. + fi * 6.);
    p.y -= uTime * (.8 + fi * .3);
    float c = .5 + fi * .36, cx = 4.;
    vec3 q = vec3(p.x / (c * cx), p.y / c, p.z / c), id = floor(q), f = fract(q) - .5;
    float h = hash31(id + fi * 3.7);
    if(h < .22){
      vec3 o = (hash33(id) - .5) * .6;
      float dx = (f.x - o.x) * c * cx, dy = (f.y - o.y) * c, dz = (f.z - o.z) * c;
      float len = .7 + dist * .08, w = .0016 * dist + .006;
      float streak = exp(-(dy * dy + dz * dz) / (w * w)) * smoothstep(len, len * .2, abs(dx));
      float spark = step(.7, hash31(id + 8.));
      col += mix(vec3(.02, .015, .014), vec3(1., .42, .08) * 1.8, spark) * streak * (.7 + .8 * hash31(id + 2.)) * exp(-dist * .01);
    }
  }
  return col;
}

vec3 render(vec3 rd, vec2 fc){
  // heat shimmer
  float hz = (noise3(vec3(rd.xy * 55., uTime * 1.4)) - .5) * .0022 * smoothstep(.3, 0., abs(rd.y + .02));
  rd = normalize(rd + vec3(hz * .6, hz, 0.));
  vec3 ro = vec3(0., H(vec2(0.)) + 1.7, 0.);
  vec3 sd = sunDir();

  float tmax = 160.;
  float t = tmarch(ro, rd, tmax);
  bool hit = t < tmax;
  vec3 col;
  vec3 hitP = ro + rd * min(t, tmax);

  if(hit){
    vec3 p = ro + rd * t;
    Ground g = groundDetail(p, t, .9, 1.3);
    vec3 n = g.n;
    float hgt = p.y - LV;
    float rimLight = exp(-max(hgt, 0.) * .65);                              // ground nearer the lava is lit hotter
    vec3 heatLight = vec3(1., .32, .07) * (.04 + 1.5 * rimLight) * (.55 + .45 * (.5 + .5 * n.y));
    float sh = tshadow(p + n * .03, sd);
    vec3 soil = mix(vec3(.040, .036, .036), vec3(.13, .075, .05), smoothstep(.5, .85, fbm2(p.xz * .5)));
    soil *= .45 + fbm2(p.xz * 3.) * 1.1;
    vec3 rock = groundAlbedo(g, p, t, soil, vec3(.025, .022, .022), vec3(.09, .06, .05));
    // fresh glassy basalt catches a hard red highlight from the glow
    float gloss = pow(max(dot(reflect(rd, n), normalize(vec3(0., -1., 0.) * .2 + sd)), 0.), 24.) * .25;
    vec3 lit = rock * (heatLight * 1.7 * g.ao + vec3(.9, .35, .15) * max(dot(n, sd), 0.) * sh * .3) + vec3(1., .4, .12) * gloss * sh;
    // slag boulders glow faintly underneath where they sit in the heat
    lit += vec3(1., .25, .03) * g.rock * (1. - g.n.y) * rimLight * .6;
    // glowing cracks in the cooled crust
    vec2 cv = voronoi(p.xz * .75 + 5.);
    float crack = smoothstep(.05, .0, cv.y - cv.x) * smoothstep(1.8, 0., hgt);
    lit += vec3(1., .3, .04) * crack * (.4 + 1.2 * noise2(p.xz * 2. + uTime * .6)) * .35;
    if(hgt < 0. && p.y < LV + .06){
      col = lavaSurface(p.xz);
      col *= 1. + .35 * (1. - smoothstep(.0, 1.5, abs(p.y - LV)));
    } else {
      float shore = smoothstep(.9, .0, hgt);                                // crust edge glows where it meets the lava
      col = lit + vec3(1., .28, .04) * shore * shore * 1.3;
    }
  } else {
    col = skyc(rd);
  }

  // volumetric smoke / fog, lit by the lava below and the dim giant star above
  float tEnd = min(t, tmax);
  float dt = tEnd / 40.;
  float jit = hash21(fc + fract(uTime));
  vec3 vol = vec3(0.);
  float tr = 1.;
  for(int i = 0; i < 40; i++){
    float tt = (float(i) + jit) * dt;
    vec3 p = ro + rd * tt;
    float d = smokeDensity(p);
    float vd = volcano(p);
    float y = p.y - LV;
    vec3 glow = vec3(1., .30, .06) * exp(-max(y, 0.) * .20) * 1.0;          // ground glow scattered up through the smoke, fading fast with height
    vec3 sun = vec3(1., .5, .2) * (.04 + .35 * pow(max(dot(rd, sd), 0.), 4.));
    vec3 amb = vec3(.006, .003, .003);
    vec3 volc = vec3(1., .30, .06) * (1.2 + 2.2 * exp(-max(p.y + 8., 0.) * .05));
    float sig = d * 6. + vd * .22;
    vec3 emit = (glow * .30 + sun * .22 + amb) * d * 4. + volc * vd * .20;
    vol += tr * dt * emit;
    tr *= exp(-sig * dt);
    if(tr < .01) break;
  }
  col = col * tr + vol;
  // far-away haze so ridges fade into orange murk
  col = mix(col, vec3(.07, .022, .012), (1. - exp(-tEnd * .0035)) * .45);
  col += ash(rd, tEnd) * tr;
  return col * 1.15;
}
`
};
