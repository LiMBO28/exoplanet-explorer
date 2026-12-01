// Procedural horror soundscape (Web Audio, no samples). Off by default; starts only when the user presses "Sound".
// Layers: a dissonant drone bed, howling wind with shifting vowel-like resonances, and randomly timed one-shot events
// (groans, creaks, thuds, sonar pings, whispers, distant wails, heartbeat, crackle) through a generated cave reverb.

// event: [type, minGapSeconds, maxGapSeconds, gain]
const PROFILES = {
  europa: {
    bed: ['lowpass', 140, .8, .22], drone: [[41, .07], [43.6, .06], [58.3, .03]], wobble: .03,
    wind: { amount: .05, gust: 14 },
    events: [['groan', 9, 18, .6], ['ping', 7, 14, .35], ['heartbeat', 20, 36, .6], ['whisper', 12, 24, .35], ['creak', 8, 16, .45], ['thud', 18, 32, .5]]
  },
  hotjupiter: {
    bed: ['bandpass', 600, .4, .12], drone: [[55, .035], [58.2, .03]], wobble: .08,
    wind: { amount: 1, gust: 3.2 },
    events: [['wail', 10, 20, .45], ['whisper', 6, 12, .45], ['shatter', 4, 9, .35], ['thud', 14, 26, .35]]
  },
  lava: {
    bed: ['lowpass', 170, .7, .38], drone: [[36, .09], [38.2, .07], [54, .03]], wobble: .06,
    wind: { amount: .8, gust: 4 },
    events: [['thud', 4, 9, .85], ['crackle', 2, 5, .6], ['groan', 12, 24, .5], ['wail', 16, 30, .3], ['whisper', 10, 20, .3]]
  },
  gasgiant: {
    bed: ['bandpass', 380, .5, .22], drone: [[48, .05], [50.9, .045]], wobble: .1,
    wind: { amount: .9, gust: 3.6 },
    events: [['thunder', 6, 13, .8], ['wail', 14, 26, .4], ['groan', 12, 22, .5], ['whisper', 9, 18, .3]]
  },
  eyeball: {
    bed: ['bandpass', 520, .4, .14], drone: [[65, .025], [69, .02]], wobble: .06,
    wind: { amount: .55, gust: 6 },
    events: [['wail', 12, 24, .3], ['whisper', 9, 18, .35], ['creak', 10, 20, .4], ['thud', 20, 36, .4]]
  },
  blackhole: {
    bed: ['lowpass', 100, .8, .34], drone: [[28, .11], [29.9, .09], [42, .04]], wobble: .04,
    wind: { amount: 0, gust: 8 },
    events: [['groan', 8, 16, .75], ['heartbeat', 14, 24, .55], ['ping', 14, 28, .22], ['whisper', 12, 24, .3]]
  },
  variable: {
    bed: ['lowpass', 220, .7, .14], drone: [[55, .05], [58.3, .04]], wobble: .05, breathe: 3.4,
    wind: { amount: .18, gust: 9 },
    events: [['heartbeat', 3.4, 3.4, .55], ['groan', 14, 26, .35], ['whisper', 12, 22, .28]]
  },
  binary: {
    bed: ['bandpass', 380, .4, .11], drone: [[73, .02], [77.4, .018]], wobble: .05,
    wind: { amount: .3, gust: 8 },
    events: [['wail', 16, 30, .25], ['whisper', 12, 24, .28], ['creak', 14, 26, .3]]
  },
  rogue: {
    bed: ['lowpass', 90, .7, .1], drone: [[32, .04], [34, .035]], wobble: .02,
    wind: { amount: .08, gust: 14 },
    events: [['creak', 6, 12, .6], ['groan', 12, 22, .45], ['whisper', 7, 14, .4], ['thud', 18, 30, .4], ['ping', 14, 26, .2]]
  },
  pulsar: {
    bed: ['lowpass', 150, .7, .1], drone: [[44, .05], [46.9, .04]], wobble: .04,
    wind: { amount: .12, gust: 10 },
    events: [['beam', 5.2, 5.2, .7], ['whisper', 10, 20, .3], ['wail', 18, 32, .25]]
  }
};

