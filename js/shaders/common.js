// Shared GLSL for every world. A world supplies `vec3 render(vec3 rd, vec2 fc)` that returns linear HDR colour.
// Final source = HEAD + (optional TERRAIN) + world code + MAIN.

export const VERT = `#version 300 es
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec2  uRes;
uniform float uTime;
uniform vec2  uLook;   // yaw, pitch (radians)
uniform float uFov;    // vertical field of view (radians)
uniform float uTour;   // 0..1 progress through the guided tour
uniform float uFlash;  // 1 = full flicker/flash strength, lower = "reduce flashing"
out vec4 fragColor;
#define PI 3.14159265359
#define TAU 6.28318530718

float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash31(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3  hash33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
vec2  hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }

float noise2(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
const mat2 M2 = mat2(.8, .6, -.6, .8);
float fbm2(vec2 p){ float a = .5, s = 0.; for(int i = 0; i < 5; i++){ s += a * noise2(p); p = M2 * p * 2.02; a *= .5; } return s; }
float fbm2l(vec2 p){ float a = .5, s = 0.; for(int i = 0; i < 3; i++){ s += a * noise2(p); p = M2 * p * 2.02; a *= .5; } return s; }
float fbm3(vec3 p){ float a = .5, s = 0.; for(int i = 0; i < 5; i++){ s += a * noise3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s; }
float fbm3l(vec3 p){ float a = .5, s = 0.; for(int i = 0; i < 3; i++){ s += a * noise3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s; }

// ---- ground detail shared by every surface world --------------------------------------------------------------------
// Boulders: faceted lumps, at most one per cell and kept wholly inside it, so a lookup touches a single cell (the cost
// that matters, since this runs on every ray-march step near the ground). The grid is rotated 30 degrees and the
// centres jittered so the layout does not read as a grid. size = largest radius; keep 1.25 * size < 0.5 * cell.
float boulderField(vec2 p, float cell, float size, float dens, out float rid){
  rid = 0.;
  p = mat2(.866, .5, -.5, .866) * p;
  vec2 c = floor(p / cell);
  if(hash21(c + .71) > dens) return 0.;
  vec3 hc = hash33(vec3(c, 3.17));
  float r = size * (.45 + .55 * hc.x * hc.x);
  float j = max(.5 - 1.25 * r / cell, 0.);                         // how far the centre may wander and stay inside
  vec2 d = p - (c + .5 + (hash22(c) - .5) * 2. * j) * cell;
  float d2 = dot(d, d);
  if(d2 > r * r * 1.6) return 0.;                                   // cheap reject before the facet test
  // angular footprint: three faces at random rotation + a round bound, like a fractured stone
  float a = hc.y * 6.2831;
  vec2 e0 = vec2(cos(a), sin(a));
  vec2 e1 = vec2(-.5 * e0.x - .866 * e0.y, .866 * e0.x - .5 * e0.y);     // rotated 120 degrees
  vec2 e2 = vec2(-.5 * e0.x + .866 * e0.y, -.866 * e0.x - .5 * e0.y);    // rotated 240 degrees
  vec3 sk = .8 + .4 * hash33(vec3(c, 7.7));
  float q = max(sqrt(d2) / r * .8, max(dot(d, e0) / sk.x, max(dot(d, e1) / sk.y, dot(d, e2) / sk.z)) / r);
  if(q >= 1.) return 0.;
  float b = r * (.45 + .35 * hc.z) * pow(1. - q, .55);
  b *= .85 + .3 * noise2(d * 3.1 / size + c * 7.);                 // chipped surface
  rid = .1 + .9 * hash21(c + 13.);
  return b;
}
// Boulders near the viewer (the camera stands at x=z=0), never right underfoot. Only big rocks are real geometry;
// small stones are shaded in by pebbles() so they cost almost nothing.
float rockScatter(vec2 p, float amount, out float rid){
  rid = 0.;
  float r = length(p);
  if(amount <= 0. || r > 36.) return 0.;
  return boulderField(p, 5.4, 1.6, .5, rid) * smoothstep(36., 24., r) * smoothstep(1.8, 3.6, r) * amount;
}
float rockScatterLow(vec2 p, float amount){ float rid; return rockScatter(p, amount, rid); }
// Grit and pebbles (shading only): x = stone mask, y = per-stone id, z = dome height for bump. Sparse and irregular.
vec3 pebbles(vec2 p){
  vec2 q0 = p - .5;
  vec2 g = floor(q0);
  float best = 9., id = 0.;
  for(int j = 0; j <= 1; j++){            // stones are smaller than half a cell, so a 2x2 block is enough
    for(int i = 0; i <= 1; i++){
      vec2 c = g + vec2(float(i), float(j));
      if(hash21(c + 2.9) > .38) continue;
      vec2 d = c + hash22(c) - (q0 + .5);
      float rad = .07 + .2 * pow(hash21(c + 4.), 2.);
      float a = hash21(c + 6.6) * 6.2831;
      d = vec2(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y) * vec2(1., 1.2 + .7 * hash21(c + 1.3));
      float v = length(d) / rad * (.85 + .3 * noise2(d * 9. + c));
      if(v < best){ best = v; id = hash21(c + 8.); }
    }
  }
  return vec3(smoothstep(1., .8, best), id, sqrt(max(1. - best * best, 0.)));
}

// Blackbody-ish colour (linear), T in kelvin
vec3 blackbody(float T){
  T = clamp(T, 1000., 40000.) / 100.;
  vec3 c;
  c.r = T <= 66. ? 1. : clamp(1.292936 * pow(T - 60., -.1332047), 0., 1.);
  c.g = T <= 66. ? clamp(.39008157 * log(T) - .63184144, 0., 1.) : clamp(1.129890861 * pow(T - 60., -.0755148492), 0., 1.);
  c.b = T >= 66. ? 1. : (T <= 19. ? 0. : clamp(.54320679 * log(T - 10.) - 1.19625409, 0., 1.));
  return pow(c, vec3(2.2));
}

// Camera: yaw turns right, pitch looks up. Forward at (0,0) is -Z.
mat3 camMat(){
  float cy = cos(uLook.x), sy = sin(uLook.x), cp = cos(uLook.y), sp = sin(uLook.y);
  mat3 ry = mat3(cy, 0., sy,  0., 1., 0.,  -sy, 0., cy);
  mat3 rx = mat3(1., 0., 0.,  0., cp, sp,  0., -sp, cp);
  return ry * rx;
}
vec3 getRay(vec2 fc){
  vec2 p = (2. * fc - uRes) / uRes.y;
  float f = 1. / tan(.5 * uFov);
  return normalize(camMat() * normalize(vec3(p, -f)));
}

// Point stars (3 shells of different density) on the unit sphere
vec3 stars(vec3 rd, float dens){
  vec3 col = vec3(0.);
  for(int i = 0; i < 3; i++){
    float sc = 46. * pow(2.1, float(i));
    vec3 p = rd * sc, id = floor(p), f = fract(p) - .5;
    float h = hash31(id + float(i) * 13.7);
    if(h < dens){
      vec3 o = (hash33(id + 7.1) - .5) * .56;
      float d = length(f - o);
      float b = pow(hash31(id + 3.3), 3.) * 1.6 + .08;
      vec3 tint = mix(vec3(1., .78, .55), vec3(.65, .78, 1.), hash31(id + 9.9));
      float tw = .85 + .15 * sin(uTime * (1. + 3. * hash31(id)) + h * 40.);
      col += tint * b * tw * exp(-d * d * (900. / (1. + float(i))));
    }
  }
  return col;
}

// Band of the Milky Way and dust lanes
vec3 milkyway(vec3 rd){
  vec3 n = normalize(vec3(.35, .8, .45));
  float lat = dot(rd, n);
  float band = exp(-lat * lat * 16.);
  float cloud = fbm3(rd * 6. + 3.);
  float dust = fbm3(rd * 3. + 11.);
  vec3 core = normalize(vec3(-.6, .1, -.7));
  float bulge = pow(max(dot(rd, core), 0.), 6.);
  vec3 col = mix(vec3(.55, .6, .8), vec3(.95, .75, .5), bulge) * band * (.25 + 1.1 * cloud);
  col *= 1. - .75 * smoothstep(.48, .66, dust) * band;
  col += vec3(.9, .7, .5) * bulge * band * .6;
  return col * .55;
}

vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }

// Pairs of pale eyes in the dark that face you, blink on their own schedule, and fade in and out of view.
// dens = fraction of direction cells that hold a pair; tint = eye colour; horizonOnly keeps them near the ground.
vec3 eyesInDark(vec3 rd, float tEnd, float dens, vec3 tint, bool horizonOnly){
  vec3 col = vec3(0.);
  vec3 g = rd * 5.;
  vec3 id = floor(g), fr = fract(g) - .5;
  for(int k = 0; k < 3; k++){
    vec3 cell = id;
    if(k == 1) cell = id + vec3(sign(fr.x), 0., 0.);
    if(k == 2) cell = id + vec3(0., 0., sign(fr.z));
    float h = hash31(cell + 91.7);
    if(h >= dens) continue;
    vec3 ctr = normalize((cell + .2 + .6 * hash33(cell + 3.3)) / 5.);
    if(horizonOnly && (ctr.y < -.12 || ctr.y > .10)) continue;
    float dist = 24. + 40. * hash31(cell + 5.5);
    if(dist > tEnd) continue;
    vec3 rt = normalize(cross(vec3(0., 1., 0.), ctr));
    float sep = .010 + .006 * hash31(cell + 8.8);
    float rad = .0045 + .002 * hash31(cell + 2.2);
    vec3 e1 = normalize(ctr + rt * sep), e2 = normalize(ctr - rt * sep);
    float blink = smoothstep(.0, .03, abs(fract(uTime * (.12 + .1 * hash31(cell)) + hash31(cell + 1.)) - .5) - .035);
    float seen = smoothstep(.3, 1., .5 + .5 * sin(uTime * .15 + h * 60.));
    float a1 = acos(clamp(dot(rd, e1), -1., 1.)), a2 = acos(clamp(dot(rd, e2), -1., 1.));
    float glow = exp(-a1 * a1 / (rad * rad)) + exp(-a2 * a2 / (rad * rad));
    col += tint * glow * blink * seen * 1.6 * exp(-dist * .012);
  }
  return col;
}

vec3 post(vec3 c, vec2 fc){
  c = aces(c);
  // crush the shadows a little and pull colour out of the darks: everything feels colder and heavier
  float lum = dot(c, vec3(.3, .59, .11));
  c = mix(vec3(lum), c, .82 + .18 * smoothstep(0., .5, lum));
  c = pow(c, vec3(1. / 2.2));
  c = c * 1.06 - .03;
  vec2 uv = fc / uRes;
  float breathe = .95 + .05 * sin(uTime * .37);
  float vig = smoothstep(1.15, .20, length(uv - .5) * 1.35 * breathe);
  c *= mix(.22, 1., vig);
  float g = hash21(fc + fract(uTime) * 91.);
  c += (g - .5) * (.03 + .04 * (1. - vig));
  return clamp(c, 0., 1.);
}
`;

