// 55 Cancri e: a super-Earth so close to its star that its day side is thought to be molten.
// A crust of cooling plates over an ocean of lava, under a star roughly 60x wider in the sky than our Sun.
export default {
  terrain: false,
  code: `
vec2 voronoi(vec2 p){
  vec2 n = floor(p), f = fract(p);
  float d1 = 8., d2 = 8.;
  for(int j = -1; j <= 1; j++){
    for(int i = -1; i <= 1; i++){
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = .5 + .5 * sin(uTime * .12 + 6.2831 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if(d < d1){ d2 = d1; d1 = d; } else if(d < d2){ d2 = d; }
    }
  }
  return vec2(sqrt(d1), sqrt(d2));
}

vec3 lavaSurface(vec2 xz){
  vec2 warp = vec2(fbm2(xz * .07 + uTime * .02), fbm2(xz * .07 + 9. - uTime * .015)) * 2.6;
  vec2 q = xz * .30 + warp;
  vec2 v = voronoi(q);
  float edge = v.y - v.x;
  float crust = smoothstep(.02, .15, edge);
  float lake = smoothstep(.66, .76, fbm2(xz * .03 + 4.));
  crust *= 1. - lake * .85;
  float near = smoothstep(2.6, 5.2, length(xz));
  crust = mix(1., crust, near);
  float heat = (1. - crust) * (.55 + .7 * noise2(xz * 1.7 + uTime * .7));
  vec3 lc = heat < .5 ? mix(vec3(.12, .0, .0), vec3(.90, .12, .0), heat * 2.) : mix(vec3(.90, .12, .0), vec3(1., .62, .18), (heat - .5) * 2.);
  float tex = .45 + fbm2(xz * 2.2);
  vec3 crustCol = vec3(.014, .011, .011) * tex;
  crustCol += vec3(.9, .16, .02) * .35 * smoothstep(.55, .0, edge) * smoothstep(.0, .35, edge + .0) * near * (.5 + noise2(xz * 3.));
  return mix(crustCol, lc * 2.1, 1. - crust);
}

vec3 skyc(vec3 rd){
  vec3 sd = normalize(vec3(.18, .30, -1.));
  float mu = dot(rd, sd);
  float ang = acos(clamp(mu, -1., 1.));
  float rad = .26;
  vec3 c = mix(vec3(.42, .12, .04), vec3(.03, .012, .02), pow(clamp(rd.y, 0., 1.), .5));
  c *= .5 + .45 * max(mu, 0.);
  vec2 uv = rd.xz / (abs(rd.y) + .22) * 1.2;
  float sm = fbm2(uv * .9 + vec2(uTime * .02, 0.));
  float sm2 = fbm2(uv * 2.2 - uTime * .03);
  float smoke = smoothstep(.42, .78, sm * .7 + sm2 * .3);
  vec3 sun = vec3(1., .42, .14) * smoothstep(rad, rad * .88, ang) * 2.2 + vec3(1., .35, .1) * pow(max(mu, 0.), 4.) * .45;
  c += sun * (1. - smoke * .72);
  vec3 smokeCol = vec3(.025, .010, .009) + vec3(.55, .17, .04) * pow(max(mu, 0.), 3.) * .5;
  c = mix(c, smokeCol, smoke * .78 * smoothstep(-.05, .12, rd.y));
  return c;
}

vec3 embers(vec3 rd){
  vec3 col = vec3(0.);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float dist = 5. + fi * fi * 4.;
    vec3 p = rd * dist;
    p.y -= uTime * (1.6 + fi * .4);
    p.x += sin(uTime * .5 + fi * 2.) * 1.2;
    float c = 1.1 + fi * .7;
    vec3 q = p / c, id = floor(q), f = fract(q) - .5;
    float h = hash31(id + fi * 3.1);
    if(h < .22){
      vec3 o = (hash33(id) - .5) * .6;
      float d = length((f - o) * c);
      float sz = .02 + .003 * dist;
      col += vec3(1., .42, .08) * exp(-d * d / (sz * sz)) * (.5 + 1.5 * hash31(id + 5.)) * exp(-dist * .02);
    }
  }
  return col;
}

vec3 render(vec3 rd, vec2 fc){
  float hz = (noise3(vec3(rd.xy * 45., uTime * 1.2)) - .5) * .0022 * smoothstep(.35, 0., abs(rd.y));
  rd = normalize(rd + vec3(hz * .6, hz, 0.));
  vec3 ro = vec3(0., 2.2, 0.);
  vec3 col;
  if(rd.y < -.0008){
    float t = -ro.y / rd.y;
    vec3 p = ro + rd * t;
    col = lavaSurface(p.xz);
    float fog = 1. - exp(-t * .015);
    col = mix(col, skyc(normalize(vec3(rd.x, .03, rd.z))) * .85, fog);
  } else {
    col = skyc(rd);
  }
  col += embers(rd);
  return col * 1.1;
}
`
};
