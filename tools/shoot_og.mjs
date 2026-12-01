// Capture a 1200x630 social-share image of every world.  Usage: node tools/shoot_og.mjs [http://localhost:8800]
// Uses the Playwright Chromium already on this machine; set CHROME to another Chromium executable if needed.
import { chromium } from 'playwright-core';
import { readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const base = process.argv[2] || 'http://localhost:8800';
const { WORLDS } = await import('../js/worlds.js');

function findChromium() {
  if (process.env.CHROME) return process.env.CHROME;
  const pw = join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const dirs = existsSync(pw) ? readdirSync(pw).filter(d => /^chromium-\d+$/.test(d)).sort() : [];
  for (const d of dirs.reverse()) {
    for (const sub of ['chrome-win64', 'chrome-win']) {
      const exe = join(pw, d, sub, 'chrome.exe');
      if (existsSync(exe)) return exe;
    }
  }
  return 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
}

const out = join(root, 'og');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: findChromium(), headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const w of WORLDS) {
  await page.goto(base + '/index.html?static=1&og=1&w=' + w.id + '#/world/' + w.id, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(12000);                                   // through the approach, onto the surface
  await page.screenshot({ path: join(out, w.id + '.jpg'), type: 'jpeg', quality: 84 });
  console.log('shot', w.id);
}
await page.goto(base + '/index.html?static=1&og=1&w=home#/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
await page.screenshot({ path: join(out, 'home.jpg'), type: 'jpeg', quality: 84 });
console.log('shot home');
await browser.close();
