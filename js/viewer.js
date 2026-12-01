// Minimal WebGL2 full-screen-shader engine with adaptive resolution.
import { VERT, buildFragment } from './shaders/common.js';

export class Viewer {
  constructor(canvas, onError, opts = {}) {
    this.canvas = canvas;
    this.onError = onError || console.error;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    this.gl = gl;
    this.programs = new Map();
    this.prog = null;
    this.vao = gl.createVertexArray();
    this.running = false;
    this.fixed = !!opts.fixed;                 // screenshot mode: full resolution, no adaptation
    // start low and earn resolution: a single very slow frame can make the GPU driver reset (and take the browser tab,
    // or an embedding app, down with it), so never begin at full size
    this.scale = this.fixed ? 1 : 0.5;
    this.maxScale = this.fixed ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
    this.maxPixels = this.fixed ? Infinity : 1.1e6;   // hard cap regardless of screen size (4K screens included)
    this.frameTimes = [];
    this.state = { yaw: 0, pitch: 0, fov: 1.15, tour: 0, flash: 1, time: 0 };
    this.t0 = performance.now();
    this.last = 0;
    this.lost = false;
    this.losses = 0;
    this.world = null;
    this.tick = this.tick.bind(this);
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.lost = true;
      this.losses++;
      // come back much smaller, and stay smaller
      this.maxScale = Math.max(0.3, this.maxScale * 0.6);
      this.maxPixels = Math.max(2e5, this.maxPixels * 0.5);
      this.scale = 0.3;
      if (this.losses >= 2) this.onError(new Error('Your graphics card struggled with this scene, so it has been paused to keep your browser stable. Try another world or reload the page.'));
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.programs = new Map();
      this.vao = this.gl.createVertexArray();
      if (this.world && this.losses < 2) this.use(this.world);
    });
  }

  compile(world) {
    if (this.programs.has(world.id)) return this.programs.get(world.id);
    const gl = this.gl;
    const mk = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        throw new Error('Shader compile failed for "' + world.id + '":\n' + log);
      }
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, buildFragment(world)));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link failed: ' + gl.getProgramInfoLog(p));
    const u = {};
    ['uRes', 'uTime', 'uLook', 'uFov', 'uTour', 'uFlash'].forEach(n => (u[n] = gl.getUniformLocation(p, n)));
    const extra = {};
    for (const n of Object.keys(world.uniforms || {})) extra[n] = gl.getUniformLocation(p, n);
    const entry = { p, u, extra };
    this.programs.set(world.id, entry);
    return entry;
  }

  use(world) {
    try {
      this.world = world;
      this.prog = this.compile(world);
      this.extra = world.uniforms || {};
      this.frameTimes = [];
      this.warm = 3;                           // ignore the first frames after a switch (compile + upload stalls)
      return true;
    } catch (e) {
      this.prog = null;
      this.onError(e);
      return false;
    }
  }

  resize() {
    const c = this.canvas;
    let w = c.clientWidth * this.scale, h = c.clientHeight * this.scale;
    const px = w * h;
    if (px > this.maxPixels) { const k = Math.sqrt(this.maxPixels / px); w *= k; h *= k; }
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  }

  start() { if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.tick); } }
  stop() { this.running = false; }

  tick(now) {
    if (!this.running) return;
    requestAnimationFrame(this.tick);
    const dt = now - this.last;
    this.last = now;
    if (document.hidden || !this.prog || this.lost) return;

    // adapt render resolution to keep roughly 30-60 fps on any GPU
    if (this.warm > 0) this.warm--;
    else if (!this.fixed) {
      // one badly slow frame: back off immediately rather than waiting for the average
      if (dt > 90 && this.scale > 0.3) { this.scale = Math.max(0.3, this.scale * 0.7); this.frameTimes = []; }
      else this.frameTimes.push(dt);
    }
    if (!this.fixed && this.frameTimes.length >= 24) {
      const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      this.frameTimes = [];
      if (avg > 26 && this.scale > 0.3) this.scale = Math.max(0.3, this.scale - 0.08);
      else if (avg < 15 && this.scale < this.maxScale) this.scale = Math.min(this.maxScale, this.scale + 0.05);
    }

    this.resize();
    const gl = this.gl, { u, p } = this.prog, s = this.state;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(p);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uTime, s.time);
    gl.uniform2f(u.uLook, s.yaw, s.pitch);
    gl.uniform1f(u.uFov, s.fov);
    gl.uniform1f(u.uTour, s.tour);
    gl.uniform1f(u.uFlash, s.flash);
    for (const [n, loc] of Object.entries(this.prog.extra)) {
      const v = this.extra[n];
      if (loc === null || v === undefined) continue;
      if (typeof v === 'number') gl.uniform1f(loc, v);
      else if (v.length === 3) gl.uniform3fv(loc, v);
      else if (v.length === 4) gl.uniform4fv(loc, v);
      else if (v.length === 2) gl.uniform2fv(loc, v);
    }
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
