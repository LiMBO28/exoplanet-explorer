// Descending through a gas giant's cloud decks (modelled on Jupiter and the Galileo probe's 1995 dive).
// uTour drives depth: from above the clouds, down past the 1-bar level to ~22 bar.
export default {
  terrain: false,
  code: `
float camDepth(){ return mix(-48., 150., smoothstep(0., 1., uTour)); }   // km below the 1-bar level

float dens(vec3 p){
  float d = -p.y;
  float layer = sin(p.y * .05) * 18. + p.y * .12;
  vec3 q = p; q.x += uTime * (5. + layer * .22);
  float warp = fbm3l(vec3(q.x * .02, q.y * .03, q.z * .02) + vec3(0., uTime * .01, 0.));
  float n = fbm3(vec3(q.x * .034 + warp * 2.4, q.y * .105, q.z * .034 - warp));
  float bands = pow(.5 + .5 * sin(p.y * .13 + warp * 5.), 1.6);
  float cover = n * .8 + bands * .32;
  float cloud = smoothstep(.72, 1.0, cover) * smoothstep(-32., -14., d);
  return cloud;
}
// something enormous drifting through the cloud: a dense dark body ~300 m long with a slow, swimming undulation
float bodyDens(vec3 p){
  float cx = -140. + mod(uTime * 2.2, 420.);
  vec3 b = p - vec3(cx, -camDepth() - 6. + 4. * sin(uTime * .3), -70. + 10. * sin(uTime * .17));
  if(abs(b.x) > 60. || abs(b.y) > 16. || abs(b.z) > 18.) return 0.;
  b.y += 3. * sin(b.x * .05 - uTime * .9);
  b.z += 4. * sin(b.x * .04 - uTime * .7);
  vec3 e = vec3(b.x / 48., b.y / 7., b.z / 9.);
  return smoothstep(1.0, .75, length(e)) * (.6 + .4 * fbm3l(p * .12)) * 2.5;
}
vec3 cloudCol(float d){
  vec3 c = mix(vec3(.93, .88, .78), vec3(.64, .38, .19), smoothstep(-10., 35., d));
  c = mix(c, vec3(.45, .54, .66), smoothstep(45., 80., d));
  c = mix(c, vec3(.30, .10, .05), smoothstep(100., 150., d));
  return c;
}
vec3 emis(float d){ return vec3(.9, .28, .07) * smoothstep(60., 175., d) * .20; }

vec3 flashLight(vec3 p, float camY){
  vec3 L = vec3(0.);
  for(int k = 0; k < 3; k++){
    float per = 6.5 + float(k) * 3.1, off = float(k) * .37;
    float x = uTime / per + off, e = floor(x), f = fract(x) * per;
    float on = step(.42, hash11(e * 7.13 + float(k) * 3.7));
    float env = on * exp(-f * 3.6) * (1. - exp(-f * 40.));
    float ang = hash11(e * 1.7 + float(k)) * TAU, rr = 30. + hash11(e * 3.1 + float(k)) * 70.;
    vec3 fp = vec3(cos(ang) * rr, camY - 10. + hash11(e * 5.9) * 25., sin(ang) * rr);
    vec3 dl = p - fp;
    L += vec3(.75, .85, 1.) * env * (2600. / (700. + dot(dl, dl)));
  }
  return L * mix(.5, 1., uFlash);
}

vec3 render(vec3 rd, vec2 fc){
  float depthCam = camDepth();
  float camY = -depthCam;
  vec3 ro = vec3(0., camY, 0.);
  vec3 lightDir = normalize(vec3(.25, 1., .15));
  float t = hash21(fc + fract(uTime)) * 1.5;
  vec3 col = vec3(0.);
  float trans = 1.;
  for(int i = 0; i < 64; i++){
    vec3 p = ro + rd * t;
    float d = -p.y;
    float stp = clamp(t * .06, 1.2, 7.);
    float dn = dens(p);
    float bd = bodyDens(p);
    float sig = dn * .42 + bd * .6 + .0011 * smoothstep(-40., 25., d);
    float sh = 1.;
    if(dn > .02) sh = exp(-dens(p + lightDir * 9.) * 2.4);
    float sunAtt = exp(-max(d, 0.) * .017);
    vec3 cc = cloudCol(d);
    vec3 flash = flashLight(p, camY);
    vec3 lit = cc * (vec3(1., .93, .8) * sunAtt * (.12 + .95 * sh) * 1.2 + flash * 1.4 + .012) + emis(d);
    // the body is almost black, with a faint row of lights along its flank
    float bodyFrac = bd / max(dn * .42 + bd * .6, 1e-4) * step(.01, bd);
    float lights = pow(.5 + .5 * sin(p.x * .9 + uTime * 2.), 40.) * step(.02, bd) * .6;
    lit = mix(lit, vec3(.004, .003, .005) + vec3(.6, .9, 1.) * lights, bodyFrac * .92);
    float a = 1. - exp(-sig * stp);
    col += trans * a * lit;
    trans *= 1. - a;
    if(trans < .01) break;
    t += stp;
    if(t > 280.) break;
  }
  vec3 up = vec3(0.);
  float above = 1. - smoothstep(-46., -4., depthCam);
  vec3 haze = cloudCol(depthCam) * .11 * exp(-max(depthCam, 0.) * .017) + emis(depthCam) * .8;
  vec3 sky = mix(vec3(.018, .022, .05), vec3(.07, .08, .13), pow(1. - abs(rd.y), 3.)) * (1. - rd.y * .3);
  sky += stars(rd, .3) * smoothstep(0., .3, rd.y) * above;
  sky = mix(haze, sky, above);
  col += trans * sky;
  return col * 1.35;
}
`
};
