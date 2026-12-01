// Animated orbit diagram ("planetary chart") for one system. Orbit radii use a log scale so tight and wide systems both fit.

const TAU = Math.PI * 2;

export class OrbitView {
  constructor(canvas, cb) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.cb = cb || {};
    this.sys = null; this.t = 0; this.last = performance.now(); this.hover = null; this.items = [];
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerleave', () => { this.hover = null; this.cb.onHover && this.cb.onHover(null); });
    canvas.addEventListener('click', e => this.click(e));
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = this.cv.clientWidth; this.H = this.cv.clientHeight;
    this.cv.width = this.W * dpr; this.cv.height = this.H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout();
  }
  show(sys) { this.sys = sys; this.hover = null; this.layout(); }

  layout() {
    const s = this.sys; if (!s) return;
    const narrow = this.W < 820;
    this.cx = narrow ? this.W / 2 : this.W * 0.36;
    this.cy = narrow ? this.H * 0.3 : this.H * 0.55;
    const Rmax = narrow ? Math.min(this.W * 0.44, this.H * 0.26) : Math.min(this.cx - 50, this.H * 0.42);
    this.starPx = this.starSize();
    const R0 = this.starPx + (s.binary ? 52 : 34);
    const ps = s.planets.filter(p => p.a > 0);
    this.items = [];
    if (!ps.length) return;
    const la = ps.map(p => Math.log10(p.a)), lo = Math.min(...la), hi = Math.max(...la);
    ps.forEach((p, i) => {
      const tt = ps.length === 1 || hi - lo < 1e-6 ? 0.6 : (la[i] - lo) / (hi - lo);
      const R = ps.length === 1 ? R0 + (Rmax - R0) * 0.55 : R0 + (Rmax - R0) * (0.08 + 0.92 * tt);
      const rr = p.r || 1;
      const size = Math.min(15, 3 + 2.1 * Math.sqrt(rr));
      const w = Math.min(0.9, 0.55 * Math.pow(p.a / ps[0].a, -0.5) * (ps.length > 1 ? 1 : 0.4)) + 0.04;
      this.items.push({ p, R, size, w, ph: i * 1.9 + 0.7 });
    });
  }

  starSize() {
    const st = this.sys.star;
    if (st.blackhole) return 18;
    if (st.pulsar) return 5;
    if (st.rogue) return 0;
    return Math.min(34, Math.max(8, 9 + 8 * Math.log10(1 + st.radius * 4)));
  }

  pos(it) {
    const a = it.ph + this.t * it.w;
    return [this.cx + Math.cos(a) * it.R, this.cy + Math.sin(a) * it.R * 0.9];
  }

  hit(e) {
    const r = this.cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null;
    for (const it of this.items) {
      const p = this.pos(it);
      const d = Math.hypot(p[0] - mx, p[1] - my);
      if (d < Math.max(14, it.size + 8) && (!best || d < best.d)) best = { it, d };
    }
    return best && best.it;
  }
  move(e) {
    const it = this.hit(e);
    this.hover = it;
    this.cv.style.cursor = it && it.p.world ? 'pointer' : 'default';
    if (this.cb.onHover) this.cb.onHover(it ? { x: e.clientX, y: e.clientY, html: '<b>' + it.p.n + '</b>' + (it.p.world ? ' · click to stand here' : '') } : null);
  }
  click(e) { const it = this.hit(e); if (it && it.p.world && this.cb.onWorld) this.cb.onWorld(it.p.world); }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt;
    this.draw();
  }

  draw() {
    const g = this.ctx, W = this.W, H = this.H, s = this.sys;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    const bg = g.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, Math.max(W, H) * 0.7);
    bg.addColorStop(0, '#0d1524'); bg.addColorStop(1, '#03050a');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (!s) return;

    // orbits
    g.lineWidth = 1;
    for (const it of this.items) {
      g.beginPath(); g.ellipse(this.cx, this.cy, it.R, it.R * 0.9, 0, 0, TAU);
      g.strokeStyle = it.p.world ? 'rgba(255,200,130,.28)' : 'rgba(140,170,230,.14)'; g.stroke();
    }

    this.drawStar();

    // planets
    for (const it of this.items) {
      const [x, y] = this.pos(it);
      const hot = it.p.world, isH = this.hover === it;
      g.beginPath(); g.arc(x, y, it.size, 0, TAU);
      g.fillStyle = it.p.unknown ? '#8da0c4' : '#aebfdc';
      if (it.p.hypothetical) g.fillStyle = '#d9b98a';
      g.fill();
      if (hot) {
        g.beginPath(); g.arc(x, y, it.size + 5 + 1.5 * Math.sin(this.t * 3), 0, TAU);
        g.strokeStyle = '#ffb56b'; g.lineWidth = isH ? 2 : 1.2; g.stroke();
      }
      g.font = '12px "IBM Plex Sans", sans-serif';
      g.fillStyle = hot || isH ? '#fff' : 'rgba(200,212,235,.7)';
      g.fillText(it.p.n, x + it.size + 8, y + 4);
    }
    if (s.star.rogue) {
      const p = this.items[0], r = 11 + 1.5 * Math.sin(this.t * 2);
      g.fillStyle = 'rgba(120,150,210,.6)'; g.beginPath(); g.arc(this.cx, this.cy, 6, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(160,190,255,.35)'; g.beginPath(); g.arc(this.cx, this.cy, r + 8, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(200,212,235,.7)'; g.font = '12px "IBM Plex Sans", sans-serif'; g.fillText('No star: drifting free', this.cx + 24, this.cy + 4);
    }
  }

  drawStar() {
    const g = this.ctx, s = this.sys, st = s.star, cx = this.cx, cy = this.cy, R = this.starPx;
    const halo = (x, y, r, col, a = 0.55) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 4);
      gr.addColorStop(0, col + 'ff'); gr.addColorStop(0.25, col + '88'); gr.addColorStop(1, col + '00');
      g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); g.globalAlpha = 1;
    };
    if (st.rogue) return;
    if (st.blackhole) {
      halo(cx, cy, R * 1.5, '#ff9a3c', 0.5);
      g.beginPath(); g.ellipse(cx, cy, R * 2.6, R * 0.55, -0.15, 0, TAU); g.strokeStyle = 'rgba(255,170,80,.8)'; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = '#000'; g.fill();
      g.strokeStyle = 'rgba(255,200,130,.9)'; g.lineWidth = 1.5; g.stroke();
      return;
    }
    if (st.pulsar) {
      const a = this.t * 0.8;
      g.lineWidth = 2;
      for (const sg of [1, -1]) {
        const gr = g.createLinearGradient(cx, cy, cx + Math.cos(a) * sg * 120, cy + Math.sin(a) * sg * 120);
        gr.addColorStop(0, 'rgba(160,200,255,.95)'); gr.addColorStop(1, 'rgba(160,200,255,0)');
        g.strokeStyle = gr; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * sg * 120, cy + Math.sin(a) * sg * 120); g.stroke();
      }
      halo(cx, cy, 6, '#9fc4ff', 0.9);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 3, 0, TAU); g.fill();
      return;
    }
    const pulse = st.variable ? 1 + 0.16 * Math.sin(this.t * TAU / 3.4) : 1;
    if (s.binary) {
      const b = s.binary, sep = 34, fA = b.massRatio / (1 + b.massRatio), fB = 1 - fA;
      const ang = this.t * 1.6;
      const ax = cx - Math.cos(ang) * sep * fA, ay = cy - Math.sin(ang) * sep * fA * 0.9;
      const bx = cx + Math.cos(ang) * sep * fB, by = cy + Math.sin(ang) * sep * fB * 0.9;
      halo(ax, ay, R * 0.9, st.color); g.fillStyle = st.color; g.beginPath(); g.arc(ax, ay, R * 0.75, 0, TAU); g.fill();
      halo(bx, by, R * 0.5, b.color); g.fillStyle = b.color; g.beginPath(); g.arc(bx, by, R * 0.38, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(cx, cy, sep, sep * 0.9, 0, 0, TAU); g.stroke();
      return;
    }
    halo(cx, cy, R * pulse, st.color);
    g.fillStyle = st.color; g.beginPath(); g.arc(cx, cy, R * pulse * 0.8, 0, TAU); g.fill();
  }
}