const rnd = (a, b) => a + Math.random() * (b - a);

export class Ambient {
  constructor() { this.ctx = null; this.nodes = []; this.timers = []; this.on = false; this.p = null; }

  _init() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
    this.dry = ctx.createGain(); this.dry.gain.value = .7;
    this.wet = ctx.createGain(); this.wet.gain.value = .55;
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this._impulse(3.8, 2.4);
    this.bus = ctx.createGain();
    this.bus.connect(this.dry); this.bus.connect(this.reverb);
    this.reverb.connect(this.wet);
    this.dry.connect(comp); this.wet.connect(comp); comp.connect(this.master); this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 5, mk = f => { const b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0); f(d); return b; };
    this.white = mk(d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    this.brown = mk(d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    return ctx;
  }

  _impulse(sec, decay) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < 400 ? i / 400 : 1);
    }
    return b;
  }

  _noise(buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 3); return s; }
  _pan(v) { const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : this.ctx.createGain(); if (p.pan) p.pan.value = Math.max(-1, Math.min(1, v)); return p; }
  _keep(...n) { this.nodes.push(...n); }

  start(shaderId) {
    const ctx = this._init(); if (!ctx) return;
    this.stop(true);
    ctx.resume();
    const p = this.p = PROFILES[shaderId]; if (!p) return;
    this.on = true;

    // bed: filtered brown noise + dissonant drones that slowly beat against each other
    const n = this._noise(this.brown), f = ctx.createBiquadFilter(); f.type = p.bed[0]; f.frequency.value = p.bed[1]; f.Q.value = p.bed[2];
    const g = ctx.createGain(); g.gain.value = p.bed[3];
    n.connect(f); f.connect(g); g.connect(this.bus); this._keep(n, f, g);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = p.wobble; lg.gain.value = p.bed[1] * .45;
    lfo.connect(lg); lg.connect(f.frequency); lfo.start(); this._keep(lfo, lg);
    for (const [hz, amp] of p.drone) {
      const o = ctx.createOscillator(), og = ctx.createGain(), of = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = hz; of.type = 'lowpass'; of.frequency.value = 220; og.gain.value = amp * .55;
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = rnd(.05, .2); vg.gain.value = hz * .012;
      vib.connect(vg); vg.connect(o.frequency); vib.start();
      o.connect(of); of.connect(og); og.connect(this.bus); o.start(); this._keep(o, og, of, vib, vg);
      if (p.breathe) {
        const bl = ctx.createOscillator(), bg = ctx.createGain(); bl.frequency.value = 1 / p.breathe; bg.gain.value = amp * .5;
        bl.connect(bg); bg.connect(og.gain); bl.start(); this._keep(bl, bg);
      }
    }
    if (p.wind.amount > 0) this._wind(p.wind);
    for (const ev of p.events) this._schedule(ev);
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(.9, ctx.currentTime, .9);
  }

  // Howling wind: three resonant band-pass voices whose centre frequencies sweep in random gusts, plus a body rumble.
  _wind(w) {
    const ctx = this.ctx;
    const src = this._noise(this.white), body = this._noise(this.brown);
    const v1 = ctx.createBiquadFilter(), v2 = ctx.createBiquadFilter(), v3 = ctx.createBiquadFilter();
    v1.type = v2.type = v3.type = 'bandpass'; v1.Q.value = 14; v2.Q.value = 22; v3.Q.value = 9;
    const gain = ctx.createGain(); gain.gain.value = 0;
    const lo = ctx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 3600;
    const rumble = ctx.createGain(); rumble.gain.value = 0; const rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 160;
    src.connect(v1); src.connect(v2); src.connect(v3);
    const m = ctx.createGain(); v1.connect(m); v2.connect(m); v3.connect(m); m.connect(lo); lo.connect(gain);
    body.connect(rf); rf.connect(rumble);
    const pan = this._pan(0); gain.connect(pan); pan.connect(this.bus); rumble.connect(this.bus);
    this._keep(src, body, v1, v2, v3, gain, lo, m, rumble, rf, pan);

    const gust = () => {
      if (!this.on) return;
      const t = ctx.currentTime, dur = rnd(w.gust * .5, w.gust * 1.4);
      const base = rnd(260, 700), peak = base * rnd(2.2, 4.4);
      for (const [v, k] of [[v1, 1], [v2, 1.7], [v3, .6]]) {
        v.frequency.cancelScheduledValues(t);
        v.frequency.setValueAtTime(base * k, t);
        v.frequency.exponentialRampToValueAtTime(peak * k, t + dur * .45);
        v.frequency.exponentialRampToValueAtTime(base * k * rnd(.6, 1.1), t + dur);
      }
      const a = w.amount * rnd(.5, 1);
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(Math.max(gain.gain.value, .0001), t);
      gain.gain.linearRampToValueAtTime(a * .5, t + dur * .35);
      gain.gain.linearRampToValueAtTime(a * .06, t + dur);
      rumble.gain.setTargetAtTime(a * .55, t, dur * .25);
      rumble.gain.setTargetAtTime(a * .1, t + dur * .5, dur * .3);
      if (pan.pan) pan.pan.setTargetAtTime(rnd(-.8, .8), t, dur * .3);
      this.timers.push(setTimeout(gust, dur * 1000 * rnd(.7, 1.1)));
    };
    gust();
  }

  _schedule([type, min, max, gain]) {
    const run = () => {
      if (!this.on) return;
      try { this['_ev_' + type](gain); } catch (e) { console.error(e); }
      this.timers.push(setTimeout(run, rnd(min, max) * 1000));
    };
    this.timers.push(setTimeout(run, rnd(min * .3, max * .8) * 1000));
  }

  // ----- one-shot voices, routed to the shared reverb bus -----------------------------------------------------------
  _out(node, pan = rnd(-.9, .9)) { const p = this._pan(pan); node.connect(p); p.connect(this.bus); return p; }
  _env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, .0002), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }

  _ev_groan(gain) {          // a huge, slow, rising-then-sinking moan with throat-like formants
    const ctx = this.ctx, t = ctx.currentTime, dur = rnd(3.5, 6.5), f0 = rnd(38, 70);
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
    const peak = f0 * rnd(1.3, 1.8);
    o.type = o2.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(peak, t + dur * .4); o.frequency.exponentialRampToValueAtTime(f0 * .7, t + dur);
    o2.frequency.setValueAtTime(f0 * 1.015, t); o2.frequency.linearRampToValueAtTime(peak * 1.02, t + dur * .4); o2.frequency.exponentialRampToValueAtTime(f0 * .72, t + dur);
    f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime(220, t); f.frequency.linearRampToValueAtTime(520, t + dur * .5); f.frequency.linearRampToValueAtTime(180, t + dur);
    f2.type = 'lowpass'; f2.frequency.value = 800;
    const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = rnd(4, 6.5); vg.gain.value = f0 * .02; vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    o.connect(f); o2.connect(f); f.connect(f2); f2.connect(g); this._env(g, t, dur * .35, gain * .8, dur * .65);
    this._out(g); [o, o2, vib].forEach(x => { x.start(t); x.stop(t + dur + .5); });
  }

  _ev_wail(gain) {           // thin, distant, almost-human cry that bends and shudders
    const ctx = this.ctx, t = ctx.currentTime, dur = rnd(2.4, 4.6), f0 = rnd(340, 620);
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * rnd(1.6, 2.4), t + dur * .5); o.frequency.exponentialRampToValueAtTime(f0 * .55, t + dur);
    f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1500, t + dur * .5); f.frequency.linearRampToValueAtTime(700, t + dur);
    const trem = ctx.createOscillator(), tg = ctx.createGain(); trem.frequency.value = rnd(6, 9); tg.gain.value = gain * .1; trem.connect(tg); tg.connect(g.gain);
    const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.5; vg.gain.value = f0 * .03; vib.connect(vg); vg.connect(o.frequency);
    o.connect(f); f.connect(g); this._env(g, t, dur * .4, gain * .28, dur * .6);
    this._out(g, rnd(-1, 1)); [o, trem, vib].forEach(x => { x.start(t); x.stop(t + dur + .5); });
  }

  _ev_whisper(gain) {        // breathy, syllable-like bursts of filtered noise
    const ctx = this.ctx, t = ctx.currentTime, syl = 3 + Math.floor(Math.random() * 5), pan = rnd(-1, 1);
    let at = t;
    for (let i = 0; i < syl; i++) {
      const len = rnd(.12, .32), s = ctx.createBufferSource(); s.buffer = this.white; s.loop = true;
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.Q.value = rnd(4, 9); f.frequency.setValueAtTime(rnd(1800, 3800), at); f.frequency.linearRampToValueAtTime(rnd(1200, 3200), at + len);
      s.connect(f); f.connect(g); this._env(g, at, len * .4, gain * .22, len * .8);
      this._out(g, pan); s.start(at, Math.random() * 3); s.stop(at + len + .2);
      at += len + rnd(.03, .22);
    }
  }

  _ev_thud(gain) {           // heavy impact, sometimes followed by a distant echo
    const ctx = this.ctx, t = ctx.currentTime;
    for (const [delay, k] of [[0, 1], [rnd(.5, 1.4), .45]]) {
      if (delay && Math.random() < .4) continue;
      const at = t + delay, o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
      o.frequency.setValueAtTime(rnd(75, 110), at); o.frequency.exponentialRampToValueAtTime(26, at + .55);
      this._env(g, at, .012, gain * k, .9); o.connect(g);
      s.buffer = this.brown; nf.type = 'lowpass'; nf.frequency.value = 260; s.connect(nf); nf.connect(ng); this._env(ng, at, .01, gain * k * .8, .5);
      const p = this._pan(rnd(-.6, .6)); g.connect(p); ng.connect(p); p.connect(this.bus);
      o.start(at); o.stop(at + 1.2); s.start(at, Math.random() * 3); s.stop(at + .8);
    }
  }

  _ev_heartbeat(gain) {      // lub-dub, deep and slow
    const ctx = this.ctx, t = ctx.currentTime, beats = Math.random() < .5 ? 3 : 5, pan = rnd(-.3, .3);
    for (let i = 0; i < beats; i++) {
      for (const [d, k] of [[0, 1], [.28, .7]]) {
        const at = t + i * 1.15 + d, o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(70, at); o.frequency.exponentialRampToValueAtTime(34, at + .22);
        this._env(g, at, .01, gain * k * (1 - i * .08), .3); o.connect(g); this._out(g, pan); o.start(at); o.stop(at + .5);
      }
    }
  }

  _ev_ping(gain) {           // a sonar ping that fades into reverb, then a fainter reply from somewhere else
    const ctx = this.ctx, t = ctx.currentTime;
    for (const [d, k, pan] of [[0, 1, rnd(-.7, .7)], [rnd(1.6, 3.2), .35, rnd(-1, 1)]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = t + d, f = rnd(520, 980) * (d ? .8 : 1);
      o.type = 'sine'; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * .96, at + 1.6);
      this._env(g, at, .006, gain * .35 * k, 1.8); o.connect(g); this._out(g, pan); o.start(at); o.stop(at + 2.2);
    }
  }

  _ev_creak(gain) {          // ice or metal under strain: stuttering pitch glides with a rattling, bowed quality
    const ctx = this.ctx, t = ctx.currentTime, dur = rnd(1.4, 3.2), f0 = rnd(110, 260);
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), am = ctx.createOscillator(), ag = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t);
    for (let i = 1; i <= 7; i++) o.frequency.linearRampToValueAtTime(f0 * (1 + Math.random() * .5) * (1 + i * .05), t + dur * i / 7);
    f.type = 'bandpass'; f.Q.value = 12; f.frequency.setValueAtTime(rnd(500, 900), t); f.frequency.linearRampToValueAtTime(rnd(1100, 1900), t + dur);
    am.type = 'square'; am.frequency.value = rnd(18, 40); ag.gain.value = gain * .15; am.connect(ag); ag.connect(g.gain);
    o.connect(f); f.connect(g); this._env(g, t, dur * .3, gain * .3, dur * .7);
    this._out(g); [o, am].forEach(x => { x.start(t); x.stop(t + dur + .4); });
  }

  _ev_crackle(gain) {        // a run of popping, spitting lava
    const ctx = this.ctx, t = ctx.currentTime, n = 5 + Math.floor(Math.random() * 12), pan = rnd(-.8, .8);
    for (let i = 0; i < n; i++) {
      const at = t + Math.pow(Math.random(), 1.6) * 1.8, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = this.white; f.type = 'bandpass'; f.frequency.value = rnd(900, 5200); f.Q.value = rnd(1, 4);
      s.connect(f); f.connect(g); this._env(g, at, .002, gain * rnd(.15, .5), rnd(.015, .07)); this._out(g, pan + rnd(-.15, .15));
      s.start(at, Math.random() * 3); s.stop(at + .15);
    }
  }

  _ev_shatter(gain) {        // glass hitting glass: a bright scatter of tiny clinks
    const ctx = this.ctx, t = ctx.currentTime, n = 4 + Math.floor(Math.random() * 9), pan = rnd(-1, 1);
    for (let i = 0; i < n; i++) {
      const at = t + Math.random() * .6, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = rnd(2200, 6800); this._env(g, at, .001, gain * rnd(.04, .14), rnd(.1, .35));
      o.connect(g); this._out(g, pan + rnd(-.2, .2)); o.start(at); o.stop(at + .5);
    }
  }

  _ev_thunder(gain) {        // a crack followed by a long rolling rumble
    const ctx = this.ctx, t = ctx.currentTime, dur = rnd(3.5, 6);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.brown; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(90, t + dur);
    s.connect(f); f.connect(g);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + .06);
    for (let i = 1; i < 7; i++) g.gain.linearRampToValueAtTime(gain * rnd(.3, .8) * (1 - i / 8), t + .06 + i * dur / 8);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    this._out(g, rnd(-.7, .7)); s.start(t, Math.random() * 3); s.stop(t + dur + .2);
    const c = ctx.createBufferSource(), cf = ctx.createBiquadFilter(), cg = ctx.createGain();
    c.buffer = this.white; cf.type = 'highpass'; cf.frequency.value = 2400; c.connect(cf); cf.connect(cg); this._env(cg, t, .003, gain * .5, .18);
    this._out(cg, 0); c.start(t, Math.random() * 3); c.stop(t + .4);
  }

  _ev_beam(gain) {           // pulsar sweep: a sharp tick with a descending whine
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(110, t + .9);
    this._env(g, t, .004, gain * .35, .9); o.connect(g); this._out(g, 0);
    const k = ctx.createOscillator(), kg = ctx.createGain(); k.frequency.setValueAtTime(130, t); k.frequency.exponentialRampToValueAtTime(40, t + .3);
    this._env(kg, t, .004, gain * .6, .35); k.connect(kg); this._out(kg, 0);
    o.start(t); o.stop(t + 1.2); k.start(t); k.stop(t + .6);
  }

  stop(quick) {
    this.timers.forEach(clearTimeout); this.timers = [];
    this.on = false;
    if (!this.ctx) return;
    const nodes = this.nodes; this.nodes = [];
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, quick ? .02 : .35);
    setTimeout(() => nodes.forEach(n => { try { n.stop && n.stop(); n.disconnect(); } catch (e) { /* already stopped */ } }), quick ? 80 : 1500);
  }
}
