// Boot (loading) screen screenshot tool — read-only harness for design review.
// Usage: node tools/boot-shot.js <outDir> [query] [url]
//   node tools/boot-shot.js docs/redesign-audit/screenshots/boot "?boot=1"
// Loads the real app in headless Chrome, pins the boot screen (?boot=1), and
// captures it at the project's standard viewports.
const fs = require('fs');
const path = require('path');
const chromePath = require('child_process');
const { chromium } = require('playwright-core');

const OUT = path.resolve(process.argv[2] || 'docs/redesign-audit/screenshots/boot');
const QUERY = process.argv[3] === undefined ? '?boot=1' : process.argv[3];
const BASE = process.argv[4] || 'http://127.0.0.1:3017/';
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => fs.existsSync(p));

const VIEWS = [
  ['mobile-portrait', 390, 844],
  ['mobile-landscape', 844, 390],
  ['tablet-portrait', 768, 1024],
  ['desktop', 1366, 768],
  ['desktop-large', 1920, 1080],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('ludo.progress', '68'); } catch (e) {}
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const [label, w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(BASE + QUERY, { waitUntil: 'load' });
    await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve())).catch(() => {});
    await page.waitForTimeout(2600); // let entrance animations settle
    await page.screenshot({ path: path.join(OUT, label + '.png') });
    console.log('captured', label);
  }
  if (errors.length) console.log('console errors:\n ' + errors.join('\n '));
  await browser.close();
})().catch((e) => { console.error(e.stack || e); process.exitCode = 1; });
