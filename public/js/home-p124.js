/* CROWNIX P12.4 | Enhance the existing menu in place. */
(()=>{
 'use strict';
 const id=n=>document.getElementById(n),menu=id('screen-menu');
 if(!menu||menu.dataset.royalHome||!menu.classList.contains('cx-land-menu'))return;
 const find=s=>menu.querySelector(s),el=(type,cls,txt)=>{const n=document.createElement(type);n.className=cls;if(txt)n.textContent=txt;return n};
 const top=find('.cx-top-hud'),nav=find('.cx-left-nav'),tools=find('.cx-mini-tools'),stage=id('cx-menu-horse-stage'),shop=id('btn-style'),card=id('menu-profile-card'),meta=find('.cx-player-meta');
 if(![top,nav,tools,stage,shop,card,meta,id('menu-coins'),id('menu-gems'),id('menu-xp')].every(Boolean))return;
 const symbols={
 shop:'<path d="M3 10v11h18V10M2 10l2-7h16l2 7M2 10q2 4 5 0 2 4 5 0 3 4 5 0 3 4 5 0M9 21v-6h6v6M7 10l1-7M17 10l-1-7"/>',
 people:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 5 0 0114 0v2M16 4a4 4 0 010 8m2 3q4 1 4 6"/>',
 sound:'<path d="M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 muted:'<path d="M3 9h4l6-5v16l-6-5H3zM16 9l6 6m0-6l-6 6"/>',
 help:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 116 0c0 3-3 2-3 5m0 3v.1"/>',
 gem:'<path fill="#7954cf" stroke="#d7b7ff" d="M2 9l5-6h10l5 6-10 13z"/><path fill="#bb9aff" stroke="#eadfff" d="M2 9h20L12 3z"/><path fill="#9975ff" stroke="#e3caff" d="M8 9l4 13 4-13-4-6z"/>',
 gear:'<circle cx="12" cy="12" r="4"/><path d="M10 2h4l1 3 3 1 3-1 2 4-3 2v2l3 2-2 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-2-4 3-2v-2L1 9l2-4 3 1 3-1z"/>',
 crown:'<path fill="currentColor" d="M2 6l5 5 5-8 5 8 5-5-2 11H4z"/><path d="M5 21h14"/>'
 };
 function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round'}))svg.setAttribute(k,v);
 svg.innerHTML=symbols[name];return svg}
 const brand=el('div','cr-brand');brand.append(icon('crown'),el('b','','CROWNIX'));brand.dir='ltr';
 top.append(brand);
 const name=el('b','cr-name');name.dir='auto';meta.prepend(name);
 const level=id('menu-level');if(level)meta.append(level);
 const xp=id('menu-xp');xp.setAttribute('aria-hidden','true');
 const progress=el('div','cr-progress');meta.append(progress);progress.append(xp);
 const gem=find('.cx-pill--gems .cx-pill-ico');gem?.replaceChildren(icon('gem'));
 const gear=find('#btn-settings .cx-menu-btn-ico');gear?.replaceChildren(icon('gear'));
 const texts=[['كلاسيك','Classic'],['باتل','Battle'],['الإسطبل','Stable'],['الإعدادات','Settings']];
 const subtitles=[['العب مع أصدقائك','Play with friends'],['تحدَّ الفرسان','Challenge riders'],['اختر حصانك','Choose your horse'],['الصوت والعرض','Sound and display']];
 const buttons=[...nav.querySelectorAll('.cx-menu-btn')];
 const labels=buttons.map((btn,i)=>{
  const t=btn.lastElementChild,wrap=el('span','cr-label'),hint=el('small','');
  wrap.append(t,hint);btn.append(wrap);
  if(btn.hasAttribute('data-open-stable'))btn.dataset.cxBound='1';
  return [t,hint]
 });
 shop.hidden=false;shop.removeAttribute('aria-hidden');shop.classList.add('cx-mini-btn');tools.prepend(shop);
 const utilities=[[shop,'shop','المتجر','Store'],[id('btn-join'),'people','الغرف','Rooms'],[id('btn-sound'),'sound','الصوت','Sound'],[id('btn-help'),'help','المساعدة','Help'],[id('btn-admin'),'crown','الإدارة','Admin']].filter(a=>a[0]);
 for(const [btn,key] of utilities){
   btn.dataset.cxBound='1';
   const graphic=icon(key);btn.append(graphic,el('span','cr-tool-label'));
   if(key==='sound')btn.append(icon('muted'));
 }
 function language(){
   const en=document.documentElement.lang.startsWith('en'),j=en?1:0;
   labels.forEach(([t,h],i)=>{if(!texts[i])return;t.textContent=texts[i][j];h.textContent=subtitles[i][j]});
   for(const [b,,ar,english] of utilities){
     const s=en?english:ar;b.title=s;b.setAttribute('aria-label',s);b.querySelector('.cr-tool-label').textContent=s;
   }
   card.setAttribute('aria-label',en?'Change avatar':'تغيير الصورة الشخصية');
   nav.setAttribute('aria-label',en?'Main menu':'القائمة الرئيسية');
 }
 for(const button of [card,...top.querySelectorAll('.cx-pill')]){
   if(button!==card){
     button.dataset.cxBound='1';
     button.addEventListener('click',()=>shop.click());
   }
   button.setAttribute('role','button');button.tabIndex=0;
   button.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();button.click()}});
 }
 const write=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value};
 function sync(){
   const text=n=>id(n)?.textContent?.trim();
   write(name,text('hudPlayerName')||text('menu-title')||(document.documentElement.lang==='en'?'Knight':'فارس المملكة'));
   name.title=name.textContent;
   const percent=parseFloat(id('hudXpFill')?.style.width||xp.style.width||'0');
   progress.style.setProperty('--cr-xp',Math.max(0,Math.min(100,percent||0))+'%');
   if(text('hudLevel'))write(level,text('hudLevel'));
   for(const [key,src] of [['menu-coins','hudCoins'],['menu-gems','hudGems']]){
     const raw=text(src);if(!raw)continue;
     const target=id(key);target.title=raw;
     if(target.dataset.crAmount!==raw){
       const amount=Number(raw.replaceAll(',',''));
       const compact=Number.isFinite(amount)&&amount>=1000?new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(amount):raw;
       target.dataset.crAmount=raw;write(target,compact)
     }
   }
   const sound=id('btn-sound'),on=id('tg-sfx')?.getAttribute('aria-checked')!=='false';
   sound?.setAttribute('aria-pressed',String(on));
 }
 const observer=new MutationObserver(sync);
 for(const key of ['hudCoins','hudGems','hudLevel','hudXpFill','hudPlayerName','tg-sfx']){
  const n=id(key);if(n)observer.observe(n,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-checked','style']})
 }
 new MutationObserver(()=>{language();sync()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 language();sync();
 menu.dataset.royalHome='124';
 // Forward container resizes to the existing Three.js resize handler, including return from a match.
 let prev='',frame=0;
 if(window.ResizeObserver)new ResizeObserver(()=>{
   const tag=stage.clientWidth+'x'+stage.clientHeight;
   if(tag===prev)return;prev=tag;
   if(!stage.clientWidth||!stage.clientHeight||frame)return;
   frame=requestAnimationFrame(()=>{frame=0;window.dispatchEvent(new Event('resize'))})
 }).observe(stage);
})();
