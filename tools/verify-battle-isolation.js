'use strict';
/*
 * Battle Arena — isolation proof for the map clones.
 *
 * Loads the real app (Classic untouched), then loads the Battle map through its
 * own independent path (js/battle-map.js). It checks that Classic and Battle:
 *   - expose different constructors,
 *   - own different palette objects and draw passes,
 *   - load different Three.js module graphs (PAL / CAMERA_SHOTS / class),
 * and it builds one Classic table and one Battle table side by side, then
 * captures a screenshot for visual comparison.
 *
 * Usage: node tools/verify-battle-isolation.js [baseUrl] [outDir]
 *   node tools/verify-battle-isolation.js http://127.0.0.1:3017/
 *
 * Exit code 0 only when every check passes.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:3017/';
const OUT = path.resolve(process.argv[3] || path.join(os.tmpdir(), 'battle-isolation'));
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => fs.existsSync(p));

const SNAP = {
  red: [0, 5, -1, -1],
  green: [-1, -1, 3, -1],
  yellow: [-1, -1, -1, -1],
  blue: [10, -1, -1, -1],
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (!CHROME) throw new Error('Chrome/Edge not found');

  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1360, height: 820 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push('http ' + r.status() + ': ' + r.url()); });
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));

  await page.goto(BASE, { waitUntil: 'load' });
  await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve())).catch(() => {});
  await page.addScriptTag({ url: '/js/battle-map.js' });

  const result = await page.evaluate(async ({ SNAP }) => {
    const out = {};
    const map = await window.BattleMap.load();

    out.globals = {
      classicBoard: typeof window.Board,
      battleBoard: typeof window.BoardBattle,
      boardDistinct: window.Board !== window.BoardBattle,
      classicPawns3D: typeof window.Pawns3D,
      battlePawns3D: typeof window.Pawns3DBattle,
      pa2dDistinct: window.Pawns3D !== window.Pawns3DBattle,
      classicArt: typeof window.LumenArt,
      battleArt: typeof window.LumenArtBattle,
      artDistinct: window.LumenArt !== window.LumenArtBattle,
    };

    out.palette = {
      distinct: map.Board.PAL !== window.Board.PAL,
    };
    const classicMain = window.Board.PAL.red.main;
    map.Board.PAL.red.main = '#010203';
    out.palette.mutationIsolated = window.Board.PAL.red.main === classicMain;
    map.Board.PAL.red.main = classicMain;

    out.draw = {
      distinct: map.Board.prototype.draw !== window.Board.prototype.draw,
    };

    // Classic 3D module vs Battle 3D module: different module graphs.
    const c3 = await import('/js/board3d.js?v=8.14.02');
    const b3 = await import('/js/board3d-battle.js?v=8.14.02');
    out.three = {
      palDistinct: c3.PAL !== b3.PAL,
      darkDistinct: c3.DARK !== b3.DARK,
      cameraDistinct: c3.CAMERA_SHOTS !== b3.CAMERA_SHOTS,
      classDistinct: c3.Board3D !== b3.Board3D,
    };

    // Build both tables side by side.
    const overlay = document.createElement('div');
    overlay.id = 'battle-isolation-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#0b0f16;display:flex;gap:12px;padding:12px;box-sizing:border-box';
    function panel(label) {
      const p = document.createElement('div');
      p.style.cssText = 'flex:1;min-width:0;position:relative;background:#151b24;border:1px solid #2a3444;border-radius:10px;overflow:hidden';
      const h = document.createElement('div');
      h.textContent = label;
      h.style.cssText = 'position:absolute;top:8px;left:10px;z-index:2;color:#e8eef7;font:600 14px sans-serif';
      const host = document.createElement('div');
      host.style.cssText = 'position:absolute;inset:0';
      p.appendChild(host);
      p.appendChild(h);
      overlay.appendChild(p);
      return host;
    }
    document.body.appendChild(overlay);
    const classicHost = panel('Classic — board3d.js');
    const battleHost = panel('Battle — board3d-battle.js');

    const Classic3D = c3.Board3D || c3.default;
    const Battle3D = map.Board3D;
    const cb = new Classic3D(classicHost, {}, { theme: 'classic', cameraMap: '1' });
    const bb = new Battle3D(battleHost, {}, { theme: 'classic', cameraMap: '1' });
    cb.update(SNAP, true);
    bb.update(SNAP, true);

    window.__iso = { cb, bb, c3, b3 };
    out.instances = {
      distinct: cb !== bb,
      camerasDistinct: cb.camera !== bb.camera,
      camPresetsDistinct: cb.cameraPreset !== bb.cameraPreset,
      snapshotsDistinct: cb.snap !== bb.snap,
    };

    // Same public API on both tables (dice, camera, skins, motion, disposal).
    const API = ['rollDice', 'setDice', 'setDiceSkin', 'setTheme', 'setSkins',
      'setRotation', 'setTurn', 'clearLegal', 'setLegal', 'dispose'];
    out.api = {
      classic: API.every((m) => typeof cb[m] === 'function'),
      battle: API.every((m) => typeof bb[m] === 'function'),
    };

    // 2D boards (board.js) also build independently; keep them off screen.
    const NS = 'http://www.w3.org/2000/svg';
    const mkSvg = () => {
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '0 0 150 150');
      s.style.cssText = 'position:absolute;left:-9999px;top:0;width:120px;height:120px';
      document.body.appendChild(s);
      return s;
    };
    const c2 = new window.Board(mkSvg(), {}, { theme: 'classic' });
    const b2 = new map.Board(mkSvg(), {}, { theme: 'classic' });
    out.board2d = {
      distinct: c2 !== b2,
      classicDrawn: c2.svg.childNodes.length > 0,
      battleDrawn: b2.svg.childNodes.length > 0,
      palDistinct: c2.constructor.PAL !== b2.constructor.PAL,
    };
    c2.dispose(); b2.dispose();
    return out;
  }, { SNAP });

  // The staged build makes a few pawns per frame; poll until both tables hold
  // all 16 pieces (or give up), so a slow software-GL run is not a false fail.
  let runtime;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(500);
    runtime = await page.evaluate(() => {
      const { cb, bb } = window.__iso;
      return { c: Object.keys(cb.tokens || {}).length, b: Object.keys(bb.tokens || {}).length };
    });
    if (runtime.c === 16 && runtime.b === 16) break;
  }

  runtime = await page.evaluate(() => {
    const { cb, bb } = window.__iso;
    const c = document.querySelector('#battle-isolation-overlay');
    const canvases = [...c.querySelectorAll('canvas')].map((x) => ({
      w: x.width, h: x.height, cssW: x.clientWidth, cssH: x.clientHeight,
    }));
    return {
      canvases,
      classicTokens: Object.keys(cb.tokens || {}).length,
      battleTokens: Object.keys(bb.tokens || {}).length,
      classicRenderer: !!cb.renderer,
      battleRenderer: !!bb.renderer,
      classicScene: !!cb.scene,
      battleScene: !!bb.scene,
    };
  });

  const overlay = await page.$('#battle-isolation-overlay');
  await overlay.screenshot({ path: path.join(OUT, 'compare-fixed.png') });
  await page.screenshot({ path: path.join(OUT, 'compare-page.png') });
  await browser.close();

  const checks = [
    ['Classic window.Board is a function', result.globals.classicBoard === 'function'],
    ['Battle window.BoardBattle is a function', result.globals.battleBoard === 'function'],
    ['Board constructors are distinct', result.globals.boardDistinct === true],
    ['Pawns3D classes are distinct', result.globals.pa2dDistinct === true],
    ['LumenArt objects are distinct', result.globals.artDistinct === true],
    ['Board.PAL objects are distinct', result.palette.distinct === true],
    ['Mutating Battle PAL leaves Classic PAL intact', result.palette.mutationIsolated === true],
    ['draw prototypes are distinct', result.draw.distinct === true],
    ['3D PAL module objects are distinct', result.three.palDistinct === true],
    ['3D DARK module objects are distinct', result.three.darkDistinct === true],
    ['3D CAMERA_SHOTS are distinct', result.three.cameraDistinct === true],
    ['3D classes are distinct', result.three.classDistinct === true],
    ['board instances are distinct', result.instances.distinct === true],
    ['perspective cameras are distinct', result.instances.camerasDistinct === true],
    ['camera presets are distinct', result.instances.camPresetsDistinct === true],
    ['snapshots are distinct', result.instances.snapshotsDistinct === true],
    ['Classic 3D API complete (dice/camera/skins/motion)', result.api.classic === true],
    ['Battle 3D API complete (dice/camera/skins/motion)', result.api.battle === true],
    ['2D board instances are distinct', result.board2d.distinct === true],
    ['Classic 2D board draws', result.board2d.classicDrawn === true],
    ['Battle 2D board draws', result.board2d.battleDrawn === true],
    ['2D Board.PAL objects are distinct', result.board2d.palDistinct === true],
    ['Classic canvas created', runtime.canvases.length >= 2],
    ['Classic renderer alive', runtime.classicRenderer === true],
    ['Battle renderer alive', runtime.battleRenderer === true],
    ['Classic scene alive', runtime.classicScene === true],
    ['Battle scene alive', runtime.battleScene === true],
    ['Classic pawns built', runtime.classicTokens === 16],
    ['Battle pawns built', runtime.battleTokens === 16],
  ];

  let bad = 0;
  for (const [name, ok] of checks) {
    console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
    if (!ok) bad++;
  }
  console.log('\ncanvases: ' + JSON.stringify(runtime.canvases));
  console.log('tokens: classic=' + runtime.classicTokens + ' battle=' + runtime.battleTokens);
  console.log('screenshots: ' + path.join(OUT, 'compare-fixed.png') + ', ' + path.join(OUT, 'compare-page.png'));
  if (errors.length) console.log('browser errors:\n  ' + errors.join('\n  '));
  console.log(bad ? '\nRESULT: FAIL (' + bad + ')' : '\nRESULT: PASS');
  process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.error(e.stack || e); process.exitCode = 1; });
