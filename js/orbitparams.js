// Per-world parameters for the "seen from orbit" shader (js/shaders/orbit.js).
const L = (x, y, z) => { const m = Math.hypot(x, y, z); return [x / m, y / m, z / m]; };

export const ORBIT = {
  'proxima-b':      { uType: 0, uColA: [.02, .08, .16], uColB: [.26, .20, .14], uGlow: [0, 0, 0], uAtmo: [.9, .35, .15], uLight: L(-.9, .1, .4), uLightCol: [1, .5, .25], uSize: 1 },
  'hd189733b':      { uType: 3, uColA: [.01, .03, .22], uColB: [.06, .14, .55], uGlow: [1, .45, .2], uAtmo: [.25, .4, 1], uLight: L(.7, .3, .65), uLightCol: [1, .7, .45], uSize: 1.3 },
  '55cnc-e':        { uType: 1, uColA: [.03, .025, .025], uColB: [.09, .06, .05], uGlow: [1, .35, .06], uAtmo: [.8, .25, .08], uLight: L(.5, .2, .85), uLightCol: [1, .7, .4], uSize: 1 },
  'kepler16':       { uType: 2, uColA: [.62, .56, .46], uColB: [.86, .80, .68], uGlow: [.95, .75, .55], uAtmo: [.9, .75, .6], uLight: L(.6, .25, .75), uLightCol: [1, .72, .45], uSize: 1.25 },
  'rogue':          { uType: 5, uColA: [.05, .05, .06], uColB: [.10, .10, .12], uGlow: [1, .35, .08], uAtmo: [.08, .1, .18], uLight: L(.3, .8, .5), uLightCol: [.12, .14, .2], uSize: 1 },
  'pulsar':         { uType: 5, uColA: [.04, .045, .06], uColB: [.09, .10, .12], uGlow: [.4, .7, 1], uAtmo: [.3, .6, 1], uLight: L(-.5, .4, .77), uLightCol: [.6, .75, 1], uSize: 1 },
  'jupiter':        { uType: 2, uColA: [.55, .40, .28], uColB: [.88, .82, .70], uGlow: [.75, .35, .22], uAtmo: [.8, .7, .55], uLight: L(.6, .2, .78), uLightCol: [1, .95, .85], uSize: 1.35 },
  'europa':         { uType: 4, uColA: [.72, .72, .70], uColB: [.60, .55, .48], uGlow: [.55, .30, .18], uAtmo: [.4, .5, .6], uLight: L(.6, .3, .74), uLightCol: [1, .95, .85], uSize: .9 },
  'gargantua-like': { uType: 5, uColA: [.05, .04, .04], uColB: [.12, .09, .07], uGlow: [1, .4, .1], uAtmo: [.9, .45, .15], uLight: L(.2, .2, .96), uLightCol: [1, .6, .3], uSize: 1 },
  'rrlyr-world':    { uType: 0, uColA: [.25, .14, .08], uColB: [.45, .34, .22], uGlow: [0, 0, 0], uAtmo: [.9, .8, .7], uLight: L(.5, .4, .77), uLightCol: [1, .9, .8], uSize: 1 }
};
