import { Viewer } from './viewer.js';
import { StarMap, visPos } from './starmap.js';
import { OrbitView } from './orbits.js';
import { Ambient } from './audio.js';
import { WORLDS, WORLD_BY_ID, SYSTEMS } from './worlds.js';
import { ORBIT } from './orbitparams.js';

const BASE = window.__BASE || './';
const APPROACH = 8;   // seconds spent approaching from orbit before touching down

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const LY = 3.26156;
const MASS = { sol: 1, proxima: .12, hd189733: .81, cnc55: .91, kepler16: .89, psr1257: 1.4, rrlyr: .7, sgra: 0, pso: 0 };
const FLASHY = new Set(['rrlyr-world', 'pulsar', 'jupiter', 'proxima-b']);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEBUG = location.search.includes('debug');
const STATIC = location.search.includes('static');
const OG = location.search.includes('og=1');     // screenshot mode: hide the HUD, skip the approach
const APPROACH_S = OG ? 0.3 : APPROACH;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = x => x * x * (3 - 2 * x);
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

let hosts = [], starmap, orbit, viewer, orbitViewer, loopFn = null;
let cur = null;
const audio = new Ambient();
const shaderCache = {};

async function loadShader(id) {
  if (!shaderCache[id]) shaderCache[id] = (await import('./shaders/' + id + '.js')).default;
  return shaderCache[id];
}

function systemPos(sys) {
  if (sys.id === 'sol') return [0, 0, 0];
  if (sys.host) {
    const h = hosts.find(x => x[0] === sys.host);
    if (h) return visPos(h[1], h[2], h[3]);
  }
  return visPos(sys.pos.ra, sys.pos.dec, sys.pos.dist);
}
function systemDistLy(sys) {
  if (sys.id === 'sol') return 0;
  if (sys.host) { const h = hosts.find(x => x[0] === sys.host); if (h) return h[3] * LY; }
  return sys.pos.dist * LY;
}
const fmtLy = ly => ly === 0 ? 'Home' : ly < 100 ? ly.toFixed(1) + ' light-years' : Math.round(ly).toLocaleString('en-US') + ' light-years';
function period(sys, a) {
  const M = MASS[sys.id];
  if (!M || !a) return '';
  const y = Math.sqrt(a * a * a / M);
  const d = y * 365.25;
  if (d < 2) return (d * 24).toFixed(1) + ' h';
  if (d < 400) return (d < 100 ? d.toFixed(1) : Math.round(d)) + ' days';
  return (y < 100 ? y.toFixed(1) : Math.round(y)) + ' yr';
}
const sysAccent = sys => (WORLDS.find(w => w.system === sys.id) || {}).accent || sys.star.color;

// ---------------------------------------------------------------- views
const views = { chart: $('#v-chart'), system: $('#v-system'), world: $('#v-world'), about: $('#v-about') };
function setView(name) {
  document.body.dataset.view = name;
  if (OG) document.body.classList.add('og');
  for (const [k, el] of Object.entries(views)) el.hidden = k !== name;
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === (name === 'about' ? 'about' : 'chart')));
  if (name !== 'world') { viewer && viewer.stop(); audio.stop(); closeDrawer(); cur = null; $('#b-sound').setAttribute('aria-pressed', 'false'); }
  if (name !== 'system' && orbitViewer) orbitViewer.stop();
}

function showChart() {
  setView('chart'); document.title = 'Elsewhere · An atlas of impossible worlds';
  loopFn = t => starmap.frame(t);
}

function showAbout() { setView('about'); document.title = 'About · Elsewhere'; loopFn = null; }

// ---------------------------------------------------------------- chart UI
function buildRail() {
  const ul = $('#world-list');
  ul.innerHTML = '';
  for (const w of WORLDS) {
    const li = document.createElement('li');
    li.innerHTML = '<button data-id="' + w.id + '"><i class="dot" style="--c:' + w.accent + '"></i><span><b>' + w.name + '</b><small>' + w.kind + '</small></span></button>';
    li.firstChild.addEventListener('click', () => selectWorld(w.id));
    ul.appendChild(li);
  }
}

