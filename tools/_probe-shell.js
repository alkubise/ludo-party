'use strict';
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:43120/';
const VIEW = (process.argv[3] || '390x844').split('x').map(Number);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const SHELLS = [
  ['menu', null],
  ['mode', async (p) => { await p.click('#btn-play'); await p.waitForSelector('#screen-mode.active'); }],
  ['create', async (p) => { await p.click('#btn-create'); await p.waitForSelector('#screen-create.active'); }],
  ['lobby', async (p) => { await p.fill('#create-name', 'RoyalQA'); await p.click('#btn-create-go'); await p.waitForSelector('#screen-lobby.active', { timeout: 12000 }); }],
];

function rgb(s) {
  const m = String(s).match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(',').map((v) => parseFloat(v));
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
}
function lum(c) {
  const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b);
}
function ratio(a, b) {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: VIEW[0], height: VIEW[1] }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const out = { viewport: VIEW.join('x'), shells: {} };
  await page.goto(new URL('?boot=0', BASE).href, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  for (const [name, enter] of SHELLS) {
    if (enter) await enter(page);
    await page.waitForTimeout(250);
    out.shells[name] = await page.evaluate(() => {
      const active = document.querySelector('.screen.active');
      const rr = (el) => { const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
      const visible = (el) => el.offsetParent !== null && !el.hidden && getComputedStyle(el).visibility !== 'hidden';
      const controls = Array.prototype.slice.call(active.querySelectorAll('button, a, input, select')).filter(visible).map((el) => {
        const r = rr(el), c = getComputedStyle(el);
        return { tag: el.tagName.toLowerCase(), id: el.id || null, cls: String(el.className).slice(0, 60), ...r, small: r.w < 43.5 || r.h < 43.5 };
      });
      const styleOf = (selector) => {
        const el = active.querySelector(selector);
        if (!el) return null;
        const c = getComputedStyle(el);
        return { bg: c.backgroundColor, bgImage: c.backgroundImage.slice(0, 120), color: c.color, border: c.borderColor, shadow: c.boxShadow.slice(0, 100), outline: c.outlineStyle + ' ' + c.outlineWidth + ' ' + c.outlineColor };
      };
      const styleSelectors = ['#btn-play', '.side-btn', '.mcard', '.mc-btn', '.mode-title b', '.form-body .card', '#create-name', '#screen-lobby .card', '.room-code', '.slot', '.btn.primary', '.switch'];
      const styles = {};
      styleSelectors.forEach((s) => { const v = styleOf(s); if (v) styles[s] = v; });
      return {
        id: active.id,
        scroll: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight },
        styles: styles,
        controls: controls,
        small: controls.filter((c) => c.small).map((c) => ({ id: c.id, cls: c.cls, w: c.w, h: c.h })),
        focus: (() => { const el = active.querySelector('button:not([hidden]), a'); if (!el) return null; el.focus(); const c = getComputedStyle(el); return { id: el.id, outline: c.outlineStyle + ' ' + c.outlineWidth + ' ' + c.outlineColor, offset: c.outlineOffset }; })(),
      };
    });
  }
  out.contrast = await page.evaluate(() => {
    const pairs = [
      ['champagne/velvet', '#F8E7BD', '#18090D'],
      ['champagne/burgundy', '#F8E7BD', '#310914'],
      ['polished/burgundy', '#F5D47C', '#310914'],
      ['antique/burgundy', '#B77A24', '#310914'],
      ['muted/burgundy', '#c9b693', '#310914'],
      ['velvet/polished', '#18090D', '#F5D47C'],
    ];
    const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * ch[0] + .7152 * ch[1] + .0722 * ch[2]; };
    return pairs.map(([label, a, b]) => { const x = lum(a), y = lum(b); return { label, ratio: +(((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2)) }; });
  });
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
