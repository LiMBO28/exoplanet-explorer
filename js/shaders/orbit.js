// A planet seen from orbit. One shader for every world: uType picks the surface model, the colour uniforms tint it.
// uTour (0..1) flies the camera from a distant orbit down to the cloud tops - used for the descent into each world.
//
// uType: 0 rocky eyeball (ocean day side, ice night side)  1 lava world  2 banded gas giant  3 hot Jupiter
//        4 cracked ice moon  5 dark rock (rogue / irradiated)
export default {
  terrain: false,
  uniforms: { uType: 0, uColA: [0, 0, 0], uColB: [0, 0, 0], uGlow: [0, 0, 0], uAtmo: [0, 0, 0], uLight: [1, 0, 0], uLightCol: [1, 1, 1], uSize: 1 },
  code: `
uniform float uType;
uniform vec3 uColA, uColB, uGlow, uAtmo, uLight, uLightCol;
uniform float uSize;

vec3 toSphere(vec3 n, float t){
  // longitude drifts with time so the planet turns
  float a = t * .04;
  float c = cos(a), s = sin(a);
  return vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
}

vec3 surface(vec3 n, vec3 ld, float t, out float emissive){
  emissive = 0.;
  vec3 q = toSphere(n, t);
  float lat = q.y;
  float f = fbm3(q * 3.2);
  float g = fbm3(q * 7.5 + 11.);
  int T = int(uType + .5);
  if(T == 0){                       // eyeball: ocean under the star, ice away from it, storm band at the terminator
    float day = dot(q, normalize(toSphere(ld, t)));
    float ocean = smoothstep(.05, .35, day);
    float ice = smoothstep(.1, -.25, day);
    vec3 land = mix(uColB, uColA * .6, smoothstep(.45, .65, f));
    vec3 c = mix(land, uColA, ocean * smoothstep(.5, .4, f));
    c = mix(c, vec3(.82, .86, .92) * (.7 + .3 * g), ice);
    float cloud = smoothstep(.55, .8, fbm3(q * 4.5 + vec3(t * .02, 0., 0.))) * smoothstep(-.2, .3, day);
    return mix(c, vec3(.9), cloud * .8);
  }
  if(T == 1){                       // lava: dark plates, glowing veins, a few lakes, brighter on the night side where the glow shows
    float cr = 1. - abs(fbm3(q * 7.) * 2. - 1.);
    float crack = smoothstep(.90, .985, cr);
    float lake = smoothstep(.74, .80, f);
    emissive = (crack * .7 + lake * .9) * (.5 + .5 * g);
    return mix(uColA, uColB, smoothstep(.4, .6, g)) * (1. - emissive);
  }
  if(T == 2){                       // banded gas giant
    float warp = fbm3(q * 2.5) * .35;
    float band = .5 + .5 * sin((lat + warp) * 18. + sin((lat + warp) * 7.) * .8);
    vec3 c = mix(uColA, uColB, band);
    float storm = smoothstep(.72, .9, fbm3(vec3(q.x * 3., q.y * 9., q.z * 3.) + 5.));
    c = mix(c, uGlow, storm * .6);
    return c * (.75 + .5 * g);
  }
  if(T == 3){                       // hot Jupiter: deep blue, streaked, hot bright hemisphere under the star
    float warp = fbm3(q * 2.) * .3;
    float band = .5 + .5 * sin((lat + warp) * 11.);
    vec3 c = mix(uColA, uColB, band * .6 + g * .3);
    float day = dot(q, normalize(toSphere(ld, t)));
    emissive = smoothstep(.35, 1., day) * .35 * (.6 + .4 * g);
    return c;
  }
  if(T == 4){                       // cracked ice moon
    float line = 1. - abs(fbm3(q * 4.) * 2. - 1.);
    float crack = smoothstep(.8, .97, line);
    vec3 c = mix(uColA, uColB, smoothstep(.4, .7, f)) * (.75 + .35 * g);
    return mix(c, uGlow, crack * .9);
  }
  // dark rock
  float crack = smoothstep(.86, .98, 1. - abs(fbm3(q * 5.) * 2. - 1.));
  emissive = crack * .5 * smoothstep(.5, .7, fbm3(q * 1.5 + 3.));
  return mix(uColA, uColB, smoothstep(.45, .6, g)) * (.6 + .5 * f);
}

vec3 render(vec3 rd, vec2 fc){
  float R = uSize;
  // camera approach: far orbit -> skimming the cloud tops
  float k = smoothstep(0., 1., uTour);
  float dist = mix(R * 3.8, R * 1.62, k);
  vec3 ro = vec3(R * .25 * (1. - k * .5), R * .22 * (1. - k), dist);
  vec3 ld = normalize(uLight);

  vec3 col = stars(rd, .55) * 1.2 + milkyway(rd) * .5;

  // sphere intersection
  float b = dot(ro, rd), c = dot(ro, ro) - R * R;
  float h = b * b - c;
  float glowR = R * (1.06 + .04 * (1. - k));
  float hb = b * b - (dot(ro, ro) - glowR * glowR);
  if(h > 0.){
    float t = -b - sqrt(h);
    vec3 p = ro + rd * t;
    vec3 n = normalize(p);
    float em;
    vec3 alb = surface(n, ld, uTime, em);
    float dif = max(dot(n, ld), 0.);
    float term = smoothstep(-.05, .25, dot(n, ld));
    float rim = pow(1. - max(dot(n, -rd), 0.), 3.5);
    vec3 lit = alb * (uLightCol * dif * 1.4 + vec3(.004, .006, .012));
    lit += uGlow * em * (.9 + 1.6 * (1. - term));
    lit += uAtmo * rim * (.3 + 1.2 * term);
    // close up, haze layers roll under the camera
    float near = smoothstep(.86, 1., k);
    float haze = fbm3(p * 3. / R + vec3(uTime * .05, 0., 0.));
    lit = mix(lit, uAtmo * (.4 + .6 * term) * (.5 + haze), near * smoothstep(.3, .9, haze) * .45);
    col = lit;
  } else if(hb > 0.){
    // atmosphere limb glow outside the disk
    float t = -b - sqrt(hb);
    vec3 p = ro + rd * t;
    vec3 n = normalize(p);
    float term = smoothstep(-.3, .3, dot(n, ld));
    float edge = 1. - (length(p) - R) / (glowR - R);
    col += uAtmo * pow(clamp(edge, 0., 1.), 2.5) * (.15 + 1.2 * term);
  }
  // bright star in frame
  float ang = acos(clamp(dot(rd, ld), -1., 1.));
  col += uLightCol * (smoothstep(.03, .02, ang) * 6. + exp(-ang * 12.) * .25);
  return col;
}
`
};
