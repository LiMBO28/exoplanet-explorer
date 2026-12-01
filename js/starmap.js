// Interactive 3D star chart on a 2D canvas. Positions come from real RA / Dec / distance.
// Radial distance is square-root compressed so the nearby neighbourhood and the galactic centre fit on one map.

const D2R = Math.PI / 180;
const LY_PER_PC = 3.26156;

function bbColor(T) {
  if (!T) T = 5000;
  T = Math.min(40000, Math.max(1500, T)) / 100;
  let r, g, b;
  r = T <= 66 ? 255 : 329.698727446 * Math.pow(T - 60, -0.1332047592);
  g = T <= 66 ? 99.4708025861 * Math.log(T) - 161.1195681661 : 288.1221695283 * Math.pow(T - 60, -0.0755148492);
  b = T >= 66 ? 255 : T <= 19 ? 0 : 138.5177312231 * Math.log(T - 10) - 305.0447927307;
  const c = v => Math.round(Math.min(255, Math.max(0, v)));
  return [c(r), c(g), c(b)];
}

export function visPos(ra, dec, distPc) {
  const r = Math.sqrt(distPc);
  const cd = Math.cos(dec * D2R);
  return [cd * Math.cos(ra * D2R) * r, cd * Math.sin(ra * D2R) * r, Math.sin(dec * D2R) * r];
}

