'use strict';
const { chromium } = require('playwright-core');
const path = require('path');
const BASE = 'http://127.0.0.1:43120/';
const OUT = path.resolve('docs/royal-ui-qa');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(new URL('?boot=0', BASE).href, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, 'now-menu.png') });
  await page.click('#btn-play');
  await page.waitForSelector('#screen-mode.active');
  await page.screenshot({ path: path.join(OUT, 'now-mode.png') });
  await page.click('#btn-create');
  await page.waitForSelector('#screen-create.active');
  await page.screenshot({ path: path.join(OUT, 'now-create.png') });
  await page.fill('#create-name', 'Layth');
  await page.click('#btn-create-go');
  await page.waitForSelector('#screen-lobby.active', { timeout: 12000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'now-lobby.png') });
  for (let i = 0; i < 3; i++) {
    const add = await page.$('#btn-addbot:not([hidden])');
    if (!add) break;
    await add.click();
    await page.waitForTimeout(200);
  }
  await page.click('#btn-start');
  await page.waitForSelector('#screen-game.active', { timeout: 12000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, 'now-game.png') });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
