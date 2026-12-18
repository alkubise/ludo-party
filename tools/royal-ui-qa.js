'use strict';
// Royal UI visual + state-bridge QA.
// Usage: node tools/royal-ui-qa.js <beforeBase> <afterBase> <outDir>
// Compares the reserved phase-0 snapshot with the live working tree at the
// required phone/landscape viewports for both Classic and Battle.

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const BEFORE = process.argv[2] || 'http://127.0.0.1:43112/';
const AFTER = process.argv[3] || 'http://127.0.0.1:43111/';
const OUT = path.resolve(process.argv[4] || 'docs/royal-ui-qa');
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => fs.existsSync(p));

const VIEWS = [
  ['360x800', 360, 800],
  ['390x844', 390, 844],
  ['430x932', 430, 932],
  ['844x390', 844, 390],
];

function b() { return { before: new URL(BEFORE), after: new URL(AFTER) }; }

async function settle(page, url) {
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve())).catch(() => {});
  await page.waitForTimeout(900);
}

async function clickVisible(page, selector) {
  const el = await page.$(selector + ':not([hidden])');
  if (!el) throw new Error('missing visible control: ' + selector);
  await el.click();
}

async function enterClassic(page, base) {
  await settle(page, new URL('?boot=0', base).href);
  await page.waitForSelector('#btn-play', { state: 'visible', timeout: 8000 });
  await page.click('#btn-play');
  await page.waitForSelector('#screen-mode.active', { timeout: 8000 });
  await page.click('#btn-create');
  await page.waitForSelector('#screen-create.active', { timeout: 8000 });
  await page.fill('#create-name', 'RoyalQA');
  await page.click('#btn-create-go');
  await page.waitForSelector('#screen-lobby.active', { timeout: 12000 });
  for (let i = 0; i < 3; i++) {
    const add = await page.$('#btn-addbot:not([hidden])');
    if (!add) break;
    await add.click();
    await page.waitForTimeout(250);
  }
  await clickVisible(page, '#btn-start');
  await page.waitForSelector('#screen-game.active', { timeout: 12000 });
  await page.waitForTimeout(1300);
}

async function enterBattle(page, base) {
  await settle(page, new URL('battle.html', base).href);
  await page.waitForSelector('#btn-bot-open', { state: 'visible', timeout: 8000 });
  await page.fill('#create-name', 'RoyalQA');
  await page.click('#btn-bot-open');
  await page.waitForSelector('#ba-bot-modal', { state: 'visible', timeout: 5000 });
  await page.selectOption('#ba-bot-count', '3');
  await page.click('#ba-bot-start');
  await page.waitForSelector('#screen-game.active', { timeout: 12000 });
  await page.waitForTimeout(1300);
}

async function metrics(page) {
  return page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const rr = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const round = (v) => Math.round(v * 10) / 10;
      return { x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height), right: round(r.right), bottom: round(r.bottom) };
    };
    const bodyData = {};
    Object.keys(document.body.dataset).forEach((k) => { bodyData[k] = document.body.dataset[k]; });
    return {
      scroll: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight },
      board: rr(q('#board')),
      boardWrap: rr(q('.board-wrap')),
      dock: rr(q('.dock')),
      roll: rr(q('#btn-roll') || q('#ba-roll') || q('#dice')),
      status: rr(q('#status')),
      bodyData: bodyData,
      touchUnder44: Array.prototype.slice.call(document.querySelectorAll('#app .game-bar button, #app .dock button')).filter((el) => el.offsetParent !== null && !el.hidden && !el.disabled).map((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el, '::after');
        const px = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
        const grow = (side) => Math.max(0, -px(cs[side]));
        const hit = { w: r.width + grow('left') + grow('right'), h: r.height + grow('top') + grow('bottom') };
        return { id: el.id || el.className, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, hitW: Math.round(hit.w * 10) / 10, hitH: Math.round(hit.h * 10) / 10, small: hit.w < 43.5 || hit.h < 43.5 };
      }).filter((t) => t.small).map((t) => ({ id: t.id, w: t.w, h: t.h, hitW: t.hitW, hitH: t.hitH })),
      royal: window.RoyalUI ? window.RoyalUI.getState() : null,
      royalVersion: window.RoyalUI ? window.RoyalUI.version : null,
    };
  });
}

