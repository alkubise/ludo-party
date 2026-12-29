'use strict';
// Run directly with node test/stable-browser.test.js. The normal matrix
// exercises Chrome once, on the Node 24 runner. Use a fresh, local game only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright-core');

async function observe(page) {
  // Count actual WebGL draw callbacks, not downloaded files or DOM labels.
  await page.evaluate(async () => {
    const T = await import('/vendor/three.module.js');
    const original = T.Mesh.prototype.onAfterRender;
    const frames = window.mountFrames = {};
    T.Mesh.prototype.onAfterRender = function(...args) {
      original?.apply(this,args);
      if (this.name !== 'Pony_Body' && this.name !== 'Knight_Body_1') return;
      let id = 'preview', seat;
      for (let node = this; node; node = node.parent) {
        if (node.name.startsWith('Crownix_')) id = node.name.slice(8);
        if (node.userData?.ludo?.cavalry) seat = node.userData.ludo;
      }
      const prefix = seat ? seat.c + seat.i : 'stable';
      (frames[prefix] ||= {})[this.name] = id;
    };
  });
}
async function report(page) {
  const state = await page.evaluate(() => {
    const s = window.__ludo?.S;
    return {
      screen: document.body.dataset.screen, page:document.querySelector('#king')?.dataset.page,
      stable: window.CrownixStable?.trial(), seat: s?.me?.color,
      kind: s?.board?.constructor.name, style: s?.board?.skins?.[s?.me?.color]?.trialMount,
      tokens: Object.entries(s?.board?.tokens || {}).map(([k,p]) => [k,p.royal?.trial || !!p.royal]),
      frames:window.mountFrames
    };
  });
  console.log('Stable render', JSON.stringify(state));
}
async function play(browser,origin) {
  const page = await browser.newPage({ viewport: {width:390,height:844}, isMobile:true, hasTouch:true });
  page.setDefaultTimeout(30000);
  page.on('pageerror', e=>console.log('Game error',String(e).slice(0,240)));
  page.on('console', msg=>{
    if ((msg.type()==='error'||msg.type()==='warning') && !/fonts\.gstatic|GL Driver/.test(msg.text())) {
      console.log('Game console',msg.text().slice(0,235));
    }
  });
  page.on('response',r=>{
    const p=new URL(r.url()).pathname;
    if (p.startsWith('/assets/stable/') || /red-knight|stable-|board3d|battle-castle/.test(p)) console.log(r.status(),p);
  });
  try {
    await page.goto(origin+'/?debug=1',{waitUntil:'domcontentloaded'});
    await page.click('#k-guest');
    await page.click('#cx-stable-entry');
    await page.waitForSelector('#cx-stable .st-list button');
    await observe(page);
    await page.locator('#cx-stable .st-list button').nth(17).click();
    await page.waitForFunction(()=>window.mountFrames.stable?.Pony_Body === 'preview');
    await page.click('#cx-stable .st-equip');
    assert.equal(await page.evaluate(()=>window.CrownixStable.trial()),'azure-storm');
    assert.equal(await page.evaluate(()=>window.mountFrames.stable.Knight_Body_1),undefined);
    await report(page);
    await page.click('#cx-stable .st-close');
    for (const mode of ['Classic','Battle']) {
      if (mode === 'Classic') {
        await page.click('#cx-hit-btn_classic');
        await page.click('#mode-local');
        await page.click('#btn-local-go');
      } else {
        await page.goto(origin+'/battle.html',{waitUntil:'domcontentloaded'});
        await observe(page);
        await page.click('#ab-local');
        await page.click('#local-start');
      }
      console.log('Entering',mode);
      await page.waitForFunction(()=>[0,1,2,3].every(i=>{
        const frame=window.mountFrames['red'+i];
        return frame?.Pony_Body==='azure-storm' && frame.Knight_Body_1==='azure-storm';
      }),null,{timeout:45000});
      await report(page);
      console.log('Stable WebGL PASS',mode);
    }
  } catch (err) {
    await report(page).catch(()=>{});
    throw err;
  } finally {
    await page.close();
  }
}
async function run() {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'crownix-stable-'));
  const portProbe=net.createServer().listen(0,'127.0.0.1');
  await once(portProbe,'listening');
  const {port}=portProbe.address();
  await new Promise(resolve=>portProbe.close(resolve));
  let browser;
  const child=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),
    env:{PATH:process.env.PATH,PORT:String(port),LUDO_SHOP_DIR:dir,LUDO_FAST:'1',ROYAL_MEMORY:'1'},
    stdio:['ignore','pipe','inherit']});
  try {
    await once(child.stdout,'data');
    const executablePath=process.env.CHROME_PATH || ['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
    browser=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    await play(browser,'http://127.0.0.1:'+port);
  } finally {
    await browser?.close();
    child.kill();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
if (!process.argv.includes('--matrix') || (process.env.GITHUB_ACTIONS && process.versions.node.startsWith('24.'))) {
  run().catch(err=>{console.error(err);process.exitCode=1;});
}
