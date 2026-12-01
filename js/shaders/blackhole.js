// A planet in orbit around a (hypothetical, dormant-then-feeding) supermassive black hole.
// Light rays are bent with the Schwarzschild null-geodesic acceleration a = -1.5 * rs * h^2 * r / |r|^5.
export default {
  terrain: false,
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

  // standing on the planet: ground under the horizon
  float groundY = -1.6;
  vec3 ground = vec3(0.);
  bool isGround = rd.y < -.002;
  if(isGround){
    float tg = groundY / rd.y;
    vec3 gp = rd * tg;
    float rock = fbm2(gp.xz * .6) * .7 + fbm2(gp.xz * 3.) * .3;
    vec3 n = normalize(vec3((noise2(gp.xz * 1.7) - .5) * .5, 1., (noise2(gp.xz * 1.7 + 9.) - .5) * .5));
    float lightAmt = max(dot(n, bd) * .8 + .35, .05);
    vec3 warm = vec3(1., .5, .18);
    float haze = exp(-tg * .035);
    ground = vec3(.05, .04, .04) * (.6 + rock) * (warm * lightAmt * 2.6 + vec3(.02, .03, .06));
    ground *= haze;
    ground += warm * .05 * (1. - haze);
    // a little rim of light across the planet's curved horizon
    ground += warm * .35 * pow(1. - clamp(-rd.y * 22., 0., 1.), 3.) * max(dot(normalize(vec3(rd.x, 0., rd.z)), vec3(bd.x, 0., bd.z)) , 0.);
    return ground;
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
  return col;
}
`
};
