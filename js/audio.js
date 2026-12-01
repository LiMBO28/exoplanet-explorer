// Optional generative ambient sound (Web Audio). Off by default; starts only after the user presses "Sound".
const PROFILES = {
  variable:  { noise: ['lowpass', 260, .7, .16], drone: [[55, .05], [82.5, .03]], pulse: 3.4 },
  blackhole: { noise: ['lowpass', 120, .8, .30], drone: [[32, .09], [48.2, .04]], wob: .05 },
  gasgiant:  { noise: ['bandpass', 420, .5, .30], drone: [[70, .03]], wob: .09 },
  europa:    { noise: ['lowpass', 180, .9, .20], drone: [[46, .06], [69, .03]], wob: .03 },
  eyeball:   { noise: ['bandpass', 520, .4, .16], drone: [[110, .015]], wob: .06 },
  hotjupiter:{ noise: ['highpass', 1500, .6, .09], drone: [[90, .02]], wob: .12 },
  lava:      { noise: ['lowpass', 220, .7, .34], drone: [[40, .07]], wob: .08 },
  binary:    { noise: ['bandpass', 380, .4, .12], drone: [[98, .012]], wob: .05 },
  rogue:     { noise: ['lowpass', 90, .7, .08], drone: [[36, .03]], wob: .02 },
  pulsar:    { noise: ['lowpass', 150, .7, .10], drone: [[48, .04]], click: 5.2 }
};

export class Ambient {
  constructor() { this.ctx = null; this.nodes = []; this.timer = null; this.on = false; }

  _ctx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 4, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
      this.noise = buf;
    }
    return this.ctx;
  }

  start(shaderId) {
    const ctx = this._ctx(); if (!ctx) return;
    this.stop(true);
    ctx.resume();
    const p = PROFILES[shaderId]; if (!p) return;
    this.on = true;
    const n = ctx.createBufferSource(); n.buffer = this.noise; n.loop = true;
    const f = ctx.createBiquadFilter(); f.type = p.noise[0]; f.frequency.value = p.noise[1]; f.Q.value = p.noise[2];
    const g = ctx.createGain(); g.gain.value = p.noise[3];
    n.connect(f); f.connect(g); g.connect(this.master); n.start();
    this.nodes.push(n, f, g);
    if (p.wob) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = p.wob; lg.gain.value = p.noise[1] * .5;
      l.connect(lg); lg.connect(f.frequency); l.start(); this.nodes.push(l, lg);
    }
    for (const [hz, amp] of p.drone) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine'; o.frequency.value = hz; og.gain.value = amp;
      if (p.pulse) {                       // drone breathes with the pulsating star
        const l = ctx.createOscillator(), lg = ctx.createGain();
        l.frequency.value = 1 / p.pulse; lg.gain.value = amp * .9;
        l.connect(lg); lg.connect(og.gain); l.start(); this.nodes.push(l, lg);
      }
      o.connect(og); og.connect(this.master); o.start(); this.nodes.push(o, og);
    }
    if (p.click) {                         // soft tick each time a pulsar beam would sweep past
      this.timer = setInterval(() => {
        const t = ctx.currentTime, o = ctx.createOscillator(), og = ctx.createGain();
        o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(60, t + .35);
        og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(.12, t + .02); og.gain.exponentialRampToValueAtTime(.0001, t + .5);
        o.connect(og); og.connect(this.master); o.start(t); o.stop(t + .6);
      }, p.click * 1000);
    }
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(.55, ctx.currentTime, .8);
  }

  stop(quick) {
    clearInterval(this.timer); this.timer = null;
    if (!this.ctx) { this.on = false; return; }
    const nodes = this.nodes; this.nodes = [];
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, quick ? .02 : .3);
    setTimeout(() => nodes.forEach(n => { try { n.stop && n.stop(); n.disconnect(); } catch (e) { /* already stopped */ } }), quick ? 60 : 1200);
    this.on = false;
  }
}