function geomDiff(a, b, keys) {
  const out = [];
  keys.forEach((key) => {
    const x = a[key], y = b[key];
    if (!x || !y) { out.push(key + ':missing'); return; }
    ['x', 'y', 'w', 'h'].forEach((prop) => {
      if (Math.abs(x[prop] - y[prop]) > 0.6) out.push(key + '.' + prop + ' ' + x[prop] + '->' + y[prop]);
    });
  });
  return out;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const bases = b();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const report = { capturedAt: new Date().toISOString(), before: BEFORE, after: AFTER, cases: [], consoleErrors: [] };

  try {
    for (const [label, w, h] of VIEWS) {
      for (const mode of ['classic', 'battle']) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        const errors = [];
        page.on('console', (m) => { if (m.type() === 'error') errors.push(label + '/' + mode + ': ' + m.text()); });
        page.on('pageerror', (e) => errors.push(label + '/' + mode + ': ' + String(e)));
        const result = { viewport: label, mode: mode };
        await ctx.close();

        // A fresh context per mode/base avoids socket session bleed.
        for (const [tag, base] of [['before', bases.before], ['after', bases.after]]) {
          const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
          const p = await c.newPage();
          p.on('console', (m) => { if (m.type() === 'error') errors.push(tag + '/' + label + '/' + mode + ': ' + m.text()); });
          p.on('pageerror', (e) => errors.push(tag + '/' + label + '/' + mode + ': ' + String(e)));
          try {
            if (mode === 'classic') await enterClassic(p, base);
            else await enterBattle(p, base);
            result[tag] = await metrics(p);
            await p.screenshot({ path: path.join(OUT, tag + '-' + mode + '-' + label + '.png') });
          } catch (e) {
            result[tag + 'Error'] = String(e && e.message ? e.message : e);
          }
          await c.close();
        }

        if (result.before && result.after) {
          const boardKeys = mode === 'battle'
            ? ['boardWrap', 'dock', 'roll', 'status']
            : ['board', 'boardWrap', 'dock', 'roll', 'status'];
          result.geometryDiff = geomDiff(result.before, result.after, boardKeys);
          const after = result.after;
          result.boardUnchanged = result.geometryDiff.filter((d) => d.startsWith('board') || d.startsWith('boardWrap')).length === 0;
          result.dockDoesNotCoverBoard = !(after.board && after.dock && after.dock.y < after.board.bottom - 2 && after.dock.right > after.board.x + 2 && after.dock.x < after.board.right - 2);
          result.noHorizontalOverflow = after.scroll.w <= after.scroll.iw;
          result.touchTargetsOk = after.touchUnder44.length === 0;
          result.bridge = after.royal ? {
            version: after.royalVersion,
            mode: after.royal.mode,
            phase: after.royal.phase,
            players: after.royal.players.length,
            currentPlayer: after.royal.currentPlayer,
            datasetRuMode: after.bodyData.ruMode || null,
            datasetRuPhase: after.bodyData.ruPhase || null,
          } : null;
        }
        report.consoleErrors.push.apply(report.consoleErrors, errors);
        report.cases.push(result);
        console.log(label, mode, result.boardUnchanged === undefined ? 'INCOMPLETE' : (result.boardUnchanged ? 'board OK' : 'BOARD CHANGED'), result.geometryDiff ? JSON.stringify(result.geometryDiff) : (result.beforeError || result.afterError || ''));
      }
    }

    const rmCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const rmPage = await rmCtx.newPage();
    rmPage.on('pageerror', (e) => report.consoleErrors.push('reduced-motion: ' + String(e)));
    await enterClassic(rmPage, bases.after);
    report.reducedMotion = await rmPage.evaluate(() => ({
      token: getComputedStyle(document.documentElement).getPropertyValue('--ru-dur-base').trim(),
      screenAnimation: getComputedStyle(document.getElementById('screen-game')).animationName,
      partyAnimation: (() => { const el = document.getElementById('btn-play'); return el ? getComputedStyle(el).animationName : 'n/a'; })(),
    }));
    await rmCtx.close();
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  const failures = report.cases.filter((c) => !c.boardUnchanged || c.noHorizontalOverflow === false || c.dockDoesNotCoverBoard === false || c.touchTargetsOk === false || (c.mode === 'classic' && (!c.bridge || c.bridge.mode !== 'classic')) || (c.mode === 'battle' && (!c.bridge || c.bridge.mode !== 'battle')));
  if (report.reducedMotion && (report.reducedMotion.token !== '0ms' || report.reducedMotion.screenAnimation !== 'none')) failures.push({ reducedMotion: report.reducedMotion });
  console.log('CASES=' + report.cases.length + ' FAILURES=' + failures.length + ' CONSOLE_ERRORS=' + report.consoleErrors.length);
  if (failures.length || report.consoleErrors.length) process.exitCode = 1;
})().catch((e) => { console.error(e.stack || e); process.exitCode = 1; });