function showCard(html) { const c = $('#card'); c.hidden = false; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; c.innerHTML = html; }

function selectWorld(id) {
  const w = WORLD_BY_ID[id], sys = SYSTEMS[w.system];
  $$('#world-list button').forEach(b => b.classList.toggle('on', b.dataset.id === id));
  starmap.focus(sys.id);
  showCard(
    '<p class="kicker">' + w.kind + '</p><h3>' + w.name + '</h3><p>' + w.intro + '</p>' +
    '<p class="meta">' + sys.name + ' · ' + fmtLy(systemDistLy(sys)) + ' · <span class="tag ' + w.status + '">' + w.statusText + '</span></p>' +
    '<div class="row"><a class="pill on" href="#/world/' + w.id + '">Stand here →</a><a class="pill" href="#/system/' + sys.id + '">System chart</a></div>');
}

function selectSystem(id) {
  const sys = SYSTEMS[id];
  $$('#world-list button').forEach(b => b.classList.toggle('on', WORLD_BY_ID[b.dataset.id].system === id && b === $$('#world-list button').find(x => WORLD_BY_ID[x.dataset.id].system === id)));
  starmap.focus(id);
  const ws = WORLDS.filter(w => w.system === id);
  showCard(
    '<p class="kicker">' + sys.star.type + '</p><h3>' + sys.name + '</h3><p>' + sys.summary + '</p>' +
    '<p class="meta">' + fmtLy(systemDistLy(sys)) + '</p>' +
    '<div class="row">' + ws.map(w => '<a class="pill on" href="#/world/' + w.id + '">' + w.name + ' →</a>').join('') + '<a class="pill" href="#/system/' + id + '">System chart</a></div>');
}

// ---------------------------------------------------------------- system view
function showSystem(id) {
  const sys = SYSTEMS[id];
  setView('system'); document.title = sys.name + ' · Elsewhere';
  orbit.show(sys);
  const ws = WORLDS.filter(w => w.system === id);
  const rows = sys.planets.map(p => {
    const px = Math.round(clamp(3 + 2.1 * Math.sqrt(p.r || 1), 4, 16));
    const per = p.a ? period(sys, p.a) : '';
    return '<tr><td><i class="pdot" style="width:' + px + 'px;height:' + px + 'px"></i>' + p.n + '</td><td>' + (p.a ? p.a + ' AU' + (per ? ' · ' + per : '') : '—') + '</td></tr>';
  }).join('');
  const go = ws.map(w =>
    '<a class="go" href="#/world/' + w.id + '" style="border-color:' + w.accent + '"><span><b>Stand on ' + w.name + '</b><small>' + w.title + ' · ' + w.statusText + '</small></span><span>→</span></a>').join('');
  const st = sys.star;
  $('#sys-panel').innerHTML =
    '<a class="pill back" href="#/">← Star chart</a>' +
    '<p class="kicker">' + st.type + '</p><h2>' + sys.name + '</h2><p>' + sys.summary + '</p>' +
    '<h3>Distance</h3><p>' + fmtLy(systemDistLy(sys)) + '</p>' +
    '<h3>Planets · orbit and period</h3><table class="ptable">' + rows + '</table>' +
    (sys.extra ? '<p style="margin-top:8px;font-size:13px">' + sys.extra + '</p>' : '') +
    '<h3>Worlds you can stand on</h3>' + go +
    '<p style="margin-top:18px;font-size:12px;color:var(--dim)">Orbit spacing is logarithmic so tight and wide systems fit. Planet sizes are symbolic where radii are unmeasured.</p>';
  showOrbitCard(ws[0]);
  loopFn = t => { orbit.frame(t); if (orbitViewer) orbitViewer.state.time = t / 1000; };
}

