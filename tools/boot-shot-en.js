const { chromium } = require("playwright-core");
// English pass of the loader, for the design audit screenshots.
(async () => {
  const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  for (const [w, h, name] of [[390, 844, "mobile-portrait-en"], [1366, 768, "desktop-en"]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block" });
    const p = await ctx.newPage();
    await p.addInitScript(() => { try { localStorage.setItem("ludo.lang", "en"); } catch (e) {} });
    await p.goto("http://127.0.0.1:3017/?boot=1&cb=" + Date.now(), { waitUntil: "load" });
    await p.waitForTimeout(1400);
    await p.evaluate(() => window.I18N.setLang("en"));
    await p.waitForTimeout(400);
    await p.screenshot({ path: "docs/redesign-audit/screenshots/boot-final/" + name + ".png" });
    console.log("captured", name, "|", await p.evaluate(() => document.querySelector("#boot-status").textContent));
    await ctx.close();
  }
  await b.close();
})();
