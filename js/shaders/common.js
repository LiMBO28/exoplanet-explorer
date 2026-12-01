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
  float t = .15;
  for(int i = 0; i < 110; i++){
    vec3 p = ro + rd * t;
    float d = p.y - H(p.xz);
    if(d < .0012 * t || t > tmax) break;
    t += d * .55;
  }
  return t;
}
vec3 tnormal(vec3 p, float t){
  float e = .004 + t * .0014;
  return normalize(vec3(H(p.xz - vec2(e, 0.)) - H(p.xz + vec2(e, 0.)), 2. * e, H(p.xz - vec2(0., e)) - H(p.xz + vec2(0., e))));
}
float tshadow(vec3 p, vec3 ld){
  float res = 1., t = .08;
  for(int i = 0; i < 30; i++){
    vec3 q = p + ld * t;
    float h = q.y - Hl(q.xz);
    res = min(res, 9. * h / t);
    t += clamp(h, .06, 1.2);
    if(res < .005 || t > 40.) break;
  }
  return clamp(res, 0., 1.);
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
// Worlds with terrain provide `height` (GLSL defining H and Hl) separately from `code`.
function TERRAIN_DECL(world) {
  return world.height + TERRAIN;
}