async function showOrbitCard(w) {
  const card = $('#orbitcard');
  if (!w) { card.hidden = true; if (orbitViewer) orbitViewer.stop(); return; }
  card.hidden = false;
  $('#oc-name').textContent = w.name;
  $('#oc-sub').textContent = w.title + ' · ' + w.statusText;
  $('#oc-go').href = '#/world/' + w.id;
  try {
    if (!orbitViewer) { orbitViewer = new Viewer($('#orbitgl'), e => console.error(e)); orbitViewer.maxScale = 1; }
    const orb = await loadShader('orbit');
    if (card.hidden) return;
    orb.uniforms = ORBIT[w.id];
    orbitViewer.use({ ...orb, id: 'orbit' });
    orbitViewer.extra = ORBIT[w.id];
    Object.assign(orbitViewer.state, { yaw: 0, pitch: 0, fov: .72, tour: .08, flash: 1 });
    orbitViewer.start();
  } catch (e) { console.error(e); card.hidden = true; }
}

// ---------------------------------------------------------------- world view
const errBox = $('#gl-error');
function glError(e) { errBox.hidden = false; errBox.textContent = (e && e.message) || String(e); console.error(e); }

async function showWorld(id) {
  const w = WORLD_BY_ID[id], sys = SYSTEMS[w.system];
  setView('world'); document.title = w.name + ' · Elsewhere';
  if (audio.on) audio.start(w.shader);
  document.documentElement.style.setProperty('--accent', w.accent);
  errBox.hidden = true;
  $('#fade').classList.add('on');
  const idx = WORLDS.indexOf(w);
  cur = {
    w, id, t0: performance.now(), mode: 'tour', manual: false,
    flash: REDUCED ? 0.28 : 1,
    cam: { yaw: w.tour[0].yaw, pitch: w.tour[0].pitch, fov: w.fov }, goal: { yaw: w.tour[0].yaw, pitch: w.tour[0].pitch, fov: w.fov },
    prev: WORLDS[(idx + WORLDS.length - 1) % WORLDS.length].id, next: WORLDS[(idx + 1) % WORLDS.length].id,
    lastTel: 0, lastCap: null, hintT: performance.now()
  };
  $('#w-kind').textContent = w.kind;
  $('#w-title').textContent = w.name + ': ' + w.title;
  $('#w-status').innerHTML = '<span class="tag ' + w.status + '">' + w.statusText + '</span> · ' + sys.name;
  $('#back').href = '#/system/' + sys.id; $('#back').textContent = '← ' + sys.name;
  $('#beats').innerHTML = w.tour.map(() => '<i></i>').join('');
  $('#journey').hidden = !w.journey;
  $('#b-flash').setAttribute('aria-pressed', REDUCED ? 'true' : 'false');
  $('#b-flash').hidden = !FLASHY.has(id);
  setMode('tour');
  buildDrawer(w, sys);
  $('#w-hint').textContent = 'Drag to look around · scroll to zoom';
  loopFn = worldFrame;

  try {
    if (!viewer) viewer = new Viewer($('#gl'), glError, { fixed: OG, preserve: OG });
  } catch (e) { glError(e); return; }
  const [def, orb] = await Promise.all([loadShader(w.shader), loadShader('orbit')]);
  if (!cur || cur.id !== id) return;
  cur.surface = { ...def, id: w.shader };
  // phase 1: the approach from orbit
  cur.phase = 'approach';
  orb.uniforms = ORBIT[id];
  if (!viewer.use({ ...orb, id: 'orbit' })) return;
  viewer.extra = ORBIT[id];
  $('#caption').textContent = 'Approaching ' + w.name + ' · ' + fmtLy(systemDistLy(sys)) + ' from Earth · click to skip';
  $('#caption').classList.add('show');
  cur.t0 = performance.now();
  viewer.start();
  setTimeout(() => $('#fade').classList.remove('on'), 80);
}

function touchDown() {
  if (!cur || cur.phase !== 'approach') return;
  cur.phase = 'landing';
  $('#fade').classList.add('on');
  setTimeout(() => {
    if (!cur || cur.phase !== 'landing') return;
    if (!viewer.use(cur.surface)) return;
    cur.phase = 'surface';
    cur.t0 = performance.now();
    cur.lastCap = null;
    $('#caption').classList.remove('show');
    $('#w-hint').classList.add('show');
    setTimeout(() => $('#fade').classList.remove('on'), 120);
    setTimeout(() => $('#w-hint').classList.remove('show'), 5200);
  }, 900);
}

