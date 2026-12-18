const { chromium } = require('playwright-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: false, args: ['--start-maximized'] });
  const page = await browser.newPage({ viewport: { width: 1360, height: 820 } });
  await page.goto('http://127.0.0.1:3000/battle.html', { waitUntil: 'load' });
  await new Promise(r=>setTimeout(r,2000));
  await page.click('#ba-card-bot');
  await new Promise(r=>setTimeout(r,500));
  await page.click('#ba-bot-start');
  await new Promise(r=>setTimeout(r,2500));
  for (let t=0; t<6; t++) {
    await new Promise(r=>setTimeout(r,2000));
    if (await page.isVisible('#ba-roll')) { await page.click('#ba-roll'); await new Promise(r=>setTimeout(r,1200)); }
    for (let i=0;i<4;i++) {
      await page.locator('#ba-movepiece').selectOption(String(i)).catch(()=>{});
      if (await page.isVisible('#ba-move')) { await page.click('#ba-move').catch(()=>{}); await new Promise(r=>setTimeout(r,600)); }
    }
    if (await page.isVisible('#ba-skipcollect')) { await page.click('#ba-skipcollect').catch(()=>{}); await new Promise(r=>setTimeout(r,600)); }
    if (await page.isVisible('#ba-endturn')) { await page.click('#ba-endturn').catch(()=>{}); await new Promise(r=>setTimeout(r,1200)); }
  }
  // keep open for user to view
  await new Promise(r=>setTimeout(r,60000));
  await browser.close();
  process.exit(0);
})();
