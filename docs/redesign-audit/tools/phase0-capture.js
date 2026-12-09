// Phase 0 baseline screenshot capture via Edge DevTools Protocol.
// Read-only: loads the existing app, clicks the normal Play -> Quick Play flow.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const WebSocket = require('C:/Users/Layth/Documents/New folder/ludo-party/node_modules/ws');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const APP = 'http://127.0.0.1:3017/';
const OUT = path.resolve('docs/redesign-audit/screenshots/phase0');
const PORT = 9223;
const WIDTHS = [
  ['mobile-portrait', 390, 844],
  ['mobile-landscape', 844, 390],
  ['tablet-portrait', 768, 1024],
  ['tablet-landscape', 1024, 768],
  ['desktop', 1366, 768],
  ['desktop-large', 1920, 1080],
];

fs.mkdirSync(OUT, { recursive: true });

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => {
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

async function waitHttp(url, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try { return await getJson(url); } catch (e) { await sleep(250); }
  }
  throw new Error('timed out waiting for ' + url);
}

async function main() {
  const userData = path.join(process.env.TEMP || '.', 'ludo-phase0-edge-' + Date.now());
  const edge = spawn(EDGE, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-allow-origins=*',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + userData,
    'about:blank',
  ], { stdio: 'ignore' });

  try {
    await waitHttp('http://127.0.0.1:' + PORT + '/json/version', 20000);
    let targets = await waitHttp('http://127.0.0.1:' + PORT + '/json/list', 10000);
    let page = targets.find((t) => t.type === 'page');
    if (!page) throw new Error('no page target');

    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.once('open', res); ws.once('error', rej); });

    let nextId = 0;
    const pending = new Map();
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
        else p.resolve(msg.result);
      }
    });
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }
    async function evalJs(expression) {
      const r = await send('Runtime.evaluate', {
        expression, returnByValue: true, awaitPromise: true,
      });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'evaluate failed');
      return r.result ? r.result.value : undefined;
    }
    async function waitFor(expression, timeout = 15000, label = expression) {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        if (await evalJs('!!(' + expression + ')')) return;
        await sleep(200);
      }
      throw new Error('timeout waiting for ' + label);
    }
    async function setSize(width, height) {
      await send('Emulation.setDeviceMetricsOverride', {
        width, height, deviceScaleFactor: 1, mobile: false,
        screenWidth: width, screenHeight: height,
      });
      await sleep(350);
      await evalJs('document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true');
      await sleep(200);
    }
    async function shot(name) {
      const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
      console.log('captured', name);
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await setSize(1366, 768);
    await send('Page.navigate', { url: APP + '?debug=1' });
    await waitFor('document.readyState === "complete"', 20000, 'document ready');
    await waitFor('document.querySelector("#screen-menu.active")', 15000, 'menu active');
    await sleep(700);

    // Main menu at each required viewport.
    for (const [label, w, h] of WIDTHS) {
      await setSize(w, h);
      await shot('menu-' + label + '-' + w + 'x' + h + '.png');
    }

    // Normal product flow: Play -> Quick Play (creates room, fills bots, starts).
    await setSize(1366, 768);
    await evalJs('document.querySelector("#btn-play").click()');
    await waitFor('document.querySelector("#screen-mode.active")', 5000, 'mode screen');
    await sleep(250);
    await evalJs('document.querySelector("#mode-quick").click()');
    await waitFor('document.querySelector("#screen-game.active")', 20000, 'game screen');
    await waitFor('document.querySelectorAll("#board *").length > 40', 15000, 'board rendered');
    await waitFor('document.querySelectorAll("#pods .pod").length === 4', 5000, 'pods rendered');
    await sleep(900);

    for (const [label, w, h] of WIDTHS) {
      await setSize(w, h);
      await shot('game-' + label + '-' + w + 'x' + h + '.png');
    }

    // Capture basic runtime state for the report.
    const info = await evalJs(`JSON.stringify({
      screen: (document.querySelector('.screen.active')||{}).id,
      boardChildren: document.querySelectorAll('#board *').length,
      pods: document.querySelectorAll('#pods .pod').length,
      rollVisible: !!(document.querySelector('#btn-roll') && document.querySelector('#btn-roll').offsetParent),
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight
    })`);
    console.log('runtime', info);

    ws.close();
  } finally {
    try { edge.kill(); } catch (e) {}
  }
}

main().catch((e) => { console.error(e.stack || e); process.exitCode = 1; });
