// Safe shader check: renders each world in a separate headless Chromium using SwiftShader (CPU rendering), so a heavy
// shader can never reset the GPU or crash the editor. Reports compile/link errors and saves a small screenshot.
// Usage: node tools/shadercheck.mjs [world ...]      (dev server must be running on :8800)
import { chromium } from 'playwright-core';
import { readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const out = join(root, '.shots');
mkdirSync(out, { recursive: true });

const VIEWS = {
  variable:   'w=variable&t=0.5&yaw=0.2&pitch=-0.08',
  eyeball:    'w=eyeball&t=3&yaw=-0.5&pitch=-0.08',
  binary:     'w=binary&t=1&yaw=0.3&pitch=-0.05',
  rogue:      'w=rogue&t=2&yaw=0.3&pitch=-0.1',
  pulsar:     'w=pulsar&t=1.3&yaw=-0.3&pitch=-0.05',
  lava:       'w=lava&t=4&yaw=-1.0&pitch=-0.2',
  blackhole:  'w=blackhole&t=3&yaw=0.1&pitch=0.08&fov=0.95',
  europa:     'w=europa&t=5&yaw=0.5&pitch=-0.35',
  hotjupiter: 'w=hotjupiter&t=4&yaw=0.3&pitch=0.1',
  gasgiant:   'w=gasgiant&t=8&yaw=0.3&pitch=-0.05&tour=0.2',
  orbit:      'w=orbit&t=1&tour=0.1'
};
const pick = process.argv.slice(2);
const ids = pick.length ? pick : Object.keys(VIEWS);

function findChromium() {
  const pw = join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const dirs = existsSync(pw) ? readdirSync(pw).filter(d => /^chromium-\d+$/.test(d)).sort().reverse() : [];
  for (const d of dirs) for (const sub of ['chrome-win64', 'chrome-win']) { const exe = join(pw, d, sub, 'chrome.exe'); if (existsSync(exe)) return exe; }
  throw new Error('No Playwright Chromium found');
}

const port = process.env.PORT || '8800';
const browser = await chromium.launch({ executablePath: findChromium(), headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const [VW, VH] = (process.env.SIZE || '320x200').split('x').map(Number);
const page = await browser.newPage({ viewport: { width: VW, height: VH } });
let bad = 0;
for (const id of ids) {
  const errs = [];
  const onMsg = m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(m.text().slice(0, 300)); };
  page.on('console', onMsg);
  page.on('pageerror', e => errs.push(e.message));
  const t0 = Date.now();
  await page.goto('http://localhost:' + port + '/test.html?fixed=1&scale=1&' + VIEWS[id], { waitUntil: 'domcontentloaded', timeout: 60000 });
  // let it render for a few seconds, then read the frame counter
  await page.waitForTimeout(VW > 400 ? 14000 : 7000);
  const info = await page.evaluate(() => ({ err: document.getElementById('err').textContent, fps: document.getElementById('fps').textContent }));
  await page.screenshot({ path: join(out, id + '.png') });
  page.off('console', onMsg);
  const ok = !info.err && !errs.length;
  if (!ok) bad++;
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + id.padEnd(11) + ' ' + (info.fps || '-').padEnd(22) + ' load ' + ((Date.now() - t0) / 1000).toFixed(1) + 's' + (ok ? '' : '  ' + (info.err || errs.join(' | '))));
}
await browser.close();
process.exit(bad ? 1 : 0);
