// Phase 0 computed-style evidence via Edge DevTools Protocol. Read-only.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const WebSocket = require('C:/Users/Layth/Documents/New folder/ludo-party/node_modules/ws');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const APP = 'http://127.0.0.1:3017/';
const OUT = path.resolve('docs/redesign-audit/phase0-computed-styles.json');
const PORT = 9225;
const SIZES = [
  ['mobile-portrait', 390, 844],
  ['mobile-landscape', 844, 390],
  ['tablet-portrait', 768, 1024],
  ['tablet-landscape', 1024, 768],
  ['desktop', 1366, 768],
  ['desktop-large', 1920, 1080],
];
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
function getJson(url) { return new Promise((resolve, reject) => { http.get(url, (res) => { let b=''; res.on('data',(d)=>b+=d); res.on('end',()=>{try{resolve(JSON.parse(b))}catch(e){reject(e)}}); }).on('error',reject); }); }
async function waitHttp(url, timeout=15000){const st=Date.now();while(Date.now()-st<timeout){try{return await getJson(url)}catch(e){await sleep(250)}}throw new Error('timeout '+url)}
async function main(){
  const userData=path.join(process.env.TEMP||'.','ludo-phase0-styles-'+Date.now());
  const edge=spawn(EDGE,['--headless=new','--disable-gpu','--hide-scrollbars','--no-first-run','--no-default-browser-check','--remote-allow-origins=*','--remote-debugging-port='+PORT,'--user-data-dir='+userData,'about:blank'],{stdio:'ignore'});
  try{
    await waitHttp('http://127.0.0.1:'+PORT+'/json/version',20000);
    const targets=await waitHttp('http://127.0.0.1:'+PORT+'/json/list',10000);
    const page=targets.find(t=>t.type==='page');
    const ws=new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej)});
    let nextId=0; const pending=new Map();
    ws.on('message',(raw)=>{const m=JSON.parse(raw.toString());if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result)}});
    const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++nextId;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
    async function ev(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.text||'eval');return r.result?r.result.value:undefined}
    async function waitFor(expr,timeout=15000){const st=Date.now();while(Date.now()-st<timeout){if(await ev('!!('+expr+')'))return;await sleep(200)}throw new Error('timeout '+expr)}
    async function setSize(w,h){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false,screenWidth:w,screenHeight:h});await sleep(300)}
    await send('Page.enable'); await send('Runtime.enable');
    await setSize(1366,768);
    await send('Page.navigate',{url:APP+'?debug=1'});
    await waitFor('document.readyState === "complete"',20000);
    await waitFor('document.querySelector("#screen-menu.active")',15000);
    await sleep(700);

    const expr = `(() => {
      const pick = (el, props) => { if (!el) return null; const cs = getComputedStyle(el); const o = {}; for (const p of props) o[p] = cs.getPropertyValue(p); return o; };
      const q = (s) => document.querySelector(s);
      const layoutProps = ['display','position','width','height','min-width','min-height','max-width','max-height','grid-template-columns','grid-template-rows','grid-template-areas','gap','padding','margin','aspect-ratio','overflow','transform','font-size','line-height','border-radius','box-sizing','flex-direction','align-items','justify-content'];
      const nodes = {
        html:q('html'), body:q('body'), app:q('#app'), screen:q('.screen.active'), stage:q('.stage'),
        gameScreen:q('#screen-game'), boardWrap:q('.board-wrap'), boardFrame:q('.board-frame'), board:q('#board'),
        dock:q('.dock'), bar:q('.game-bar'), menuScreen:q('#screen-menu'), menuHero:q('#menu-hero')
      };
      const out = {};
      for (const k in nodes) out[k] = pick(nodes[k], layoutProps);
      const menuButtons = [...document.querySelectorAll('#screen-menu button, #screen-menu a.btn, #screen-menu [role=button]')].filter(b => b.offsetParent !== null).map(b => {
        const r = b.getBoundingClientRect();
        return { id:b.id||'', cls:String(b.className).slice(0,50), w:+r.width.toFixed(1), h:+r.height.toFixed(1), x:+r.x.toFixed(1), y:+r.y.toFixed(1), text:(b.getAttribute('aria-label')||b.textContent||'').trim().replace(/\\s+/g,' ').slice(0,36) };
      });
      const gameButtons = [...document.querySelectorAll('#screen-game button')].filter(b => b.offsetParent !== null).map(b => {
        const r = b.getBoundingClientRect();
        return { id:b.id||'', cls:String(b.className).slice(0,50), w:+r.width.toFixed(1), h:+r.height.toFixed(1), x:+r.x.toFixed(1), y:+r.y.toFixed(1), text:(b.getAttribute('aria-label')||b.textContent||'').trim().replace(/\\s+/g,' ').slice(0,36) };
      });
      return { lang:document.documentElement.lang, dir:document.documentElement.dir, nodes:out, menuButtons, gameButtons };
    })()`;

    const result={capturedAt:new Date().toISOString(), menu:{}, game:{}};
    for(const [label,w,h] of SIZES){
      await setSize(w,h); await sleep(250);
      result.menu[label]=JSON.parse(await ev('JSON.stringify('+expr+')'));
    }
    await setSize(1366,768);
    await ev('document.querySelector("#btn-play").click()');
    await waitFor('document.querySelector("#screen-mode.active")',5000);
    await sleep(250);
    await ev('document.querySelector("#mode-quick").click()');
    await waitFor('document.querySelector("#screen-game.active")',20000);
    await waitFor('document.querySelectorAll("#board *").length > 40',15000);
    await sleep(700);
    for(const [label,w,h] of SIZES){
      await setSize(w,h); await sleep(450);
      result.game[label]=JSON.parse(await ev('JSON.stringify('+expr+')'));
    }
    fs.writeFileSync(OUT,JSON.stringify(result,null,2));
    console.log('wrote',OUT);
    ws.close();
  } finally { try{edge.kill()}catch(e){} }
}
main().catch(e=>{console.error(e.stack||e);process.exitCode=1});