export class StarMap {
  constructor(canvas, hosts, featured, cb) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.cb = cb || {};
    this.featured = featured;     // [{id, name, pos:[x,y,z], color, label}]
    this.n = hosts.length;
    this.pos = new Float32Array(this.n * 3);
    this.bin = new Uint8Array(this.n);
    this.size = new Float32Array(this.n);
    this.names = hosts.map(h => h[0]);
    this.dist = hosts.map(h => h[3]);
    this.np = hosts.map(h => h[5]);
    this.palette = [];
    const bins = 10, cols = [];
    for (let i = 0; i < bins; i++) cols.push(bbColor(2200 + i * i * 330));
    this.cols = cols;
    hosts.forEach((h, i) => {
      const p = visPos(h[1], h[2], h[3]);
      this.pos.set(p, i * 3);
      const T = h[4] || 5000;
      let b = 0;
      for (let k = 0; k < bins; k++) if (T >= 2200 + k * k * 330) b = k;
      this.bin[i] = b;
      this.size[i] = 0.7 + Math.min(1.1, Math.log2(1 + h[5]) * 0.45);
    });
    this.yaw = 0.9; this.pitch = 0.45; this.dist0 = 70;
    this.tgt = [0, 0, 0]; this.cam = { dist: 70 };
    this.goal = { t: [0, 0, 0], d: 70 };
    this.sx = new Float32Array(this.n); this.sy = new Float32Array(this.n); this.sd = new Float32Array(this.n);
    this.fs = []; // featured screen positions
    this.active = null; this.hover = null;
    this.idle = true; this.last = performance.now(); this.t = 0;
    this.pointers = new Map();
    this.bind();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  bind() {
    const c = this.cv;
    let moved = 0, down = null;
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      down = { x: e.clientX, y: e.clientY }; moved = 0; this.idle = false;
    });
    c.addEventListener('pointermove', e => {
      const p = this.pointers.get(e.pointerId);
      if (p) {
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        moved += Math.abs(dx) + Math.abs(dy);
        if (this.pointers.size === 1) {
          this.yaw -= dx * 0.006;
          this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + dy * 0.006));
        } else if (this.pointers.size === 2) {
          const ps = [...this.pointers.values()];
          const before = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
          p.x = e.clientX; p.y = e.clientY;
          const q = [...this.pointers.values()];
          const after = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y);
          this.goal.d = Math.min(400, Math.max(2, this.goal.d * before / Math.max(after, 1)));
        }
        p.x = e.clientX; p.y = e.clientY;
      } else {
        this.updateHover(e);
      }
    });
    const up = e => {
      this.pointers.delete(e.pointerId);
      if (down && moved < 6) this.click(e);
      down = null;
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', e => this.pointers.delete(e.pointerId));
    c.addEventListener('pointerleave', () => { this.hover = null; this.cb.onHover && this.cb.onHover(null); });
    c.addEventListener('wheel', e => {
      e.preventDefault();
      this.goal.d = Math.min(400, Math.max(2, this.goal.d * Math.exp(e.deltaY * 0.0012)));
      this.idle = false;
    }, { passive: false });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = this.cv.clientWidth; this.H = this.cv.clientHeight;
    this.cv.width = this.W * dpr; this.cv.height = this.H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  focus(id) {
    const f = this.featured.find(x => x.id === id);
    this.active = id;
    if (!f) return;
    const r = Math.hypot(...f.pos);
    this.goal.t = f.pos.slice();
    this.goal.d = Math.min(60, Math.max(4, 3 + r * 0.32));
    this.idle = false;
  }
  clearFocus() { this.active = null; this.goal.t = [0, 0, 0]; this.goal.d = 70; this.idle = true; }

  project(x, y, z) {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const dx = x - this.tgt[0], dy = y - this.tgt[1], dz = z - this.tgt[2];
    const x1 = dx * cy - dy * sy, y1 = dx * sy + dy * cy;
    const y2 = y1 * cp - dz * sp, z2 = y1 * sp + dz * cp;
    const d = this.cam.dist + y2;
    if (d < 0.2) return null;
    const f = this.H * 0.9;
    return [this.W * 0.5 + x1 * f / d, this.H * 0.52 - z2 * f / d, d];
  }

  nearest(mx, my) {
    let best = null;
    for (const f of this.fs) {
      const d = Math.hypot(f.x - mx, f.y - my);
      if (d < 22 && (!best || d < best.d)) best = { kind: 'sys', id: f.id, d };
    }
    if (best) return best;
    let bd = 9;
    for (let i = 0; i < this.n; i++) {
      if (this.sd[i] <= 0) continue;
      const d = Math.hypot(this.sx[i] - mx, this.sy[i] - my);
      if (d < bd) { bd = d; best = { kind: 'star', i, d }; }
    }
    return best;
  }

  updateHover(e) {
    const r = this.cv.getBoundingClientRect();
    const h = this.nearest(e.clientX - r.left, e.clientY - r.top);
    this.hover = h;
    this.cv.style.cursor = h && h.kind === 'sys' ? 'pointer' : 'grab';
    if (this.cb.onHover) {
      if (!h) return this.cb.onHover(null);
      if (h.kind === 'sys') {
        const f = this.featured.find(x => x.id === h.id);
        this.cb.onHover({ x: e.clientX, y: e.clientY, html: '<b>' + f.name + '</b> · click to open' });
      } else {
        const ly = this.dist[h.i] * LY_PER_PC;
        this.cb.onHover({ x: e.clientX, y: e.clientY, html: '<b>' + this.names[h.i] + '</b> · ' + (ly < 100 ? ly.toFixed(1) : Math.round(ly).toLocaleString('en-US')) + ' ly · ' + this.np[h.i] + (this.np[h.i] === 1 ? ' planet' : ' planets') });
      }
    }
  }

  click(e) {
    const r = this.cv.getBoundingClientRect();
    const h = this.nearest(e.clientX - r.left, e.clientY - r.top);
    if (h && h.kind === 'sys' && this.cb.onSelect) this.cb.onSelect(h.id);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now; this.t += dt;
    const k = 1 - Math.exp(-dt * 4);
    for (let i = 0; i < 3; i++) this.tgt[i] += (this.goal.t[i] - this.tgt[i]) * k;
    this.cam.dist += (this.goal.d - this.cam.dist) * k;
    if (this.idle) this.yaw += dt * 0.025;
    this.draw();
  }

  draw() {
    const g = this.ctx, W = this.W, H = this.H;
    g.globalCompositeOperation = 'source-over';
    const bg = g.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.7);
    bg.addColorStop(0, '#0b1220'); bg.addColorStop(1, '#03050a');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    // distance rings in the celestial equator plane
    g.lineWidth = 1;
    const rings = [[10, '10 ly'], [100, '100 ly'], [1000, '1,000 ly'], [10000, '10,000 ly'], [30000, '30,000 ly']];
    for (const [ly, label] of rings) {
      const R = Math.sqrt(ly / LY_PER_PC);
      g.beginPath();
      let first = true, lp = null;
      for (let a = 0; a <= 128; a++) {
        const th = a / 128 * Math.PI * 2;
        const p = this.project(Math.cos(th) * R, Math.sin(th) * R, 0);
        if (!p) { first = true; continue; }
        if (first) { g.moveTo(p[0], p[1]); first = false; } else g.lineTo(p[0], p[1]);
        if (a === 22) lp = p;
      }
      g.strokeStyle = 'rgba(120,160,255,.13)'; g.stroke();
      if (lp && lp[0] > 0 && lp[0] < W && lp[1] > 0 && lp[1] < H) {
        g.fillStyle = 'rgba(150,175,230,.5)'; g.font = '10px "IBM Plex Mono", monospace'; g.fillText(label, lp[0] + 4, lp[1] - 4);
      }
    }
    // axis through the poles, and a "you are here" cross at the Sun
    const o1 = this.project(0, 0, -Math.sqrt(30000 / LY_PER_PC)), o2 = this.project(0, 0, Math.sqrt(30000 / LY_PER_PC));
    if (o1 && o2) { g.beginPath(); g.moveTo(o1[0], o1[1]); g.lineTo(o2[0], o2[1]); g.strokeStyle = 'rgba(120,160,255,.07)'; g.stroke(); }

    // stars
    g.globalCompositeOperation = 'lighter';
    const f = this.H * 0.9;
    const bins = this.cols.length;
    for (let b = 0; b < bins; b++) {
      const c = this.cols[b];
      g.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
      for (let i = 0; i < this.n; i++) {
        if (this.bin[i] !== b) continue;
        const p = this.project(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
        if (!p) { this.sd[i] = 0; continue; }
        this.sx[i] = p[0]; this.sy[i] = p[1]; this.sd[i] = p[2];
        if (p[0] < -4 || p[0] > W + 4 || p[1] < -4 || p[1] > H + 4) continue;
        const near = Math.min(1, 40 / (p[2] + 4));
        g.globalAlpha = 0.28 + 0.55 * near;
        const s = this.size[i] * (0.8 + near * 1.3);
        g.fillRect(p[0] - s * 0.5, p[1] - s * 0.5, s, s);
      }
    }
    g.globalAlpha = 1;

    // the Sun
    const sun = this.project(0, 0, 0);
    if (sun) { g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(sun[0], sun[1], 2.2, 0, 7); g.fill(); }

    // featured systems
    g.globalCompositeOperation = 'source-over';
    this.fs = [];
    const placed = [];
    const order = [...this.featured].sort((a, b) => (b.id === this.active) - (a.id === this.active));
    for (const ft of order) {
      const p = this.project(ft.pos[0], ft.pos[1], ft.pos[2]);
      if (!p) continue;
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 2 + ft.pos[0]);
      const isA = this.active === ft.id, isH = this.hover && this.hover.kind === 'sys' && this.hover.id === ft.id;
      const r = 6 + pulse * 2.4 + (isA || isH ? 3 : 0);
      const grd = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 3.6);
      grd.addColorStop(0, ft.color + 'cc'); grd.addColorStop(1, ft.color + '00');
      g.fillStyle = grd; g.fillRect(p[0] - r * 3.6, p[1] - r * 3.6, r * 7.2, r * 7.2);
      g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.strokeStyle = ft.color; g.lineWidth = isA ? 2 : 1.3; g.stroke();
      g.beginPath(); g.arc(p[0], p[1], 2, 0, 7); g.fillStyle = '#fff'; g.fill();
      g.font = '12px "IBM Plex Sans", sans-serif';
      const lw = g.measureText(ft.label).width, lx = p[0] + r + 6, ly = p[1] + 4;
      const box = [lx - 3, ly - 12, lx + lw + 3, ly + 5];
      const clash = placed.some(q => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1]);
      if (!clash || isA || isH) {
        g.fillStyle = isA || isH ? '#fff' : 'rgba(225,232,245,.82)';
        g.fillText(ft.label, lx, ly);
        placed.push(box);
      }
      this.fs.push({ id: ft.id, x: p[0], y: p[1] });
    }
  }
}
