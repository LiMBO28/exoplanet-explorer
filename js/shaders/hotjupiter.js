// HD 189733 b, from inside the storm: you hang in a dark blue atmosphere of silicate cloud and haze, wind-sheared into
// long streaks, with banks of fog on every side, the huge star burning through a gap, and glass rain hurled sideways.
export default {
  terrain: false,
  code: `
vec3 starDir(){ return normalize(vec3(.30, .30, -.90)); }

// bands of cloud stacked in height, each sheared along +x at a different speed
float cloud(vec3 p, int octaves){
  float y = p.y;
  float deck1 = exp(-pow((y + 20.) * .075, 2.));
  float deck2 = exp(-pow((y - 34.) * .060, 2.)) * .8;
  float deck3 = exp(-pow((y + 52.) * .05, 2.));
  float lay = max(max(deck1, deck2), deck3);
  float spd = 11. + 5. * sin(y * .07);
  vec3 q = vec3(p.x * .016 - uTime * spd * .016, y * .085, p.z * .05);
  float w = fbm3l(q * .7 + vec3(0., uTime * .01, 0.));
  float n = octaves > 3 ? fbm3(q + w * 1.4) : fbm3l(q + w * 1.4);
  float streak = fbm3l(vec3(p.x * .004 - uTime * .14, y * .30, p.z * .24));
  float d = n * .72 + streak * .45;
  return smoothstep(.46, .92, d) * lay;
}

vec3 skyColour(vec3 rd){
  vec3 sd = starDir();
  float mu = max(dot(rd, sd), 0.);
  float h = clamp(rd.y, -.2, 1.);
  vec3 c = mix(vec3(.28, .09, .06), vec3(.004, .006, .04), pow(clamp(h, 0., 1.), .34));
  c += vec3(1., .5, .2) * (pow(mu, 6.) * .14 + pow(mu, 100.) * 1.2);
  float ang = acos(clamp(dot(rd, sd), -1., 1.)), rad = .11;
  vec3 limb = mix(vec3(1., .5, .2), vec3(1., .85, .6), smoothstep(rad, 0., ang));
  c += limb * smoothstep(rad, rad * .97, ang) * 3.0;
  c += stars(rd, .22) * smoothstep(.3, .9, h) * .5;
  return c;
}

// glass streaks blown sideways along +x
vec3 glassRain(vec3 rd, float tEnd){
  vec3 sd = starDir();
  float facing = max(dot(rd, sd), 0.);
  vec3 col = vec3(0.);
  for(int i = 0; i < 9; i++){
    float fi = float(i);
    float dist = 2.5 + fi * fi * 1.5;
    if(dist > tEnd) break;
    vec3 p = rd * dist;
    p.x += uTime * (42. + fi * 5.);
    float c = .42 + fi * .30, cx = 3.5;
    vec3 q = vec3(p.x / (c * cx), p.y / c, p.z / c);
    vec3 id = floor(q), f = fract(q) - .5;
    float h = hash31(id + fi * 7.7);
    if(h < .2){
      vec3 o = (hash33(id + 2.) - .5) * .6;
      float dx = (f.x - o.x) * c * cx, dy = (f.y - o.y) * c, dz = (f.z - o.z) * c;
      float len = .9 + dist * .10, w = .0016 * dist + .005;
      float streak = exp(-(dy * dy + dz * dz) / (w * w)) * smoothstep(len, len * .2, abs(dx));
      float glint = .3 + .7 * pow(.5 + .5 * sin(h * 80. + fi), 2.);
      col += mix(vec3(.6, .78, 1.), vec3(1., .82, .55), facing * facing) * streak * glint * (.7 + 2.2 * facing) * (1.5 - .12 * fi) * exp(-dist * .007);
    }
  }
  return col;
}

vec3 render(vec3 rd, vec2 fc){
  vec3 sd = starDir();
  vec3 ro = vec3(0., 0., 0.);
  float tmax = 260.;
  float jit = hash21(fc + fract(uTime));
  vec3 vol = vec3(0.);
  float tr = 1.;
  float t = jit * 2.;
  float facing = max(dot(rd, sd), 0.);
  for(int i = 0; i < 64; i++){
    vec3 p = ro + rd * t;
    float stp = clamp(t * .07, 1.4, 9.);
    float d = cloud(p, t < 60. ? 4 : 3);
    // thin silicate haze everywhere, thicker toward the bottom of the atmosphere
    float haze = .0030 * (1. + .8 * smoothstep(10., -40., p.y));
    float sig = d * .20 + haze;
    if(sig > .0004){
      float sh = 1.;
      if(d > .04) sh = exp(-cloud(p + sd * 12., 3) * 2.2);
      float fwd = pow(facing, 5.) * 1.4;                                           // forward-scatter glow when looking toward the star
      vec3 cloudCol = mix(vec3(.003, .008, .05), vec3(.05, .13, .46), clamp(sh * sh, 0., 1.)) * (.4 + .9 * max(sd.y + .35, 0.));
      cloudCol += vec3(1., .5, .22) * fwd * sh * .18;                              // star-lit warm rims
      vec3 hazeCol = vec3(.16, .06, .05) * (.03 + .32 * pow(facing, 3.)) + vec3(.003, .006, .028);
      vec3 emit = (cloudCol * d * .20 + hazeCol * haze) ;
      float a = 1. - exp(-sig * stp);
      vol += tr * (emit / max(sig, 1e-4)) * a;
      tr *= 1. - a;
    }
    if(tr < .01) break;
    t += stp;
    if(t > tmax) break;
  }
  vec3 col = skyColour(rd) * tr + vol;
  col += glassRain(rd, 1e9) * (.4 + .6 * tr);
  col = pow(max(col, 0.), vec3(1.28)) * .8;      // deepen the shadows so the storm feels heavy and dark
  return col;
}
`
};
