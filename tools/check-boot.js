/* Boot screen contract check.
 *
 * The loader is theme-locked, so boot.css ends with a COMPATIBILITY LAYER that
 * neutralises reference.css / neon.css. That layer depends on the markup
 * mirroring some classes (#boot.boot, .boot-inner.boot-inner,
 * .boot-logo.boot-logo, .boot-word.boot-word, …) plus a few !important
 * declarations, because this Chrome build honours !important over specificity
 * and ignores compound class selectors inside Playwright's utility world.
 *
 * Everything is measured in the PAGE world, because evaluate() sees a
 * different selector-matching behaviour than the page's own scripts.
 *
 * Usage: node tools/check-boot.js [baseUrl]
 */
const { chromium } = require('playwright-core');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = (process.argv[2] || 'http://127.0.0.1:3017').replace(/\/$/, '');

const PROBE = `window.__bootCheck = (function () {
  var q = function (s) { return document.querySelector(s); };
  var cs = function (s, p) { var e = q(s); return e ? getComputedStyle(e)[p] : null; };
  var mirror = function (s) { var e = q(s); return e ? e.className : null; };
  return {
    bootClass: q('#boot') && q('#boot').className,
    mirrored: {
      inner: mirror('.boot-inner'), logo: mirror('.boot-logo'), word: mirror('.boot-word'),
      scene: mirror('.boot-scene'), status: mirror('.boot-status'), tag: mirror('.boot-tag')
    },
    logoBackground: cs('.boot-logo', 'backgroundImage'),
    logoBorder: cs('.boot-logo', 'borderTopWidth'),
    sceneBackground: cs('.boot-scene', 'backgroundImage'),
    wordColor: cs('.boot-word > b', 'color'),
    wordShadow: cs('.boot-word > b', 'textShadow'),
    tagColor: cs('.boot-tag', 'color'),
    statusColor: cs('.boot-status', 'color'),
    percent: q('#boot-pct') && q('#boot-pct').textContent,
    ariaNow: q('#boot-progress') && q('#boot-progress').getAttribute('aria-valuenow'),
    stepsDone: document.querySelectorAll('.boot-step.done').length,
    stepsActive: document.querySelectorAll('.boot-step.active').length,
    version: q('#boot-version') && q('#boot-version').textContent
  };
})();
setTimeout(function () {
  var en = null, steps = null;
  try {
    if (window.I18N) window.I18N.setLang('en');
    en = (document.querySelector('#boot-status') || {}).textContent;
    steps = [].map.call(document.querySelectorAll('.boot-step__label'), function (e) { return e.textContent; }).join('|');
  } catch (e) { en = 'ERR ' + e.message; }
  window.__bootCheck.statusEn = en;
  window.__bootCheck.stepEn = steps;
  location.hash = '#bootprobe=' + encodeURIComponent(JSON.stringify(window.__bootCheck));
}, 50);`;

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  // The app registers /sw.js; an active service worker serves requests from its
  // own stack, which bypasses Playwright route interception entirely (a route
  // then only ever sees a 404 from the network). Blocking SWs is mandatory here.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 240)));
  // /assets/art/neon-champion.jpg is a long-standing gap in the neon theme,
  // unrelated to the loader; ignore it (and the favicon) here.
  const known = /favicon|neon-champion/;
  page.on('response', (r) => { if (r.status() >= 400 && !known.test(r.url())) errors.push(r.status() + ' ' + r.url()); });

  // In this Chrome build Playwright's utility world (where evaluate() runs) has
  // a DOM/CSS view that disagrees with the page's own scripts, so the probe
  // must run as a real page script. It hands its reading back through
  // location.hash, which every world can read.
  // A route only applies to requests that start AFTER it is set up, so a fresh
  // navigation is needed once the boot overlay has been measured.
  await page.route('**/boot-probe.js', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: PROBE }));
  await page.goto(BASE + '/?boot=1&cb=' + Date.now(), { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const s = document.createElement('script');
    s.src = '/boot-probe.js';
    s.onerror = () => { location.hash = '#bootprobe=ERROR'; };
    document.documentElement.appendChild(s);
  });
  await page.waitForFunction(() => /bootprobe=/.test(location.hash), null, { timeout: 30000, polling: 250 });
  const raw = await page.evaluate(() => location.hash);
  const r = raw && /bootprobe=/.test(raw) ? JSON.parse(decodeURIComponent(raw.split('bootprobe=')[1])) : null;
  if (!r) throw new Error('probe did not run — see tools/check-boot.js');

  await browser.close();

  const fails = [];
  const ok = (cond, msg) => { if (!cond) fails.push(msg); };
  ok(r.bootClass === 'boot', '#boot must carry class="boot" — got ' + JSON.stringify(r.bootClass));
  for (const [k, v] of Object.entries(r.mirrored)) {
    const want = 'boot-' + k;
    ok(v && v.split(/\s+/).filter((c) => c === want).length === 2, '.' + want + ' must repeat its class (mirror) — got ' + JSON.stringify(v));
  }
  ok(r.logoBackground === 'none', '.boot-logo must have no background (themes paint a panel) — got ' + r.logoBackground);
  ok(/^0(px)?$/.test(String(r.logoBorder)), '.boot-logo must have no border — got ' + r.logoBorder);
  ok(r.sceneBackground === 'none', '.boot-scene must not carry a texture — got ' + r.sceneBackground);
  ok(r.wordColor === 'rgb(255, 221, 143)', 'wordmark must be gold #ffdd8f — got ' + r.wordColor);
  ok(!/34,\s*230,\s*255/.test(r.wordShadow || ''), 'wordmark must not glow cyan — got ' + r.wordShadow);
  ok(r.tagColor === 'rgba(255, 226, 178, 0.82)', 'tagline must be parchment — got ' + r.tagColor);
  ok(r.statusColor === 'rgb(255, 241, 214)', 'status line must be warm white — got ' + r.statusColor);
  ok(/^\d+%$/.test(r.percent || ''), 'percent label must render — got ' + r.percent);
  ok(Number(r.ariaNow) > 0, 'aria-valuenow must progress — got ' + r.ariaNow);
  ok(r.stepsDone + r.stepsActive > 0, 'at least one step must read done/active');
  ok(/^\d+\.\d+\.\d+$/.test(r.version || ''), 'version must be rendered — got ' + r.version);
  ok(!/[\u0600-\u06FF]/.test(r.statusEn || ''), 'status must localize — got ' + r.statusEn);
  ok(/Interface|Assets|Network|Ready/.test(r.stepEn || ''), 'step labels must localize — got ' + r.stepEn);
  ok(!errors.length, 'page errors: ' + errors.join(' | '));

  console.log(JSON.stringify(r, null, 1));
  if (fails.length) {
    console.error('\nBOOT CHECK FAILED:\n  ' + fails.join('\n  '));
    process.exitCode = 1;
  } else {
    console.log('\nboot screen contract: OK');
  }
})();
