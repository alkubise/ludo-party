// Phase 0 layout evidence via Edge DevTools Protocol. Read-only.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const WebSocket = require('C:/Users/Layth/Documents/New folder/ludo-party/node_modules/ws');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const APP = 'http://127.0.0.1:3017/';
const OUT = path.resolve('docs/redesign-audit/phase0-measurements.json');
const PORT = 9224;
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
  const userData=path.join(process.env.TEMP||'.','ludo-phase0-measure-'+Date.now());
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

    const measureExpr = `(() => {
      const vw = innerWidth, vh = innerHeight;
      const q = (s) => document.querySelector(s);
      const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),right:+r.right.toFixed(1),bottom:+r.bottom.toFixed(1)}; };
      const visible = (el) => !!el && el.offsetParent !== null && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
      const overlap = (a,b) => !!a && !!b && !(a.right<=b.x || b.right<=a.x || a.bottom<=b.y || b.bottom<=a.y);
      const out = (r) => !!r && (r.x < -0.5 || r.y < -0.5 || r.right > vw + 0.5 || r.bottom > vh + 0.5);
      const keys = {
        app:q('#app'), screen:q('.screen.active'), menu:q('#screen-menu'), game:q('#screen-game'),
        bar:q('.game-bar'), stage:q('.stage'), pods:q('#pods'), boardWrap:q('.board-wrap'), boardFrame:q('.board-frame'), board:q('#board'),
        dock:q('.dock'), dockMid:q('.dock-mid'), dice:q('#dice'), roll:q('#btn-roll'), status:q('#status'),
        menuHero:q('#menu-hero'), play:q('#btn-play'), join:q('#btn-join'), settings:q('#btn-settings'),
        podTL:q('#pods .pod[data-corner="tl"]'), podTR:q('#pods .pod[data-corner="tr"]'), podBR:q('#pods .pod[data-corner="br"]'), podBL:q('#pods .pod[data-corner="bl"]')
      };
      const R = {}; for (const k in keys) R[k] = rect(keys[k]);
      const boardArea = R.board ? R.board.w * R.board.h : 0;
      const visibleButtons = [...document.querySelectorAll('button')].filter(visible).map(b => ({id:b.id||'', cls:b.className||'', w:+b.getBoundingClientRect().width.toFixed(1), h:+b.getBoundingClientRect().height.toFixed(1), label:(b.getAttribute('aria-label')||b.textContent||'').trim().slice(0,40)}));
      const small = visibleButtons.filter(b => b.w < 44 || b.h < 44);
      const clippedText = [...document.querySelectorAll('b,span,p,i,button')].filter(visible).filter(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).slice(0,12).map(el => ({tag:el.tagName, id:el.id||'', cls:String(el.className).slice(0,60), sw:el.scrollWidth, cw:el.clientWidth, sh:el.scrollHeight, ch:el.clientHeight, text:(el.textContent||'').trim().slice(0,40)}));
      return {
        viewport:{w:vw,h:vh}, doc:{sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,sh:document.documentElement.scrollHeight,ch:document.documentElement.clientHeight},
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        overflowY: document.documentElement.scrollHeight > document.documentElement.clientHeight + 1,
        rects:R,
        boardAreaRatio:+(boardArea/(vw*vh)).toFixed(3),
        boardWidthRatio:+(R.board ? R.board.w/vw : 0).toFixed(3),
        boardSquare:+(R.board ? R.board.w/R.board.h : 0).toFixed(3),
        boardInViewport: !out(R.board),
        boardOverlapPods: [R.podTL,R.podTR,R.podBR,R.podBL].map(p=>overlap(R.board,p)),
        boardOverlapDock: overlap(R.board,R.dock),
        boardOverlapBar: overlap(R.board,R.bar),
        podOverlapEachOther: [[R.podTL,R.podTR],[R.podTL,R.podBR],[R.podTL,R.podBL],[R.podTR,R.podBR],[R.podTR,R.podBL],[R.podBR,R.podBL]].map(([a,b])=>overlap(a,b)),
        visibleButtonCount: visibleButtons.length,
        smallButtonCount: small.length,
        smallButtons: small.slice(0,10),
        clippedText
      };
    })()`;

    const result={capturedAt:new Date().toISOString(), menu:{}, game:{}, runtime:{}};
    for(const [label,w,h] of SIZES){
      await setSize(w,h); await sleep(300);
      result.menu[label]=JSON.parse(await ev('JSON.stringify('+measureExpr+')'));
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
      await setSize(w,h); await sleep(500);
      result.game[label]=JSON.parse(await ev('JSON.stringify('+measureExpr+')'));
    }
    result.runtime.screen=await ev('document.querySelector(".screen.active").id');
    result.runtime.boardChildren=await ev('document.querySelectorAll("#board *").length');
    result.runtime.diceFaces=await ev('document.querySelectorAll("#cube .face").length');
    result.runtime.pods=await ev('document.querySelectorAll("#pods .pod").length');
    fs.writeFileSync(OUT,JSON.stringify(result,null,2));
    console.log('wrote',OUT);
    ws.close();
  } finally { try{edge.kill()}catch(e){} }
}
main().catch(e=>{console.error(e.stack||e);process.exitCode=1});