function setMode(m) {
  if (!cur) return;
  cur.mode = m;
  $('#b-tour').classList.toggle('on', m === 'tour'); $('#b-tour').setAttribute('aria-pressed', m === 'tour');
  $('#b-free').classList.toggle('on', m === 'free'); $('#b-free').setAttribute('aria-pressed', m === 'free');
  if (m === 'tour') { cur.manual = false; }
}

function beatAt(w, T) {
  const b = w.tour, n = b.length;
  let i = 0;
  for (let k = 0; k < n; k++) if (T >= b[k].t) i = k;
  const j = (i + 1) % n;
  const t0 = b[i].t, t1 = j === 0 ? w.duration : b[j].t;
  return { i, j, f: clamp((T - t0) / Math.max(t1 - t0, 0.001), 0, 1), t0, t1 };
}

let lastNow = 0;
function worldFrame(now) {
  if (!cur || !viewer) return;
  const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
  const w = cur.w;
  const T = (now - cur.t0) / 1000;

  if (cur.phase === 'approach' || cur.phase === 'landing') {
    const st = viewer.state;
    const p = clamp(T / APPROACH_S, 0, 1);
    st.time = T; st.tour = p; st.fov = 1.0; st.flash = cur.flash;
    st.yaw = Math.sin(T * .15) * .02; st.pitch = -.10 * smooth(p) + Math.cos(T * .11) * .01;
    if (now - cur.lastTel > 250) {
      cur.lastTel = now;
      const alt = Math.round(Math.pow(1 - p, 2) * 38000 + 60);
      $('#telemetry').innerHTML = '<div><span>Altitude</span><b>' + alt.toLocaleString('en-US') + ' km</b></div><div><span>Status</span><b>' + (p < 1 ? 'Descending' : 'Entering atmosphere') + '</b></div>';
    }
    if (p >= 1) touchDown();
    return;
  }
  if (cur.phase !== 'surface') return;
  const tourT = T % w.duration;
  const bt = beatAt(w, tourT);
  const A = w.tour[bt.i], B = w.tour[bt.j];

  if (cur.mode === 'tour') {
    const s = smooth(clamp((bt.f - 0.3) / 0.7, 0, 1));
    cur.goal.yaw = A.yaw + angDiff(A.yaw, B.yaw) * s;
    cur.goal.pitch = A.pitch + (B.pitch - A.pitch) * s;
    cur.goal.fov = (A.fov || w.fov) + ((B.fov || w.fov) - (A.fov || w.fov)) * s;
  }
  const k = 1 - Math.exp(-dt * (cur.mode === 'tour' ? 4 : 7));
  cur.cam.yaw += angDiff(cur.cam.yaw, cur.goal.yaw) * k;
  cur.cam.pitch += (cur.goal.pitch - cur.cam.pitch) * k;
  cur.cam.fov += (cur.goal.fov - cur.cam.fov) * k;
  const sway = cur.mode === 'free' ? Math.sin(T * 0.3) * 0.004 : 0;

  let uT = tourT / w.duration;
  if (w.journey) {
    if (cur.manual) uT = $('#j-range').value / 1000;
    else $('#j-range').value = Math.round(uT * 1000);
    $('#fade').classList.toggle('on', !cur.manual && tourT > w.duration - 1.2);
  }
  const st = viewer.state;
  st.time = T; st.yaw = cur.cam.yaw + sway; st.pitch = clamp(cur.cam.pitch, -1.45, 1.45); st.fov = cur.cam.fov; st.tour = uT; st.flash = cur.flash;

  // caption + beat dots (tour only)
  if (cur.mode === 'tour') {
    const show = A.text && tourT > A.t + 0.5 && tourT < bt.t1 - 0.8;
    const txt = show ? A.text : '';
    if (txt !== cur.lastCap) {
      cur.lastCap = txt;
      const c = $('#caption');
      if (txt) { c.textContent = txt; c.classList.add('show'); } else c.classList.remove('show');
    }
    $$('#beats i').forEach((el, i) => el.classList.toggle('on', i === bt.i));
  }
  if (now - cur.lastTel > 250) {
    cur.lastTel = now;
    if (DEBUG) $('#w-hint').textContent = `mode=${cur.mode} yaw=${st.yaw.toFixed(2)} pitch=${st.pitch.toFixed(2)} fov=${st.fov.toFixed(2)} T=${T.toFixed(1)} scale=${viewer.scale.toFixed(2)}`, $('#w-hint').classList.add('show');
    $('#telemetry').innerHTML = w.telemetry(T, { tour: uT, flash: cur.flash }).map(([a, b]) => '<div><span>' + a + '</span><b>' + b + '</b></div>').join('');
  }
}

