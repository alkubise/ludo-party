import {createWorld} from './living-worlds.js?v=8.17.61&dragon=1&ocean=light7-20261226-220535-863&sky=14';
import * as T from '/vendor/three.module.js';

const W = 941, H = 1672;
const $ = id => document.getElementById(id);
const colors = { red:'#fa2438', green:'#0bde61', blue:'#126dff', yellow:'#ffb40a' };
const seats = [[137,247,285],[627,247,775],[610,1302,769],[146,1302,303]];
const portraits = {red:0,blue:1,yellow:2,green:3};
const element = (parent, tag) => parent.appendChild(document.createElement(tag));
const pct = (n,d) => 100*n/d+'%';

// Rotate only the coloured inlays. The bronze rim and the perspective stay fixed.
function lanes(ctx, art, k) {
  if (!k) return;
  const strips = [[135,674,257,52],[444,379,53,245],[550,674,260,52],[445,778,54,258]];
  function stamp([x,y,w,h],[a,b,c,d]) {
    ctx.save();
    ctx.translate(a+c/2,b+d/2);
    ctx.scale(c,d);
    ctx.rotate(k*Math.PI/2);
    ctx.drawImage(art,x,y,w,h,-.5,-.5,1,1);
    ctx.restore();
  }
  strips.forEach((s,i)=>stamp(s,strips[(i+k)%4]));
  const center=[392,624,158,155];
  stamp(center,center);
}

function fire(scene,x,y,size) {
  const box=element(scene,'div');
  box.className='keep-flame';
  Object.assign(box.style,{left:pct(x-size*.75,W),top:pct(y-size*1.55,H),width:pct(size*1.5,W),height:pct(size*1.8,H)});
  const c=element(box,'canvas');
  c.width=120; c.height=144; c.style.cssText='width:100%;height:100%';
  const g=c.getContext('2d');
  const glow=g.createRadialGradient(60,110,0,60,110,61);
  glow.addColorStop(0,'#ffb109'); glow.addColorStop(.5,'#ff56006e'); glow.addColorStop(1,'#ff370000');
  return ms=>{
    const t=ms*.005+x;
    g.clearRect(0,0,120,144);
    g.globalAlpha=.77+.22*Math.sin(t*1.7);
    g.fillStyle=glow; g.fillRect(0,0,120,144);
    for(let i=0;i<6;i++){
      const a=t+i*2.4, u=60+Math.sin(i*4)*19, v=121;
      const h=(i<3?74:43)+15*Math.sin(a*1.3)+9*Math.sin(2*a);
      const w=10+5*Math.cos(a), drift=13*Math.sin(a);
      const f=g.createLinearGradient(u,v,u,v-h);
      f.addColorStop(0,'#ffffba'); f.addColorStop(.53,'#ffae04'); f.addColorStop(1,'#fa360020');
      g.fillStyle=f; g.beginPath(); g.moveTo(u-w,v);
      g.bezierCurveTo(u-2*w,v-h*.38,u+drift+13,v-h*.55,u+drift,v-h);
      g.bezierCurveTo(u+drift+21,v-h*.57,u,v-h*.53,u+w,v);
      g.quadraticCurveTo(u,v+8,u-w,v); g.fill();
    }
    g.fillStyle='#ffbd43';
    for(let i=0;i<9;i++){
      const p=(t*.13+i*.415)%1;
      g.globalAlpha=1-p;
      g.fillRect(60+31*Math.sin(i*3.8+p*2)+7*Math.sin(t+i),117-115*p,2,4);
    }
  };
}

