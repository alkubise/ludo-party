// Boot screen layout probe — prints box geometry + computed styles that the
// screenshot can't explain (backgrounds, sizes, overflow, font resolution).
// Usage: node tools/boot-probe.js "<query>" <w> <h> [selectors...]
const fs = require('fs');
const { chromium } = require('playwright-core');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const QUERY = process.argv[2] || '?boot=1';
const W = +process.argv[3] || 390;
const H = +process.argv[4] || 844;
const SELECTORS = process.argv.slice(5);
const DEFAULT = ['.boot-inner', '.boot-stage', '.boot-logo', '.boot-medal', '.boot-scene', '.boot-word',
  '.boot-ribbon', '.boot-tag', '.boot-table', '.boot-scene3d', '.boot-console', '.boot-progress',
  '.boot-fillbar', '.boot-steps', '.boot-step', '.boot-curtain--l'];

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const missing = [];
  const browser0 = 0;
  page.on('response', (r) => { if (r.status() >= 400) missing.push(r.status() + ' ' + r.url()); if (/boot\.css|index\.html/.test(r.url())) missing.push('SERVED ' + r.url()); });
  await page.goto('http://127.0.0.1:3017/' + QUERY, { waitUntil: 'load' });
  await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve()));
  await page.waitForTimeout(1200);
  const out = await page.evaluate((sels) => {
    const res = {};
    for (const sel of sels) {
      const el = document.querySelector(sel);
      if (!el) { res[sel] = 'MISSING'; continue; }
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (sel === '.boot-token') continue;
      res[sel] = {
        box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
        display: cs.display, position: cs.position, bg: cs.backgroundImage.slice(0, 60),
        color: cs.color, font: cs.fontFamily.slice(0, 40), fs: cs.fontSize,
        overflow: [cs.overflowX, cs.overflowY], transform: cs.transform,
      };
    }
    const stepLabels = [...document.querySelectorAll('.boot-step')].map((s) => {
      const r = s.getBoundingClientRect();
      const c = s.nextElementSibling ? s.nextElementSibling.getBoundingClientRect() : null;
      return { x: Math.round(r.x), w: Math.round(r.width), nextX: c ? Math.round(c.x) : null };
    });
    res.steps = stepLabels;
    res.scroll = [document.documentElement.scrollWidth, document.documentElement.clientWidth];
    return res;
  }, SELECTORS.length ? SELECTORS : DEFAULT);
  console.log(JSON.stringify(out, null, 1));
  console.log('BOOT className=' + JSON.stringify(await page.evaluate(() => document.getElementById('boot') ? document.getElementById('boot').className : '(removed)')));
  if (missing.length) console.log('HTTP>=400:\n  ' + missing.join('\n  '));
  await browser.close();
})().catch((e) => { console.error(e); process.exitCode = 1; });