function buildDrawer(w, sys) {
  const flash = FLASHY.has(w.id) ? '<p><b>Heads-up:</b> this world contains flickering or flashing light. Use “Reduce flashing” to soften it.</p>' : '';
  $('#drawer').innerHTML =
    '<p class="kicker" style="font:500 11px var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--accent)">' + w.kind + '</p>' +
    '<h3>' + w.name + '</h3>' +
    '<p><span class="tag ' + w.status + '">' + w.statusText + '</span></p>' +
    '<div class="facts">' + w.facts.map(([a, b]) => '<div><span>' + a + '</span><b>' + b + '</b></div>').join('') + '</div>' +
    w.story.map(p => '<p>' + p + '</p>').join('') + flash +
    '<h4>What we know</h4><ul class="k">' + w.known.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
    '<h4>What is imagined</h4><ul class="k imagined">' + w.imagined.map(x => '<li>' + x + '</li>').join('') + '</ul>';
}
function toggleDrawer(open) {
  const d = $('#drawer'), o = open === undefined ? !d.classList.contains('open') : open;
  d.classList.toggle('open', o); d.setAttribute('aria-hidden', !o); $('#b-info').setAttribute('aria-expanded', o);
}
function closeDrawer() { toggleDrawer(false); }

function bindWorldUI() {
  const gl = $('#gl');
  let drag = null;
  if (STATIC) {
    // test mode: ignore wheel/pointer/keyboard so automated screenshots stay on the scripted camera
    $('#v-world').addEventListener('wheel', e => e.stopPropagation(), true);
  }
  gl.addEventListener('pointerdown', e => {
    if (!cur) return;
    if (cur.phase === 'approach') { cur.t0 = performance.now() - APPROACH_S * 1000; return; }
    if (STATIC) return;
    gl.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY };
    if (cur.mode === 'tour') { cur.goal.yaw = cur.cam.yaw; cur.goal.pitch = cur.cam.pitch; cur.goal.fov = cur.cam.fov; setMode('free'); }
    $('#w-hint').classList.remove('show');
  });
  gl.addEventListener('pointermove', e => {
    if (!drag || !cur) return;
    const k = cur.cam.fov / gl.clientHeight * 1.05;
    cur.goal.yaw -= (e.clientX - drag.x) * k;
    cur.goal.pitch = clamp(cur.goal.pitch + (e.clientY - drag.y) * k, -1.45, 1.45);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = () => { drag = null; };
  gl.addEventListener('pointerup', end); gl.addEventListener('pointercancel', end);
  gl.addEventListener('wheel', e => {
    if (!cur || STATIC) return; e.preventDefault();
    if (cur.mode === 'tour') { cur.goal.yaw = cur.cam.yaw; cur.goal.pitch = cur.cam.pitch; setMode('free'); }
    cur.goal.fov = clamp(cur.goal.fov * Math.exp(e.deltaY * 0.0012), 0.35, 1.7);
  }, { passive: false });
  addEventListener('keydown', e => {
    if (!cur || STATIC) return;
    const step = 0.09 * cur.cam.fov;
    const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (keys[e.key]) {
      e.preventDefault();
      if (cur.mode === 'tour') { cur.goal.yaw = cur.cam.yaw; cur.goal.pitch = cur.cam.pitch; setMode('free'); }
      cur.goal.yaw += keys[e.key][0] * step; cur.goal.pitch = clamp(cur.goal.pitch + keys[e.key][1] * step, -1.45, 1.45);
    } else if (e.key === 'Escape') closeDrawer();
    else if (e.key === 'i') toggleDrawer();
  });
  $('#b-tour').addEventListener('click', () => { setMode('tour'); });
  $('#b-free').addEventListener('click', () => {
    if (cur.mode === 'tour') { cur.goal.yaw = cur.cam.yaw; cur.goal.pitch = cur.cam.pitch; cur.goal.fov = cur.cam.fov; }
    setMode('free'); $('#caption').classList.remove('show'); cur.lastCap = null;
  });
  $('#b-flash').addEventListener('click', () => {
    cur.flash = cur.flash < 0.9 ? 1 : 0.28;
    $('#b-flash').setAttribute('aria-pressed', cur.flash < 0.9);
  });
  $('#b-info').addEventListener('click', () => toggleDrawer());
  $('#b-sound').addEventListener('click', () => {
    if (audio.on) { audio.stop(); $('#b-sound').setAttribute('aria-pressed', 'false'); }
    else { audio.start(cur.w.shader); $('#b-sound').setAttribute('aria-pressed', 'true'); }
  });
  $('#b-full').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else $('#v-world').requestFullscreen && $('#v-world').requestFullscreen();
  });
  $('#b-prev').addEventListener('click', () => { location.hash = '#/world/' + cur.prev; });
  $('#b-next').addEventListener('click', () => { location.hash = '#/world/' + cur.next; });
  $('#j-range').addEventListener('input', () => { if (cur) { cur.manual = true; setMode('free'); } });
}