export async function install(b) {
  const art=new Image();
  art.src='/assets/bg/citadel.webp';
  try { await art.decode(); }
  catch(error){
    if(!document.body.classList.contains('arena'))throw error;
    // The 3D world does not require the decorative portrait atlas.
    art.src='/assets/bg/citadel.webp?retry=1';
    try { await art.decode(); } catch { /* Use text badges until the next load. */ }
  }
  const hasArt=art.naturalWidth>0;
  if(b.disposed) return;
  const originalDpr=b.renderer.getPixelRatio();
  const portrait=matchMedia('(orientation: portrait)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const frame=document.createElement('div');
  frame.id='keep-frame';
  const scene=element(frame,'div'); scene.id='keep-scene';
  const plate=element(scene,'canvas'); plate.width=W; plate.height=H;
  const ctx=plate.getContext('2d');
  const flames=[[32,1420,93],[907,1420,95],[187,197,29],[754,197,29],[417,182,19],[523,182,19],[211,78,23],[729,77,20]].map(args=>fire(scene,...args));
  const menu=element(scene,'dialog');
  const status=element(scene,'output'); status.dir='auto';
  function control(x,y,size,id,action) {
    const btn=element(scene,'button'); btn.type='button';
    btn.setAttribute('aria-label',$(id).getAttribute('aria-label')||id);
    Object.assign(btn.style,{left:pct(x,W),top:pct(y,H),width:pct(size,W),height:pct(size,H)});
    btn.onclick=action||(()=>$(id).click());
    return btn;
  }
  const roll=control(466,1495,252,'dice');
  roll.className='keep-roll';
  const chat=control(111,1564,108,'btn-g-chat');
  const reactions=$('btn-emoji')?control(831,1564,108,'btn-emoji'):null;
  const seatsUI=Array.from({length:4},()=>{
    const btn=element(scene,'button');
    btn.type='button';btn.className='pc-hit';btn.hidden=true;
    btn.onclick=null;btn.hidden=true;btn.disabled=true;btn.style.pointerEvents='none';btn.style.display='none';
    return btn;
  });
  const settings=control(470,243,94,'btn-g-settings',()=>{
    menu.replaceChildren(); menu.dir=document.documentElement.dir;
    for(const id of ['g-code','btn-g-settings','btn-g-sound','btn-gift','btn-g-rewards','btn-g-themes','btn-g-exit']){
      const src=$(id);
      if(!src||src.hidden||src.disabled) continue;
      const item=element(menu,'button');
      item.textContent=id==='g-code' ? '⧉  '+$('g-code-text').textContent : src.getAttribute('aria-label')||src.textContent;
      item.onclick=()=>{menu.close();src.click();};
    }
    const close=element(menu,'button'); close.textContent='×'; close.onclick=()=>menu.close();
    menu.showModal();
  });
  menu.onclick=e=>{if(e.target===menu) menu.close();};
/* CX_P03_SETTINGS_RESTORED */
  function syncSettingsHit(){
    const landscape=matchMedia('(min-aspect-ratio: 1/1)').matches;
    settings.style.pointerEvents=landscape?'none':'auto';
    settings.style.display=landscape?'none':'';
    settings.style.visibility=landscape?'hidden':'visible';
  }
  syncSettingsHit();

  let world, island=null, islandLoading=false, islandSerial=0,islandCamera=null;
  
  // CX_MULTI_ISLAND_V6

  const islandID='four-kingdoms';

  const islandPref='crownix.map.fourKingdoms';

  

  const supportedIslandID=id=>
      id===islandID;

  function selectedIslandID(){

      if(!islandSupported())return null;

      const id=window.RoyalMemory?.boardSkin?.();

      return supportedIslandID(id)?id:null;
  }

  const islandSupported=()=>!document.body.classList.contains('arena');
  const sayIsland=(ar,en)=>document.documentElement.lang==='en'?en:ar;
  function canSwitchIsland(){
    return api.active&&!b.disposed&&!b.busy&&!b._duelOn&&!b._building;
  }
  function islandPreference(){
    return selectedIslandID();
  }
  async function selectIsland(enable,button){
    
    const requested =
        enable===true
        ? selectedIslandID() || islandID
        : enable===false ? null : enable;

    if(
        !islandSupported() ||
        islandLoading ||
        requested===(island?.kind??null)
    )return;

    if(requested && !supportedIslandID(requested)){
        return;
    }

    enable=!!requested;

    if(!canSwitchIsland()){
      if(button)button.textContent=sayIsland('انتظر انتهاء الحركة ثم حاول','Wait until the movement is complete');
      return;
    }
    const serial=++islandSerial;
    islandLoading=true;
    if(button){button.disabled=true;button.textContent=sayIsland('جارٍ تحميل الخريطة…','Loading map…');}
    let next=null;
    try{
      if(enable){
        
        const module=await import('./four-kingdoms.js?v=8.17.61&island=ao-v66-20261226-210946');
        next=await module.createIslandWorld(b);

        if(!next || next.kind!==requested){
            next?.dispose?.();
            next=null;
            throw new Error("Island identity mismatch");
        }

        if(selectedIslandID()!==requested){
            next.dispose();
            next=null;
            return;
        }

        next.cxFrameCamera=module.frameCamera;

        if(serial!==islandSerial||!canSwitchIsland()){next.dispose();next=null;if(button)button.textContent=sayIsland('انتظر انتهاء الحركة ثم حاول','Wait until the movement is complete');return;}
      }
      
      const oldIsland=island;
      const oldCamera=islandCamera;

      islandCamera=next?.cxFrameCamera??null;

      island=next;
      try{cards();}catch(error){
        
        island=oldIsland;
        islandCamera=oldCamera;

        if(next)next.dispose();
        delete scene.dataset.realm;
        cards();
        throw error;
      }
      b.layout();
      
      if(menu.open)menu.close();
      frame.dispatchEvent(new CustomEvent('crownix:map-changed',{detail:{map:requested||'default'}}));
      
      delete frame.dataset.islandError;

      retryIslandAt=0;

      console.info(
          "[CROWNIX] Active map:",
          requested||"default"
      );

      b.dirty=true;
    }catch(error){
      console.error('Four Kingdoms Island:',error);
      frame.dataset.islandError=String(error?.message||error);
      if(button)button.textContent=sayIsland('تعذر تحميل الجزيرة — اضغط للمحاولة','Island unavailable — click to retry');
    }finally{
      if(serial===islandSerial){islandLoading=false;if(button)button.disabled=false;}
    }
  }
  const layout=[[69,71,232],[651,71,814],[651,1290,814],[69,1290,232]];

  function metal(y,h){
    const g=ctx.createLinearGradient(0,y-h/2,0,y+h/2);
    for(const [t,c] of [[0,'#fff2a7'],[.16,'#f9ba50'],[.42,'#9b541b'],[.66,'#ffe395'],[.84,'#b26929'],[1,'#fee194']])g.addColorStop(t,c);
    return g;
  }
  function panel(x,y,w,h){
    ctx.save();
    const fill=ctx.createLinearGradient(0,y-h/2,0,y+h/2);
    fill.addColorStop(0,'#363342');fill.addColorStop(.52,'#14131c');fill.addColorStop(1,'#050712');
    ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,h/2);
    ctx.shadowColor='#070914cf';ctx.shadowBlur=14;ctx.shadowOffsetY=9;
    ctx.fillStyle=fill;ctx.fill();ctx.shadowColor='transparent';
    ctx.strokeStyle='#331808';ctx.lineWidth=10;ctx.stroke();
    ctx.strokeStyle=metal(y,h);ctx.lineWidth=6;ctx.stroke();
    ctx.beginPath();ctx.roundRect(x-w/2+7,y-h/2+7,w-14,h-14,h/2-7);
    ctx.lineWidth=1.5;ctx.strokeStyle='#ffd28a62';ctx.stroke();ctx.restore();
  }
  function badge(slot,color,x,y,label,sx,sy){
    const active=slot.classList.contains('active');
    const counting=slot.classList.contains('counting');
    const duration=parseFloat(slot.style.getPropertyValue('--dur'));
    const fraction=counting&&duration>0?Math.min(1,Math.max(0,(+slot.dataset.dl-Date.now())/duration)):1;
    const pc=window.PlayerCard,person=pc.player(color),photo=pc.image(color);
    const accent=window.Catalog.FRAME_COLORS[person?.skin?.frame];
    if(active){
      ctx.save();ctx.shadowColor='#ffac27';ctx.shadowBlur=23;ctx.fillStyle='#ffb035';
      ctx.beginPath();ctx.roundRect(x-48,y-46,313,92,46);ctx.fill();ctx.restore();
    }
    panel(x+108,y,311,91);
    ctx.save();
    ctx.beginPath();ctx.arc(x,y,55,0,Math.PI*2);ctx.clip();
    if(photo)ctx.drawImage(photo,x-56,y-56,112,112);
    else if(!hasArt||(person&&!person.bot&&!person.ghost)){
      const fill=ctx.createRadialGradient(x,y,5,x,y,56);
      fill.addColorStop(0,colors[color]);fill.addColorStop(1,'#181324');ctx.fillStyle=fill;
      ctx.fillRect(x-56,y-56,112,112);ctx.font='71px system-ui';ctx.textAlign='center';
      ctx.fillStyle='#ffe2aa';ctx.fillText(person?pc.emoji(person):"♞",x,y+24);
    }else ctx.drawImage(art,sx-63,sy-63,126,126,x-56,y-56,112,112);
    ctx.restore();
    ctx.save();
    ctx.beginPath();ctx.arc(x,y,55,0,Math.PI*2);ctx.lineWidth=6;
    ctx.strokeStyle=accent||metal(y,111);ctx.stroke();
    if(accent){
      for(let n=0;n<8;n++){
        const a=n*Math.PI/4;
        ctx.save();ctx.translate(x+55*Math.cos(a),y+55*Math.sin(a));ctx.rotate(a+.785);
        ctx.fillStyle=metal(0,10);ctx.fillRect(-4,-4,8,8);ctx.restore();
      }
    }
    ctx.beginPath();ctx.arc(x,y,50,0,Math.PI*2);ctx.lineWidth=3;
    ctx.strokeStyle=colors[color];ctx.stroke();
    if(active){
      ctx.save();
      ctx.shadowColor='#ff9c14';ctx.shadowBlur=12;
      ctx.beginPath();ctx.arc(x,y,61,-Math.PI/2,Math.PI*(2*fraction-.5));
      ctx.strokeStyle='#fff4a3';ctx.lineWidth=5;ctx.lineCap='round';ctx.stroke();
      ctx.restore();
    }
    const name=slot.querySelector('.chip-name').textContent.replace(/🤖/gu,'').trim();
    ctx.font='bold 32px system-ui';ctx.fillStyle=active?'#fff2a6':'#fff2d9';ctx.textAlign='center';
    ctx.fillText(name,label,y-7,166);
    const level=person?.card?.level;
    if(level){
      ctx.beginPath();ctx.roundRect(x-24,y+32,48,29,11);ctx.fillStyle=metal(y+46,30);ctx.fill();
      ctx.fillStyle='#251327';ctx.font='900 24px system-ui';ctx.fillText(String(level),x,y+55,42);
      ctx.fillStyle='#f9d394';ctx.font='bold 23px system-ui';ctx.fillText(pc.rank(level),label-45,y+26,82);
    }else{
      ctx.fillStyle='#05040a';ctx.strokeStyle='#966c3a';ctx.lineWidth=1.6;
      ctx.beginPath();ctx.roundRect(label-87,y+9,82,14,7);ctx.fill();ctx.stroke();
      ctx.fillStyle=active?metal(y+16,11):colors[color];
      ctx.beginPath();ctx.roundRect(label-85,y+11,78*fraction,10,5);ctx.fill();
    }
    slot.querySelectorAll('.chip-pips i').forEach((pip,j)=>{
      const on=pip.classList.contains('on');
      const dx=label+12+22*j;
      ctx.beginPath();ctx.moveTo(dx,y+6);ctx.lineTo(dx+8,y+16);ctx.lineTo(dx,y+26);ctx.lineTo(dx-8,y+16);ctx.closePath();
      ctx.fillStyle=on?colors[color]:'#302a32';ctx.fill();
      ctx.strokeStyle=on?'#ffeb94':'#8a734f';ctx.lineWidth=1.7;ctx.stroke();
    });
    ctx.restore();
  }
  /* CX_MAP_SWITCH_11142 */
  let cxMapDeferred=false;

  function cxMapSwitchSafe(){
    return api.active &&
      !b.disposed &&
      !b.busy &&
      !b._duelOn &&
      !b._building &&
      !b._draining &&
      !(b._pending?.length) &&
      !(b.anims?.length);
  }

  function cards(){
    const selected=window.RoyalMemory?.boardSkin?.();
    
    let realm=island
        ? island.kind
        : supportedIslandID(selected)
            ? b.theme
            : selected||b.theme;

    const cxCurrentRealm=scene.dataset.realm;

    if(cxCurrentRealm &&
       cxCurrentRealm!==realm &&
       (cxCurrentRealm==='ocean'||realm==='ocean') &&
       !cxMapSwitchSafe()){

      cxMapDeferred=true;
      realm=cxCurrentRealm;

    }else{
      cxMapDeferred=false;
    }

    if(scene.dataset.realm!==realm){
      if(!island&&supportedIslandID(world?.kind)){
        const previous=world;previous.deactivate();
        try{world=createWorld(b,realm);previous.dispose();}
        catch(error){world=previous;previous.activate();throw error;}
      }else{
        const next=island||createWorld(b,realm);
        if(world!==next){world?.dispose();world=next;if(world===island)island?.activate();}
      }
      if(island){
        for(const disc of bases.values())disc.visible=false;
        for(const light of lights.values())light.visible=false;
      }
      cxAQReset();

      if(realm!=='ocean' && world && !island){
        cxAQ.index=cxAQ.levels.length-1;
      }

      /* CX_WORLD_LIFECYCLE_111351 */
      const cxWasOcean=scene.dataset.realm==='ocean';

      scene.dataset.realm=realm;

      if(cxWasOcean || realm==='ocean' || cxUnifiedWorld()){
        cxPowerLastInput=performance.now();
        cxPowerMode='active';

        delete scene.dataset.oceanPower;

        if(cxPowerEnabled()){
          scene.dataset.oceanPower='active';
          cxPowerWake();
        }
      }
      api.resize();
      settings.style.top=pct(world?71:243,H);syncSettingsHit();
      chat.style.left=pct(world?406:111,W);
      /* CX_HIDE_REACTIONS_BTN */ if(reactions)reactions.style.display="none";if(reactions)reactions.style.left=pct(world?535:831,W);
      if(reactions)reactions.style.top=pct(world?1290:1564,H);
      chat.style.top=pct(world?1290:1564,H);
      b.dirty=true;
    }
    syncSettingsHit();
    ctx.clearRect(0,0,W,H);
    if(world){
      for(const [x,y] of [[470,71],[406,1290],[535,1290]]){
        if(x===535)continue;
        panel(x,y,94,94);
        ctx.fillStyle='#ffd37a';ctx.textAlign='center';ctx.font='bold 65px system-ui';
        if(!hasArt){
          ctx.fillText(y===1290?'…':'⚙',x,y+18);
        }else if(y===1290){
          ctx.save();ctx.beginPath();ctx.arc(x,y,44,0,Math.PI*2);ctx.clip();
          ctx.drawImage(art,(x===406?111:831)-46,1518,92,92,x-44,y-44,88,88);ctx.restore();
         }else{
          ctx.save();ctx.beginPath();ctx.arc(x,y,43,0,Math.PI*2);ctx.clip();
          ctx.drawImage(art,427,200,86,86,x-43,y-43,86,86);ctx.restore();
        }
      }
    }else{
      ctx.drawImage(art,0,0,W,H);
      if(!reactions){
        // Cover the baked-in shortcut with adjacent border texture.
        ctx.drawImage(art,758,1498,130,8,766,1499,130,130);
      }
      lanes(ctx,art,b.k);
    }
    document.querySelectorAll('#pods .pod').forEach((slot,i)=>{
      const chip=slot.querySelector('.chip');
      const hit=seatsUI[i];
      if(!chip){hit.hidden=true;return}
      const color=chip.dataset.color;
      const [x,y,label]=(world?layout:seats)[i], [sx,sy]=seats[portraits[color]];
      hit.hidden=true;hit.style.pointerEvents='none';hit.style.display='none';
      hit.dataset.color=color;
      hit.setAttribute('aria-label',chip.querySelector('.chip-name').textContent.replace(/🤖/gu,'').trim());
      Object.assign(hit.style,{left:pct(x+108,W),top:pct(y,H),width:pct(322,W),height:pct(112,H)});
      if(world)return badge(chip,color,x,y,label,sx,sy);
      ctx.save();
      ctx.beginPath();ctx.arc(x,y,65,0,Math.PI*2);ctx.clip();
      ctx.drawImage(art,sx-66,sy-66,132,132,x-66,y-66,132,132);
      ctx.restore();
      ctx.save();
      ctx.fillStyle=colors[color];ctx.fillRect(x+52,y+51,166,4);
      if(chip.classList.contains('active')){
        ctx.shadowColor='#ff8d00';ctx.shadowBlur=13;
        ctx.strokeStyle='#fff6a5';ctx.lineWidth=6;
        const frac=chip.classList.contains('counting')?Math.min(1,Math.max(.001,(+chip.dataset.dl-Date.now())/parseFloat(chip.style.getPropertyValue('--dur')))):1;
        ctx.beginPath();ctx.arc(x,y,70,-Math.PI/2,Math.PI*(2*frac-.5));ctx.stroke();
      }
      ctx.restore();
      ctx.font='bold 37px system-ui'; ctx.textAlign='center'; ctx.fillStyle='#ffeaca';
      const name=chip.querySelector('.chip-name').textContent.replace(/🤖/gu,'').trim();
      ctx.fillText(name,label,y-7,143);
      chip.querySelectorAll('.chip-pips i').forEach((pip,j)=>{
        ctx.fillStyle=pip.classList.contains('on')?colors[color]:'#59585a';
        ctx.beginPath();ctx.arc(label+29*(j-1.5),y+23,10,0,Math.PI*2);ctx.fill();
      });
    });
  
    /* CX_LS_MINIMAL_HUD_SYNC */
    try {
      let hud = document.getElementById('cx-ls-hud');
      if (!hud) {
        hud = document.createElement('div');
        hud.id = 'cx-ls-hud';
        hud.innerHTML = '<div id="cx-ls-players"></div><button id="cx-ls-settings" type="button" aria-label="الإعدادات"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button><button id="cx-ls-chat" type="button" aria-label="الدردشة"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg></button>';
        scene.appendChild(hud);
        hud.querySelector('#cx-ls-settings').addEventListener('click', () => settings.click());
        hud.querySelector('#cx-ls-chat').addEventListener('click', (ev) => { ev.stopPropagation(); const btn = ev.currentTarget; const sheet = document.getElementById('chat-sheet-mobile'); const modal = document.getElementById('modal-chat'); const scrim = document.getElementById('chat-sheet-scrim'); const isOpen = !!((sheet && sheet.classList.contains('open')) || (modal && !modal.hidden)); const real = document.getElementById('btn-g-chat'); if (isOpen) { if (sheet) { sheet.classList.remove('open'); sheet.hidden = true; } if (modal) modal.hidden = true; if (scrim) scrim.hidden = true; btn.classList.remove('is-open'); } else { if (real) real.click(); setTimeout(() => { if (sheet && !sheet.classList.contains('open') && (!modal || modal.hidden)) { sheet.hidden = false; sheet.classList.add('open'); if (scrim) scrim.hidden = false; } btn.classList.add('is-open'); }, 30); } });
      }
      const chatBtn = hud.querySelector('#cx-ls-chat');
      chatBtn.toggleAttribute('data-unread', chat.hasAttribute('data-unread')); { const _s = document.getElementById('chat-sheet-mobile'); const _m = document.getElementById('modal-chat'); chatBtn.classList.toggle('is-open', !!((_s && _s.classList.contains('open')) || (_m && !_m.hidden))); }

      const list = hud.querySelector('#cx-ls-players');
      const pods = Array.from(document.querySelectorAll('#pods .pod'));
      list.innerHTML = '';
      pods.forEach((slot, i) => {
        const chip = slot.querySelector('.chip');
        if (!chip) return;
        const color = chip.dataset.color || 'gold';
        const hex = colors[color] || '#D4AF37';
        const active = chip.classList.contains('active');
        const name = (chip.querySelector('.chip-name')?.textContent || '').replace(/🤖/gu, '').trim();
        const pips = Array.from(chip.querySelectorAll('.chip-pips i'));
        const onCount = pips.filter(p => p.classList.contains('on')).length;
        const person = window.PlayerCard?.player?.(color);
        const level = person?.card?.level || person?.level || '';
        const rawMedal = person?.card?.medal || person?.card?.badge || person?.card?.emblem || person?.medal || '';
        const medal = rawMedal ? String(rawMedal) : (level ? '🏅' : '');
        const rank = level && window.PlayerCard?.rank ? window.PlayerCard.rank(level) : (active ? 'يلعب الآن' : '');
        const photoUrl = person?.photo || person?.avatarUrl || '';
        const emoji = (person && window.PlayerCard?.emoji) ? window.PlayerCard.emoji(person) : '♞';
        const frac = active && chip.classList.contains('counting')
          ? Math.min(1, Math.max(0.05, (+chip.dataset.dl - Date.now()) / parseFloat(chip.style.getPropertyValue('--dur') || '15000')))
          : (onCount > 0 ? onCount / 4 : 0.15);

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'cx-ls-card' + (active ? ' active' : '');
        card.style.setProperty('--team', hex);
        card.innerHTML =
          '<div class="cx-ls-avatar-wrap" style="--p:' + Math.round(frac * 100) + '" data-low="' + (active && frac < 0.35 ? '1' : '0') + '">' +
            '<div class="cx-ls-avatar">' + (photoUrl ? '<img src="' + photoUrl + '" alt="">' : emoji) + '</div>' +
            (level ? '<span class="cx-ls-lvl">' + level + '</span>' : '') +
          '</div>' +
          '<div class="cx-ls-info">' +
            '<div class="cx-ls-top"><span class="cx-ls-name"></span>' + ((rank || medal) ? '<span class="cx-ls-meta">' + (medal ? '<span class="cx-ls-medal" aria-label="وسام"></span>' : '') + (rank ? '<span class="cx-ls-rank"></span>' : '') + '</span>' : '') + '</div>' +
            '<div class="cx-ls-bar"><i style="width:' + Math.round(frac * 100) + '%"></i></div>' +
            '<div class="cx-ls-pips"><span class="cx-ls-diamonds">' +
              pips.map(p => '<i class="' + (p.classList.contains('on') ? 'on' : '') + '"></i>').join('') +
            '</span><span class="cx-ls-count">' + onCount + '/4</span></div>' +
          '</div>';
        card.querySelector('.cx-ls-name').textContent = name;
        const rk = card.querySelector('.cx-ls-rank'); if (rk) rk.textContent = rank; const md = card.querySelector('.cx-ls-medal'); if (md) md.textContent = medal;
        card.addEventListener('click', () => seatsUI[i]?.click());
        list.appendChild(card);
      });
    } catch (_e) {}
  }
  function sync(){
    roll.disabled=$('dice').disabled;
    roll.setAttribute('aria-label',$('dice').getAttribute('aria-label'));
    status.textContent=$('status').textContent;
    chat.toggleAttribute('data-unread',!!document.querySelector('#btn-g-chat .chat-badge:not([hidden])'));
    cards();
  }
  const observer=new MutationObserver(sync);
  const resizeObserver=new ResizeObserver(()=>{if(api.active)api.resize();});
  const cup=new T.Scene();
  cup.environment=b.scene.environment;
  const light=new T.DirectionalLight(0xffeed7,3);
  light.position.set(-3,6,4); cup.add(light,new T.HemisphereLight(0xfff6ea,0xab6540,1.85));
  const lens=new T.OrthographicCamera(-1.15,1.15,1.15,-1.15,.1,30);
  lens.position.set(1,6+b.dieRestY,2.9); lens.lookAt(0,b.dieRestY,0);
  const tilt = new T.Quaternion();
  const side = new T.Vector3();
  const restore = [];
  const up=new T.Vector3(0,1,0);
  const base=new T.CylinderGeometry(.69,.72,.15,40);
  const lip=new T.TorusGeometry(.66,.026,6,40);
  const brass=new T.MeshStandardMaterial({color:0xeab96c,roughness:.36,metalness:.63});
  const highlight=new T.MeshBasicMaterial({color:0xffec8a});
  const mats=Object.fromEntries(Object.entries(colors).map(([c,v])=>[c,new T.MeshStandardMaterial({color:new T.Color(v).multiplyScalar(.42),roughness:.33,metalness:.42})]));
  const bases=new Map();
  let w,h,interval,previous,shown,rotation;
  function yard(){
    /* CX_OCEAN_ALIGNMENT_P23 */
    const k=world?.kind==='ocean' ||
      scene.dataset.realm==='ocean' ? 1.08 : 1;

    side.set(1,0,0).applyAxisAngle(up,-b.root.rotation.y);
    tilt.setFromAxisAngle(side,world?-.55:-.61);

    for(const [key,t] of Object.entries(b.tokens)){
      if(!bases.has(key)){
        const disc=new T.Mesh(base,mats[t.c]);
        const rim=new T.Mesh(lip,brass);
        rim.rotation.x=-Math.PI/2;
        rim.position.y=.076;
        disc.add(rim);
        bases.set(key,disc);
        b.root.add(disc);
      }

      const disc=bases.get(key);
      disc.visible=t.pos===-1 &&
        !b._duelOn && t.g.visible;

      if(!disc.visible) continue;

      disc.children[0].material=
        b._isLegal(t.c,t.i)?highlight:brass;

      disc.rotation.y=-b.root.rotation.y;
      disc.scale.set(k,k,(world?.71:.54)*k);

      const [x,z]=window.Ludo.coord(t.c,-1,t.i);

      const p=new T.Vector3(x-7.5,0,z-7.5)
        .applyAxisAngle(up,b.root.rotation.y);

      if(!t.turning)
        t.g.rotation.set(
          0,(p.x<0?.97:-.97)-b.root.rotation.y,0
        );

      p.z+=world?.48:.60;

      restore.push([
        t.g,t.g.rotation.clone(),t.g.scale.z
      ]);

      /* CX_OCEAN_FIXED_SCALE_11103 */
      if(scene.dataset.realm!=='ocean') t.g.scale.z*=1.18;
      t.g.quaternion.premultiply(tilt);

      p.applyAxisAngle(up,-b.root.rotation.y);

      t.g.position.x=p.x;
      t.g.position.z=p.z;
      t.shadow.position.x=p.x;
      t.shadow.position.z=p.z;

      disc.position.set(
        p.x*k,.005*k,p.z*k
      );
    }

    for(const [key,disc] of bases)
      if(!b.tokens[key])disc.visible=false;
  }
  // A translucent, rounded tile at the actual board coordinate. It inherits
  // board rotation and perspective. Removing it reveals the untouched artwork.
  const tile=document.createElement('canvas');
  tile.width=tile.height=128;
  const paint=tile.getContext('2d');
  paint.fillStyle='#fff';paint.shadowColor='#fff';paint.shadowBlur=9;
  paint.beginPath();paint.roundRect(10,10,108,108,12);paint.fill();
  paint.strokeStyle='#fff';paint.lineWidth=5;paint.stroke();
  const mask=new T.CanvasTexture(tile);
  const tileGeo=new T.PlaneGeometry(1.09,1.09);
  const tints=Object.fromEntries(Object.entries(colors).map(([c,color])=>[c,
    new T.MeshBasicMaterial({map:mask,color,transparent:true,opacity:.78,depthWrite:false,toneMapped:false})]));
  const lights=new Map();
  function illuminate(){
    const k=world?.kind==='ocean' ||
      scene.dataset.realm==='ocean' ? 1.08 : 1;

    for(const light of lights.values())
      light.visible=false;

    for(const [key,t] of Object.entries(b.tokens)){
      if(!t.g.visible||t.pos<0||
        t.pos>=window.Ludo.FINISH)continue;

      const x=Math.round(t.g.position.x);
      const z=Math.round(t.g.position.z);

      if(Math.min(Math.abs(x),Math.abs(z))>1)
        continue;

      if(t.pos===0){
        const start=window.Ludo.coord(t.c,0,t.i);
        if(x!==start[0]-7.5||
          z!==start[1]-7.5)continue;
      }

      if(!lights.has(key)){
        const light=new T.Mesh(tileGeo,tints[t.c]);
        light.rotation.x=-Math.PI/2;
        b.root.add(light);
        lights.set(key,light);
      }

      const light=lights.get(key);

      light.position.set(x*k,.074*k,z*k);
      light.scale.setScalar(k);
      light.visible=true;
    }
  }

  // A separate stone floor, centred on the encounter, with no track or reserve army.
  const stone=document.createElement('canvas');
  stone.width=stone.height=256;
  const stoneCtx=stone.getContext('2d');
  if(hasArt)stoneCtx.drawImage(art,102,372,236,226,0,0,256,256);
  stoneCtx.strokeStyle='#15121a';stoneCtx.lineWidth=3;stoneCtx.strokeRect(0,0,256,256);
  const floorMap=new T.CanvasTexture(stone);
  floorMap.colorSpace=T.SRGBColorSpace;
  floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping;
  floorMap.repeat.set(50,50);
  const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({map:floorMap,roughness:.86}));
  floor.rotation.x=-Math.PI/2;floor.visible=false;floor.receiveShadow=true;
  b.root.add(floor);
  const night=new T.Color(0x111424);
  const mist=new T.Fog(0x111424,9,24);
  const torch=new T.PointLight(0xff9a40,18,8);
  torch.visible=false;b.root.add(torch);
  function duel(cam){
    const pair=b.duelPair;
    if(!pair)return;
    const hidden=[];
    for(const t of Object.values(b.tokens)){
      if(pair.includes(t))continue;
      for(const obj of [t.g,t.shadow])if(obj.visible){obj.visible=false;hidden.push(obj);}
    }
    for(const disc of bases.values())disc.visible=false;
    for(const light of lights.values())light.visible=false;
    const bg=b.scene.background,fog=b.scene.fog;
    floor.position.copy(pair[0].g.position).lerp(pair[1].g.position,.5);
    floor.position.y=.049;
    torch.position.copy(floor.position);torch.position.y+=3;
    floor.visible=torch.visible=true;
    b.scene.background=night;b.scene.fog=mist;
    try {b.renderer.render(b.scene,cam);}
    finally {
      b.scene.background=bg;b.scene.fog=fog;
      floor.visible=torch.visible=false;
      for(const obj of hidden)obj.visible=true;
    }
  }
  let effect,activeCue;
  function stopFlight(){activeCue=null;effect?.dispose();effect=null}
  function updateFlight(cine){
    const cue=window.RoyalMemory?.cue?.();
    const elapsed=cue?(performance.now()-cue.start)/cue.duration:1;
    if(cine||elapsed>=1||reduced.matches){if(activeCue)stopFlight();return}
    if(activeCue!==cue){
      stopFlight();activeCue=cue;
      import('./dragon-effects.js?v=8.17.61').then(({flight})=>{
        if(activeCue===cue&&api.active&&!b.disposed)effect=flight(b.scene,cue.kind,cue.color);
      }).catch(()=>{});
    }
    effect?.frame(elapsed);
  }
  /* CX_OCEAN_ADAPTIVE_84 */ /* CX_OCEAN_ADAPTIVE_117 */
  const cxAQ={
    levels:[1,1.15,1.25,1.35,1.5],
    index:0,last:0,start:0,
    frames:0,slow:0,good:0,
    cooldown:0,fps:0
  };

  function cxAQReset(){
    cxAQ.index=0;
    cxAQ.last=0;
    cxAQ.start=0;
    cxAQ.frames=0;
    cxAQ.slow=0;
    cxAQ.good=0;
    cxAQ.cooldown=0;
    cxAQ.fps=0;
  }

  /* CX_OCEAN_POWER_11122 */
  /* CX_POWER_IDLE_11126 */
  const cxPowerIdleDelay=3000;
  let cxPowerLastInput=performance.now();
  let cxPowerMode='active';

  /* CX_UNIFIED_WORLD_122 */
  function cxUnifiedWorld(){
    return !!world && !island &&
      !!scene.dataset.realm &&
      new URLSearchParams(location.search)
        .get('unifiedWorld')!=='off';
  }

  function cxPowerEnabled(){
    return api.active &&
      !!world && !island &&
      (scene.dataset.realm==='ocean'||cxUnifiedWorld()) &&
      !b.disposed &&
      !b._cxContextLost &&
      !reduced.matches;
  }

  function cxPowerWake(){
    if(!cxPowerEnabled())return;

    cxPowerLastInput=performance.now();
    cxPowerMode='active';

    if(!document.hidden && !b.disposed){
      b.dirty=true;
    }
  }

  function cxPowerActive(){
    if(!cxPowerEnabled())return true;

    const now=performance.now();

    if(b.busy || b._duelOn ||
       b.anims?.length || b._building){
      cxPowerLastInput=now;
    }

    /* CX_POWER_LIVE_11125 */
    const probe=window.__cxPowerLive;

    if(probe?.active &&
       now-(probe.last||0)>=1000){
      probe.last=now;

      probe.rows.push({
        Second:Math.round((now-probe.start)/1000),
        Busy:Number(b.busy)||0,
        Draining:!!b._draining,
        Pending:b._pending?.length||0,
        Animations:b.anims?.length||0,
        Duel:!!b._duelOn,
        Building:!!b._building,
        IdleSeconds:Number(
          ((now-cxPowerLastInput)/1000).toFixed(2)
        ),
        Mode:now-cxPowerLastInput<cxPowerIdleDelay?'active':'idle',
        Hidden:document.hidden
      });
    }

    const active=now-cxPowerLastInput<cxPowerIdleDelay;

    cxPowerMode=active?'active':'idle';

    if(scene.dataset.oceanPower!==cxPowerMode){
      scene.dataset.oceanPower=cxPowerMode;
    }

    return active;
  }

  function cxPowerVisibility(){
    if(!document.hidden)cxPowerWake();
  }

  function cxAQSample(cine){
    if(cxPowerEnabled() && !cxPowerActive()){
      cxAQ.last=0;
      cxAQ.start=0;
      cxAQ.frames=0;
      cxAQ.slow=0;
      cxAQ.good=0;
      return;
    }
    /* CX_OCEAN_DIAG_1101 */
    if(scene.dataset.realm==='ocean'){
      const d=window.__cxAQDiag;

      if(d&&d.active){
        d.calls++;

        const reasons=[];
        const params=new URLSearchParams(location.search);

        if(!api.active)reasons.push('inactive');
        if(!world)reasons.push('no-world');
        if(island)reasons.push('island');
        if(document.hidden)reasons.push('hidden');
        if(cine)reasons.push('cine');
        if(b.busy)reasons.push('busy');
        if(reduced.matches)reasons.push('reduced-motion');
        if(params.get('aa')==='off')reasons.push('aa-off');
        if(params.get('oceanQuality')==='low')reasons.push('quality-low');

        if(reasons.length){
          for(const reason of reasons){
            d.blocked[reason]=(d.blocked[reason]||0)+1;
          }
        }else{
          d.eligible++;
        }

        d.state={
          fps:cxAQ.fps,
          index:cxAQ.index,
          frames:cxAQ.frames,
          good:cxAQ.good,
          slow:cxAQ.slow,
          busy:!!b.busy,
          cooldown:Math.max(0,cxAQ.cooldown-performance.now())
        };
      }
    }
    if(!api.active||!world||island||
       (scene.dataset.realm!=='ocean'&&!cxUnifiedWorld())||
       document.hidden||cine||
       b.disposed||b._cxContextLost||
       reduced.matches){
      cxAQ.last=0;
      cxAQ.start=0;
      cxAQ.frames=0;
      cxAQ.slow=0;
      cxAQ.good=0;
      return;
    }

    const params=new URLSearchParams(location.search);

    if(params.get('aa')==='off'||
       params.get('oceanQuality')==='low'){
      return;
    }

    const now=performance.now();

    if(!cxAQ.last||now-cxAQ.last>500){
      cxAQ.last=now;
      cxAQ.start=now;
      cxAQ.frames=0;
      cxAQ.slow=0;
      cxAQ.good=0;
      return;
    }

    const dt=now-cxAQ.last;
    cxAQ.last=now;
    cxAQ.frames++;

    if(dt>33.33)cxAQ.slow++;

    const elapsed=now-cxAQ.start;
    if(elapsed<3000)return;

    /* CX_OCEAN_ADAPTIVE_FIX_1104 */
    cxAQ.fps=cxAQ.frames*1000/elapsed;

    if(scene.dataset.oceanAa){
      try{
        const q=JSON.parse(scene.dataset.oceanAa);
        q.measuredFPS=Number(cxAQ.fps.toFixed(2));
        q.qualityLevel=cxAQ.index;
        q.busy=!!b.busy;
        scene.dataset.oceanAa=JSON.stringify(q);
      }catch{}
    }

    const slowRatio=cxAQ.slow/
      Math.max(1,cxAQ.frames);

    cxAQ.start=now;
    cxAQ.frames=0;
    cxAQ.slow=0;

    if(now<cxAQ.cooldown&&cxAQ.fps>=50&&slowRatio<=.10)return;

        // Never resize the renderer during an active move.
    if(b.busy||b._duelOn||b._building||
       b._draining||b.anims?.length||
       b._pending?.length||b._cxContextLost){
      cxAQ.good=0;
      return;
    }

    const old=cxAQ.index;

    if(cxAQ.fps<50||slowRatio>.10){
      cxAQ.index=Math.max(0,cxAQ.index-1);
      cxAQ.good=0;
    }else if(cxAQ.fps>=57&&slowRatio<.025){
      cxAQ.good++;

      if(cxAQ.good>=4){
        cxAQ.index=Math.min(
          cxAQ.levels.length-1,
          cxAQ.index+1
        );
        cxAQ.good=0;
      }
    }else{
      cxAQ.good=0;
    }

    if(old!==cxAQ.index){
      cxAQ.cooldown=now+(cxAQ.index<old?30000:12000);
      api.resize();
    }
  }

  // The normal board and duel share these lamps. Reuse their shadow map,
  // and restore the exact light state even if the renderer throws.
  const [sun,fill]=b.scene.children.filter(o=>o.isDirectionalLight);
  const sunPos=new T.Vector3(),sunTint=new T.Color(),fillTint=new T.Color();
  function renderTable(r,cam){
    if(scene.dataset.realm!=='royal'||!sun||!fill||!world?.sunPosition)return r.render(b.scene,cam);
    sunPos.copy(sun.position);
    sunTint.copy(sun.color);
    fillTint.copy(fill.color);
    const power=fill.intensity;
    try{
      sun.position.copy(world.sunPosition);
      sun.color.setHex(0xffdda6);
      fill.color.setHex(0xe0eeff);
      fill.intensity=1.28;
      r.render(b.scene,cam);
    }finally{
      sun.position.copy(sunPos);
      sun.color.copy(sunTint);
      fill.color.copy(fillTint);
      fill.intensity=power;
    }
  }

  function fitSky(cam){
    // Preserve the portrait projection within the HUD. In landscape the
    // available width allows a lower viewpoint over the floating islands.
    const aspect=w/h, portraitAspect=W/H, axis=700/H;
    if(aspect<=portraitAspect){
      const d=73, slope=.88, fy=54*d/slope*scene.clientHeight/H;
      cam.position.set(0,.075+d*slope,d*Math.sqrt(1-slope*slope));
      cam.fov=2*Math.atan(h/(2*fy))*180/Math.PI;
      cam.setViewOffset(w,h,0,(.5-axis)*scene.clientHeight,w,h);
      cam.aspect=aspect*fy/(57*d*scene.clientWidth/W);
    }else{
      const wide=T.MathUtils.smoothstep(aspect,portraitAspect,1.65);
      const d=73-41*wide;
      const scale=Math.min(.078,54/(.88*H)+.044*(aspect-portraitAspect));
      const slope=Math.min(.88,.033/scale*(1-.15*wide));
      cam.position.set(0,.075+d*slope,d*Math.sqrt(1-slope*slope));
      cam.fov=2*Math.atan(1/(2*d*scale))*180/Math.PI;
      cam.setViewOffset(w,h,0,(.5-axis-.032*wide)*h,w,h);
      cam.aspect=aspect;
    }
    cam.lookAt(0,.075,0);
    cam.updateProjectionMatrix();
  }

  /* CX_P05B_TOUCH */
  const cxTouch = (()=>{
    const el=b.canvas, points=new Map();
    /* CX_P05E_UNIFIED */
    let yaw=0, pitch=0, zoom=1, base=null, moved=false, previous=null;
    const target=new T.Vector3();
    /* CX_P05D_PAN */
    let panX=0,panY=0;
    const shift=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3();
    const axis=new T.Vector3(0,1,0);
    const ready=()=>api.active&&!b.disposed&&!b.busy&&!b.duelPair&&b.activeCamera===b.camera;
    function control(e){if(!api.active||b.disposed)return; e.detail.available=true;e.detail.locked=!ready();if(e.detail.reset&&ready()){yaw=0;pitch=0;zoom=1;panX=panY=0;apply();e.detail.done=true;}}
    function apply(){
      if(!base)return;
      const cam=b.camera;
      const offset=base.position.clone().sub(target);
      const radius=offset.length();
      const azimuth=Math.atan2(offset.x,offset.z)+yaw;
      const elevation=T.MathUtils.clamp(
        Math.asin(T.MathUtils.clamp(
          offset.y/Math.max(radius,.0001),-1,1
        ))+pitch,
        .35,
        Math.PI/2-.001
      );
      const r=radius*Math.cos(elevation);
      cam.position.set(Math.sin(azimuth)*r,Math.sin(elevation)*radius,Math.cos(azimuth)*r).add(target);
      cam.up.copy(base.up);cam.lookAt(target);
      cam.zoom=base.zoom*zoom;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      right.setFromMatrixColumn(cam.matrixWorld,0);up.setFromMatrixColumn(cam.matrixWorld,1);
      const distance=cam.position.distanceTo(target);
      const span=2*distance*Math.tan(T.MathUtils.degToRad(cam.fov/2))/cam.zoom;
      shift.copy(right).multiplyScalar(-panX*span*cam.aspect).addScaledVector(up,panY*span);
      /* CX_P05E_R2_FIXED_CENTER */ cam.updateMatrixWorld(true);b.dirty=true;
    }
    function capture(){
      const cam=b.camera;
      target.set(0,island&&world===island?0:.075,0);
      base={position:cam.position.clone(),up:cam.up.clone(),zoom:1};
      apply();
    }
    function sample(){
      const a=[...points.values()];
      if(a.length<2)return a[0]?{x:a[0].x,y:a[0].y}:null;
      const dx=a[1].x-a[0].x,dy=a[1].y-a[0].y;
      return {distance:Math.max(1,Math.hypot(dx,dy)),angle:Math.atan2(dy,dx),x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};
    }
    function down(e){
      if(!ready()||e.button!==0||points.size>=2)return;
      if(!points.size)moved=false;
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(points.size>1)moved=true;
      previous=sample();
      try{el.setPointerCapture(e.pointerId);}catch(_){}
    }
    function pan(dx,dy){
      panX=0;
      panY=0;
    }
    function move(e){
      if(!points.has(e.pointerId))return;
      if(!ready()){moved=true;points.set(e.pointerId,{x:e.clientX,y:e.clientY});previous=sample();return;}
      const old=previous;
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const next=sample();
      if(!old||!next)return;
      if(next.distance&&old.distance){
        zoom=T.MathUtils.clamp(zoom*next.distance/old.distance,.6,2.5);
        /* Fixed center: no two-finger translation. */
        yaw-=Math.atan2(Math.sin(next.angle-old.angle),Math.cos(next.angle-old.angle));
        moved=true;
      }else if(next.x!==undefined&&old.x!==undefined){
        const dx=next.x-old.x,dy=next.y-old.y;
        if(!moved&&Math.hypot(dx,dy)<8)return;
        moved=true;
        /* CX_P05E_R3_ORBIT_PITCH */
        yaw-=dx*.006;

        if(base){
          const delta=base.position.clone().sub(target);
          const radius=Math.max(.0001,delta.length());
          const baseElevation=Math.asin(
            T.MathUtils.clamp(delta.y/radius,-1,1)
          );

          const minElevation=.35;
          const maxElevation=Math.PI/2-.001;

          pitch=T.MathUtils.clamp(
            pitch-dy*.006,
            minElevation-baseElevation,
            maxElevation-baseElevation
          );
        }
        /* Fixed center: rotation only. */
      }
      previous=next;
      if(moved){e.preventDefault();apply();}
    }
    function end(e){
      if(!points.has(e.pointerId))return;
      if(moved||points.size>1||!ready()){
        // Cancel the original picking state before suppressing pointerup.
        b._onPointerCancel?.(e);e.stopImmediatePropagation();
      }
      points.delete(e.pointerId);previous=sample();
      if(!points.size)moved=false;
    }
    function wheel(e){if(!ready())return;e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.6,2.5);apply();}
    const oldTouch=el.style.touchAction;
    function attach(){window.addEventListener('cx:p05c-view',control);el.style.touchAction='none';el.addEventListener('pointerdown',down,true);el.addEventListener('pointermove',move,true);el.addEventListener('pointerup',end,true);el.addEventListener('pointercancel',end,true);el.addEventListener('lostpointercapture',end,true);el.addEventListener('wheel',wheel,{passive:false});}
    function detach(){window.removeEventListener('cx:p05c-view',control);el.style.touchAction=oldTouch;for(const [type,fn] of [['pointerdown',down],['pointermove',move],['pointerup',end],['pointercancel',end],['lostpointercapture',end],['wheel',wheel]])el.removeEventListener(type,fn,type!=='wheel');points.clear();base=null;yaw=0;pitch=0;zoom=1;panX=panY=0;b.camera.zoom=1;b.camera.updateProjectionMatrix();}
    return {capture,attach,detach};
  })();
  const api=b.castle={
    active:false, refresh:toggle,
    resize(){
      b.camera.zoom=1;
      const sky=scene.dataset.realm==='royal';
      const view=sky?b.canvas:scene;
      w=view.clientWidth; h=view.clientHeight;
      if(!w||!h)return;
      /* CX_OCEAN_AA_4 20261226-215647-299 */
      const cxBaseDpr=sky&&!b.low
        ? Math.min(window.devicePixelRatio||1,2,Math.max(1,Math.sqrt(2100000/(w*h))))
        : world&&!b.low?Math.min(window.devicePixelRatio||1,2,Math.sqrt((island&&world===island?1800000:1080000)/(w*h))):originalDpr;
      const cxOcean=!!world&&!island&&scene.dataset.realm==='ocean';
      /* CX_OCEAN_QUALITY_8 */
      const cxQualityParams=new URLSearchParams(location.search);
      const cxHigh=cxOcean&&cxQualityParams.get('oceanQuality')==='high';
      /* CX_OCEAN_BALANCED_83 */
      const cxOn=cxOcean&&!b.low&&
        cxQualityParams.get('oceanQuality')!=='low'&&
        cxQualityParams.get('aa')!=='off';
      const cxCap=Math.sqrt(1500000/(w*h));
      let dpr=cxOn?Math.max(cxBaseDpr,Math.min(cxCap,2,
        Math.max(1.5,window.devicePixelRatio||1))):cxBaseDpr;
      if(cxOcean){
        const cxAdaptiveOn=
          cxQualityParams.get('aa')!=='off'&&
          cxQualityParams.get('oceanQuality')!=='low';

        if(cxAdaptiveOn){
          dpr=Math.min(
            cxAQ.levels[cxAQ.index],
            cxCap
          );
        }else{
          dpr=Math.min(cxBaseDpr,1);
        }
      }
      /* CX_UNIFIED_RESOLUTION_122 */
      if(!cxOcean && cxUnifiedWorld() &&
         cxQualityParams.get('aa')!=='off' &&
         cxQualityParams.get('oceanQuality')!=='low'){

        const factors=[.80,.85,.90,.95,1];
        const original=dpr;

        dpr=Math.min(original,
          Math.max(Math.min(original,1),
            original*factors[cxAQ.index]));

        scene.dataset.cxWorldQuality=JSON.stringify({
          realm:scene.dataset.realm,
          originalDpr:original,
          dpr,
          level:cxAQ.index,
          fps:cxAQ.fps
        });
      }else{
        delete scene.dataset.cxWorldQuality;
      }

      dpr=Math.min(window.devicePixelRatio||1,2);if(b.renderer.getPixelRatio()!==dpr)b.renderer.setPixelRatio(dpr);
      b.renderer.setSize(w,h,false);
      if(cxOcean){
        const gl=b.renderer.getContext();
        const main=gl.getParameter(gl.FRAMEBUFFER_BINDING)===null;
        const report={realm:'ocean',low:!!b.low,enabled:cxQualityParams.get('aa')!=='off'&&cxQualityParams.get('oceanQuality')!=='low',adaptive:true,qualityLevel:cxAQ.index,measuredFPS:cxAQ.fps,
          increased:dpr>cxBaseDpr,baseDpr:cxBaseDpr,dpr,
          css:[w,h],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
          nativeAA:gl.getContextAttributes()?.antialias,
          samples:main?gl.getParameter(gl.SAMPLES):null,
          shadows:b.renderer.shadowMap.enabled};
        scene.dataset.oceanAa=JSON.stringify(report);
        console.info('[CROWNIX] Ocean P4',scene.dataset.oceanAa);
      }else delete scene.dataset.oceanAa;
      if(b._cxP05Atmosphere && b.scene){
    const saved=b._cxP05Atmosphere;
    if(b.scene.fog===saved.appliedFog){
        b.scene.fog=saved.fog;
    }
    if(b.scene.background===saved.appliedBackground){
        b.scene.background=saved.background;
    }
    b._cxP05Atmosphere=null;
}
if(island&&world===island&&islandCamera){
        window._cx3dEnabled=false;
        islandCamera(b.camera,w,h);cxTouch.capture();
        b.cine.aspect=w/h;b.cine.updateProjectionMatrix();b.dirty=true;return;
      }
      if(sky){
        window._cx3dEnabled=false;
        fitSky(b.camera);cxTouch.capture();
        b.cine.aspect=w/h;b.cine.updateProjectionMatrix();b.dirty=true;return;
      }
      // Long lens, with the optical axis passing through the board, above screen centre.
      const cam=b.camera;
      if(w>h){
        window._cx3dEnabled=true;
        const cxC=window._cx3dCam||(window._cx3dCam={yaw:0,pitch:0.66,dist:17.5});
        /* CX_OCEAN_HORIZON_FOG */
/* CX_P05A_R2 */
if(b.scene){
    b._cxP05Atmosphere={
        background:b.scene.background,
        fog:b.scene.fog
    };
    b.scene.background=new T.Color(0x245e8c);
    b.scene.fog=new T.Fog(0x245e8c,30,68);
    b._cxP05Atmosphere.appliedFog=b.scene.fog;
    b._cxP05Atmosphere.appliedBackground=b.scene.background;
}
        cam.clearViewOffset();
        cam.aspect=w/Math.max(1,h);
        cam.fov=38;
        const r=Math.cos(cxC.pitch)*cxC.dist;
        cam.position.set(Math.sin(cxC.yaw)*r,.075+Math.sin(cxC.pitch)*cxC.dist,Math.cos(cxC.yaw)*r);
        cam.lookAt(0,.075,0);
        cam.updateProjectionMatrix();
      }else{
        window._cx3dEnabled=false;
        const d=73, slope=.88, fy=(world?54:50)*d/slope;
        cam.position.set(0,.075+d*slope,d*Math.sqrt(1-slope*slope));cam.lookAt(0,.075,0);
        cam.fov=2*Math.atan(H/(2*fy))*180/Math.PI;
        cam.setViewOffset(W,H,0,H/2-700,W,H);
        cam.aspect=W/H*fy/((world?57:52)*d);cam.updateProjectionMatrix();
      }
      cxTouch.capture();
      b.cine.aspect=w/h;b.cine.updateProjectionMatrix();b.dirty=true;
    },
    render(cam){
      if(!w||!h)return;
      if(rotation!==b.k){rotation=b.k;cards();}
      const cine=cam===b.cine;
      b.staticGroup.visible=false;
      scene.classList.toggle('keep-duel',cine);
      if(b.turnRing)b.turnRing.visible=false;
      cxAQSample(cine);
      world?.frame(cine);updateFlight(cine);
      /* CX_DUEL_ON_MAP */ if(false&&cine&&!island)return duel(cam);
      if(island&&world===island){
        if(island.render)island.render(cam);else b.renderer.render(b.scene,cam);
        // In a memory match there is no dice preview. In a non-memory
        // match keep the existing dice cup render below.
        if(cine||document.body.classList.contains('royal-memory'))return;
      }
      const r=b.renderer;
      try {
        if(!island){
          if(w<=h)yard();
          illuminate();

          /* CX_OCEAN_PROFILER_115 */
          /* CX_OCEAN_GPU_11134 */
          const cxGPU=scene.dataset.realm==='ocean'
            ? window.__cxOceanGPU
            : null;

          if(cxGPU?.active){
            const cxTime=performance.now();

            if(cxTime-(cxGPU.last||0)>=1000){
              cxGPU.last=cxTime;

              const cxInfo=r.info;

              const cxSample={
                second:Math.round(
                  (cxTime-cxGPU.start)/1000
                ),
                geometries:cxInfo.memory.geometries,
                textures:cxInfo.memory.textures,
                programs:cxInfo.programs?.length||0,
                drawCalls:cxInfo.render.calls,
                triangles:cxInfo.render.triangles,
                dpr:r.getPixelRatio(),
                busy:!!b.busy,
                power:scene.dataset.oceanPower||'unknown'
              };

              if(cxGPU.rows.length>=600){
                cxGPU.rows.shift();
              }

              cxGPU.rows.push(cxSample);
            }
          }

          const cxProbe=scene.dataset.realm==='ocean'
            ? window.__cxOceanProfile
            : null;

          if(cxProbe && cxProbe.active &&
             !document.hidden && !cine){

            const cxNow=performance.now();

            r.render(b.scene,cam);

            const cxEnd=performance.now();
            const info=r.info;

            if(cxProbe.first===null){
              cxProbe.first=cxNow;
            }

            if(cxProbe.last!==null){
              cxProbe.gaps.push(cxNow-cxProbe.last);
            }

            cxProbe.last=cxNow;
            cxProbe.frames++;
            cxProbe.calls+=info.render.calls;
            cxProbe.triangles+=info.render.triangles;
            cxProbe.cpu+=cxEnd-cxNow;
            cxProbe.geometries=info.memory.geometries;
            cxProbe.textures=info.memory.textures;
            cxProbe.programs=info.programs?.length||0;

          }else{
            renderTable(r,cam);
          }
        }
      } finally {
        for(const [g,q,z] of restore){g.rotation.copy(q);g.scale.z=z;}
        restore.length=0;

        /* CX_OCEAN_SCHEDULER_116 */
        if(
          api.active &&
          world &&
          !island &&
          !cine &&
          !b.disposed &&
          !document.hidden &&
          !reduced.matches &&
          (scene.dataset.realm==='ocean'||cxUnifiedWorld()) &&
          !b._cxContextLost &&
          frame.offsetWidth && cxPowerActive() &&
          new URLSearchParams(location.search)
            .get('oceanScheduler')!=='legacy'
        ){
          // Continue through the existing board RAF scheduler.
          // The dirty setter deduplicates pending frames.
          b.dirty=true;
        }
      }
      if(document.body.classList.contains('royal-memory'))return;
      shown=b.die.visible;
      if(!shown){b.die.visible=true;b.die.quaternion.copy(b._dieFaceQuat(5));}
      r.autoClear=false;
      r.clearDepth();
      const uw=scene.clientWidth,uh=scene.clientHeight;
      r.setViewport((w-uw)/2+331*uw/W,(h-uh)/2+(H-1495-135)*uh/H,270*uw/W,270*uh/H);
      r.render(cup,lens);
      r.setViewport(0,0,w,h);r.autoClear=true;
      b.die.visible=shown;
    },
    dispose(){
      portrait.removeEventListener('change',toggle);
      unmount();
      floor.removeFromParent();torch.removeFromParent();
      floor.geometry.dispose();floor.material.dispose();floorMap.dispose();
      tileGeo.dispose();mask.dispose();Object.values(tints).forEach(m=>m.dispose());
      base.dispose();lip.dispose();brass.dispose();highlight.dispose();Object.values(mats).forEach(m=>m.dispose());
    }
  };
  let retryIslandAt=0;
  function tick(){
    if(document.hidden||!frame.offsetWidth)return;

    if(cxMapDeferred && cxMapSwitchSafe()){
      cxMapDeferred=false;
      cards();
    }
    if(islandSupported()&&islandPreference()!==(island?.kind??null)&&!islandLoading&&canSwitchIsland()&&Date.now()>=retryIslandAt){
      retryIslandAt=Date.now()+10000;
      selectIsland(islandPreference());
    }
    if(world){if(!reduced.matches)b.dirty=true;}
    else if(!reduced.matches)flames.forEach((draw,i)=>{if(i<2||b.theme==='classic')draw(performance.now())});
    const second=Math.floor(Date.now()/1000);
    if(second!==previous){previous=second;if(document.querySelector('#pods .counting'))cards();}
  }
  function unmount(){
    cxMapDeferred=false;
    if(!api.active)return;
    cxAQReset();
    frame.removeEventListener('pointerdown',cxPowerWake,true);
    frame.removeEventListener('keydown',cxPowerWake,true);
    document.removeEventListener('visibilitychange',cxPowerVisibility);
    delete scene.dataset.oceanPower;
    cxTouch.detach();
    stopFlight();api.active=false; clearInterval(interval);
    islandSerial++;islandLoading=false;world?.dispose();world=null;island=null;delete scene.dataset.realm;
    window.removeEventListener("portrait-ready",cards);
    window.removeEventListener("royal-board-change",cards);
    observer.disconnect();resizeObserver.disconnect();
    menu.close();frame.remove();b.viewport.classList.remove('keep-live');
    b.host.append(b.canvas); b.root.add(b.die,b.dieShadow);
    for(const disc of bases.values())b.root.remove(disc);
    bases.clear();
    for(const light of lights.values())light.removeFromParent();
    lights.clear();
    scene.classList.remove('keep-duel');
    b.staticGroup.visible=true;b.camera.clearViewOffset();
    if(!b.disposed)b.renderer.setPixelRatio(originalDpr);
    b.viewport.querySelector('.stage').inert=false;
    b.viewport.querySelector('.game-bar').inert=false;
    b._resize();if(!b.busy)b.layout();
  }
  function toggle(){
    if(api.active&&!b.disposed){cards();return}
    if(api.active||b.disposed)return;
    api.active=true;cxTouch.attach();b.viewport.append(frame);scene.append(b.canvas);
    b.viewport.classList.add('keep-live');
    b.viewport.querySelector('.stage').inert=true;
    b.viewport.querySelector('.game-bar').inert=true;
    cup.add(b.die,b.dieShadow);
    for(const id of ['pods','dice','status','btn-g-chat'])observer.observe($(id),{attributes:true,childList:true,characterData:true,subtree:true});
    window.addEventListener("portrait-ready",cards);
    window.addEventListener("royal-board-change",cards);
    resizeObserver.observe(scene);resizeObserver.observe(b.canvas);api.resize();sync();
    frame.addEventListener('pointerdown',cxPowerWake,true);
    frame.addEventListener('keydown',cxPowerWake,true);
    document.addEventListener('visibilitychange',cxPowerVisibility);
    cxPowerWake();
    interval=setInterval(tick,reduced.matches?1000:50);

  }
  toggle();
  portrait.addEventListener('change',toggle);
}
