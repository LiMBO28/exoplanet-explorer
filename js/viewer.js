// Minimal WebGL2 full-screen-shader engine with adaptive resolution.
import { VERT, buildFragment } from './shaders/common.js';

export class Viewer {
  constructor(canvas, onError) {
    this.canvas = canvas;
    this.onError = onError || console.error;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    this.gl = gl;
    this.programs = new Map();
    this.prog = null;
    this.vao = gl.createVertexArray();
    this.running = false;
    this.scale = 0.7;
    this.maxScale = Math.min(window.devicePixelRatio || 1, 1.25);
    this.frameTimes = [];
    this.state = { yaw: 0, pitch: 0, fov: 1.15, tour: 0, flash: 1, time: 0 };
    this.t0 = performance.now();
    this.last = 0;
    this.tick = this.tick.bind(this);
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
    const entry = { p, u };
    this.programs.set(world.id, entry);
    return entry;
  }

  use(world) {
    try {
      this.prog = this.compile(world);
      this.frameTimes = [];
      return true;
    } catch (e) {
      this.prog = null;
      this.onError(e);
      return false;
    }
  }

  resize() {
    const c = this.canvas;
    const w = Math.max(2, Math.floor(c.clientWidth * this.scale));
    const h = Math.max(2, Math.floor(c.clientHeight * this.scale));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  }

  start() { if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.tick); } }
  stop() { this.running = false; }

  tick(now) {
    if (!this.running) return;
    requestAnimationFrame(this.tick);
    const dt = now - this.last;
    this.last = now;
    if (document.hidden || !this.prog) return;

    // adapt render resolution to keep roughly 30-60 fps on any GPU
    this.frameTimes.push(dt);
    if (this.frameTimes.length >= 24) {
      const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      this.frameTimes = [];
      if (avg > 26 && this.scale > 0.34) this.scale = Math.max(0.34, this.scale - 0.08);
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
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