// Height-field helpers: the world defines `float H(vec2)` (full detail) and `float Hl(vec2)` (cheap, for shadows).
export const TERRAIN = `
float tmarch(vec3 ro, vec3 rd, float tmax){
  float t = .15, tp = t;
  for(int i = 0; i < 120; i++){
    vec3 p = ro + rd * t;
#ifdef HAS_ROCKS
    // step on the plain terrain while the ray is clearly above every possible boulder; add rocks only near the ground
    // (the extra 1.0 margin keeps the skip steps large, otherwise rays just above ROCK_MAX crawl)
    float d0 = p.y - Hb(p.xz);
    if(d0 > ROCK_MAX + 1.){ tp = t; t += (d0 - ROCK_MAX) * .55; if(t > tmax) break; continue; }
    float rid;
    float d = d0 - rockScatter(p.xz, ROCKS, rid);
#else
    float d = p.y - H(p.xz);
#endif
    if(d < .0008 * t || t > tmax) break;
    tp = t;
    t += d * .5;
  }
  // refine the hit with a few bisection steps so rock silhouettes stay crisp
  if(t < tmax){
    float a = tp, b = t;
    for(int i = 0; i < 4; i++){
      float m = .5 * (a + b);
      vec3 p = ro + rd * m;
      if(p.y - H(p.xz) > 0.) a = m; else b = m;
    }
    t = b;
  }
  return t;
}
vec3 tnormal(vec3 p, float t){
  float e = .003 + t * .0012;
#ifdef HAS_ROCKS
  // terrain gradient always; boulder gradient only where this point is on (or right next to) a boulder
  vec2 x = p.xz;
  vec2 g = vec2(Hb(x - vec2(e, 0.)) - Hb(x + vec2(e, 0.)), Hb(x - vec2(0., e)) - Hb(x + vec2(0., e)));
  float rid;
  if(rockScatter(x, ROCKS, rid) > 0.)
    g += vec2(rockScatter(x - vec2(e, 0.), ROCKS, rid) - rockScatter(x + vec2(e, 0.), ROCKS, rid),
              rockScatter(x - vec2(0., e), ROCKS, rid) - rockScatter(x + vec2(0., e), ROCKS, rid));
  return normalize(vec3(g.x, 2. * e, g.y));
#else
  return normalize(vec3(H(p.xz - vec2(e, 0.)) - H(p.xz + vec2(e, 0.)), 2. * e, H(p.xz - vec2(0., e)) - H(p.xz + vec2(0., e))));
#endif
}
float tshadow(vec3 p, vec3 ld){
#ifdef NO_SHADOW
  return 1.;
#endif
  float res = 1., t = .08;
  for(int i = 0; i < 36; i++){
    vec3 q = p + ld * t;
#ifdef HAS_ROCKS
    float hb = q.y - Hbl(q.xz);
    float h = (hb > ROCK_MAX || t > 8.) ? hb : hb - rockScatterLow(q.xz, ROCKS);   // boulder shadows only up close
#else
    float h = q.y - Hl(q.xz);
#endif
    res = min(res, 9. * h / t);
    t += clamp(h, .05, 1.2);
    if(res < .005 || t > 40.) break;
  }
  return clamp(res, 0., 1.);
}

// fine surface relief: grit, pebbles and weathering, applied to the normal and fading with distance
float microH(vec2 q){
  vec3 pb = pebbles(q * 2.2);
  return fbm2l(q * 3.1) * .6 + pb.z * .22 + noise2(q * 14.) * .14;
}
vec3 bumpN(vec3 n, vec3 p, float t, float amt){
  float k = amt * exp(-t * .055);
  if(k < .002) return n;
  float e = .035;
  float b0 = microH(p.xz), bx = microH(p.xz + vec2(e, 0.)), bz = microH(p.xz + vec2(0., e));
  vec3 g = vec3(bx - b0, 0., bz - b0) / e;
  return normalize(n - (g - n * dot(g, n)) * k * .15);
}
// crevice occlusion from local curvature, including the foot of big boulders (Hl contains them). 5 cheap samples.
float cavity(vec3 p){
  float s = .7;
#ifdef HAS_ROCKS
  #define HC Hbl
#else
  #define HC Hl
#endif
  float h = HC(p.xz);
  float a1 = (HC(p.xz + vec2(s, 0.)) + HC(p.xz - vec2(s, 0.)) + HC(p.xz + vec2(0., s)) + HC(p.xz - vec2(0., s))) * .25;
  #undef HC
  return clamp(.66 + (h - a1) * 1.7, .2, 1.);
}
// layered rock: sedimentary strata on steep faces, mineral banding, fine speckle that fades with distance
vec3 rockMat(vec3 p, vec3 n, vec3 a, vec3 b, float t){
  float slope = 1. - n.y;
  float strata = .5 + .5 * sin(p.y * 7.5 + fbm2l(p.xz * .5) * 5.);
  float band = smoothstep(.3, .8, fbm2(p.xz * .35 + p.y * .25));
  vec3 c = mix(a, b, band);
  c *= mix(1., .62 + .55 * strata, smoothstep(.2, .55, slope));
  float speck = hash21(floor(p.xz * 36. + p.y * 11.));
  c *= mix(1., .82 + .36 * speck, exp(-t * .09));
  return c;
}

struct Ground { vec3 n; float ao; float rock; float rid; float peb; float pebId; float slope; };
// Everything a surface needs for close-up realism. rockAmt must match the rockScatter amount used inside H.
Ground groundDetail(vec3 p, float t, float rockAmt, float bumpAmt){
  Ground g;
  vec3 n0 = tnormal(p, t);
#ifdef NO_DETAIL
  g.n = n0; g.slope = 1. - n0.y; g.ao = 1.; g.rock = 0.; g.rid = 0.; g.peb = 0.; g.pebId = 0.;
  return g;
#endif
  g.rock = smoothstep(.0, .05, rockScatter(p.xz, rockAmt, g.rid));
  g.n = bumpN(n0, p, t, bumpAmt * (1. - .55 * g.rock));
  g.slope = 1. - n0.y;
  g.ao = cavity(p);
  vec3 pb = pebbles(p.xz * 2.2);
  g.peb = pb.x * exp(-t * .05);
  g.pebId = pb.y;
  return g;
}
// Soil with grit and stones, exposed rock on steep ground, boulders on top.
vec3 groundAlbedo(Ground g, vec3 p, float t, vec3 soil, vec3 rockA, vec3 rockB){
  vec3 rock = rockMat(p, g.n, rockA, rockB, t);
  vec3 c = soil * (.8 + .4 * fbm2l(p.xz * 1.7)) * (.92 + .16 * noise2(p.xz * 9.));
  c = mix(c, rock * (.65 + .6 * g.pebId), g.peb * .75);
  c = mix(c, rock, smoothstep(.26, .52, g.slope));
  c = mix(c, rockMat(p * 1.7 + g.rid * 40., g.n, rockA, rockB, t) * (.6 + .7 * g.rid), g.rock);
  return c;
}
`;