// ---------------------------------------------------------------- routing
let routed = false;
function route() {
  if (DEBUG) console.log('route', location.hash);
  if (STATIC && routed) return;   // test mode: stay on the first requested view
  routed = true;
  const [a, b] = (location.hash.replace(/^#\/?/, '') || document.body.dataset.route || '').split('/');
  if (a === 'system' && SYSTEMS[b]) showSystem(b);
  else if (a === 'world' && WORLD_BY_ID[b]) showWorld(b);
  else if (a === 'about') showAbout();
  else showChart();
}

async function init() {
  try {
    hosts = (await (await fetch(BASE + 'data/hosts.json')).json()).hosts;
  } catch (e) { console.error(e); hosts = []; }
  $('#chart-count').textContent = hosts.length.toLocaleString('en-US') + ' stars with known planets · source: NASA Exoplanet Archive';
  const featured = Object.values(SYSTEMS).map(sys => ({
    id: sys.id, name: sys.name, label: sys.name, pos: systemPos(sys), color: sysAccent(sys)
  }));
  starmap = new StarMap($('#starmap'), hosts, featured, {
    onSelect: selectSystem,
    onHover: h => {
      const t = $('#tip');
      if (!h) { t.hidden = true; return; }
      t.hidden = false; t.innerHTML = h.html; t.style.left = h.x + 'px'; t.style.top = h.y + 'px';
    }
  });
  orbit = new OrbitView($('#orbits'), {
    onWorld: id => { location.hash = '#/world/' + id; },
    onHover: h => {
      const t = $('#orbit-tip');
      if (!h) { t.hidden = true; return; }
      t.hidden = false; t.innerHTML = h.html; t.style.left = h.x + 'px'; t.style.top = h.y + 'px';
    }
  });
  buildRail();
  bindWorldUI();
  addEventListener('hashchange', route);
  if (DEBUG) {
    const pre = document.createElement('pre');
    pre.style.cssText = 'position:fixed;left:8px;top:120px;z-index:99;color:#9f9;font:11px monospace;background:#000a;padding:6px;max-width:60vw;pointer-events:none;white-space:pre-wrap';
    document.body.appendChild(pre);
    const lines = [];
    const log = s => { lines.push(((performance.now() / 1000) | 0) + 's ' + s); if (lines.length > 12) lines.shift(); pre.textContent = lines.join('\n'); };
    addEventListener('hashchange', e => log('hash ' + e.newURL.split('#')[1]));
    for (const ev of ['click', 'pointerdown', 'wheel', 'keydown']) {
      document.addEventListener(ev, e => log(ev + ' ' + (e.target.id || e.target.tagName) + (e.key ? ' ' + e.key : '')), true);
    }
  }
  (function loop(t) { requestAnimationFrame(loop); if (loopFn && !document.hidden) loopFn(t); })(0);
  route();
}
init();
