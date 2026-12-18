const { chromium } = require('playwright-core');
const BASE='http://127.0.0.1:43120/';
(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage();
 await p.goto(new URL('?boot=0',BASE).href,{waitUntil:'load'}); await p.waitForTimeout(600);
 const out=await p.evaluate(()=>{
  const sels=['#screen-menu .menu-stage','#screen-menu .menu-hero','#screen-menu .party-play','#screen-menu .side-btn','#screen-menu .mcard','#screen-menu .menu-stats','#screen-mode .mode-body','#screen-mode .mcard','#screen-mode .mode-foot','#screen-create .form-body','#screen-create .card','#screen-lobby .code-card','#screen-lobby .slot','#screen-lobby .btn-primary'];
  const out={};
  sels.forEach(s=>{const e=document.querySelector(s);if(!e)return;const r=e.getBoundingClientRect(),c=getComputedStyle(e);out[s]={x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),bg:c.backgroundColor,border:c.borderColor,color:c.color,font:c.fontSize,shadow:c.boxShadow.slice(0,90)};});
  out.overflow={sw:document.documentElement.scrollWidth,iw:innerWidth,sh:document.documentElement.scrollHeight,ih:innerHeight};
  return out;
 });
 console.log(JSON.stringify(out,null,2)); await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