export const MAIN = `
void main(){
  vec3 rd = getRay(gl_FragCoord.xy);
  vec3 c = render(rd, gl_FragCoord.xy);
  fragColor = vec4(post(c, gl_FragCoord.xy), 1.);
}
`;

export function buildFragment(world) {
  return HEAD + (world.terrain ? TERRAIN_DECL(world) : '') + world.code + MAIN;
}

// The terrain helpers call H/Hl, so they have to come after the world's height functions.
// Worlds with terrain provide `height` GLSL. Two styles:
//  - `rocks: <amount>` set: height defines Hb (plain terrain) and Hbl (cheap plain terrain); H and Hl (with boulders)
//    are generated here, and the ray marcher only evaluates boulders close to the ground.
//  - otherwise height defines H and Hl directly.
function TERRAIN_DECL(world) {
  if (world.rocks === undefined) return world.height + TERRAIN;
  const amt = Number(world.rocks).toFixed(3);
  return `#define HAS_ROCKS
const float ROCKS = ${amt};
const float ROCK_MAX = ${(1.6 * 0.8 * 1.15 * Number(world.rocks) + 0.15).toFixed(3)};   // tallest possible boulder + margin
` + world.height + `
float H(vec2 p){ float rid; return Hb(p) + rockScatter(p, ROCKS, rid); }
float Hl(vec2 p){ return Hbl(p) + rockScatterLow(p, ROCKS); }
` + TERRAIN;
}
