/* P12.5: one in-page hall per game. Only relocate controls owned by this page. */
(()=>{
'use strict';
function mount(){
 const id=n=>document.getElementById(n),body=document.body,battle=!!id('screen-arena'),entry=battle?'arena':'mode';
 const entryPage=id('screen-'+entry),join=id('screen-join'),local=id('screen-local'),lobby=id('screen-lobby');
 if(!entryPage||entryPage.dataset.rh||!join||!local||!lobby)return;
 const screens={[entry]:entryPage,join,local,lobby};
 const make=(tag,cls,...parts)=>{const n=document.createElement(tag);n.className=cls;n.append(...parts.filter(Boolean));return n};
 const box=(cls,...parts)=>make('div',cls,...parts);
 const tr=(ar,en)=>document.documentElement.lang==='en'?en:ar;
 const labels=[];
 function label(tag,cls,ar,en){const n=make(tag,cls,tr(ar,en));labels.push([n,ar,en]);return n}
 const privateBtn=id(battle?'btn-create-go':'btn-create'),online=id(battle?'ab-online':'mode-online'),same=id(battle?'ab-local':'mode-local'),quick=id(battle?'ab-quick':'mode-quick');
 const code=id('inp-code'),go=id('btn-join-go'),slots=id('lobby-slots'),level=id('bot-level');
 const back=entryPage.querySelector(battle?'a.back':'.mm-back'),localBack=local.querySelector(battle?'[data-back]':'[data-nav]'),joinBack=join.querySelector(battle?'[data-back]':'[data-nav]');
 const required=[id(battle?'ab-join':'hall-join'),id('btn-copy'),id('btn-share'),id('local-seats'),id('join-name'),id('join-colors'),id('create-colors'),id(battle?'ab-name':'create-name'),id(battle?'local-start':'btn-local-go'),privateBtn,online,same,quick,code,go,slots,back,localBack,joinBack,id('btn-start'),id('btn-ready'),id('hall-count'),id('btn-lobby-leave'),id('lobby-code'),id('local-seats')];
 if(required.some(n=>!n))return;
 if(battle&&(!id('room-clock')?.closest('label')||!id('seat-avatar')||!id('ab-avatar')||!id('join-avatar')||!id('bot-controls')))return;
 if(!battle&&(!id('create-name').closest('.profile')||!id('join-name').closest('.profile')))return;
 const icons={
  profile:'M12 3a4 4 0 1 0 .01 0M4 21q0-7 8-7t8 7Z',
  globe:'M12 2a10 10 0 1 0 .01 0M2 12h20M12 2Q3 12 12 22Q21 12 12 2M4 6Q12 10 20 6M4 18Q12 14 20 18',
  local:'M9 3a4 4 0 1 0 .01 0M2 21q0-7 7-7t7 7ZM16 4a4 4 0 0 1 0 7M17 14q5 1 5 7',
  crown:'M2 6l5 5 5-8 5 8 5-5-2 11H4ZM5 21h14',
  back:'M3 12h17M13 5l7 7-7 7'
 };
 function icon(k){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',icons[k]);svg.append(path);return svg
 }
 function option(n,k,title,en,detail,sub){
   n.classList.add('rh-choice');
   n.replaceChildren(box('rh-orb',icon(k)),box('rh-caption',label('strong','',title,en),label('small','',detail,sub)),make('span','rh-arrow','‹'));
 }
 option(privateBtn,'profile','غرفة خاصة','Private room','أنشئ غرفة لأصدقائك','Invite your friends');
 option(online,'globe','أونلاين','Online','منافسة مباشرة','Find opponents');
 option(same,'local','على نفس الجهاز','Pass & play','تبادل الأدوار','Take turns');
 const nav=make('nav','rh-choices',privateBtn,online,same);
 const locked=label('p','rh-note','لتغيير طريقة اللعب، غادر الغرفة أولًا.','Leave the room before changing modes.');
 const codeBox=box('rh-codebox',code,go);
 const state=id('join-status');
 const aside=make('aside','rh-panel rh-aside',nav,locked,box('rh-join',codeBox,state));
 const heading=make('h2','rh-heading'),head=make('header','rh-headingbar',box('rh-back'),heading,box('rh-mark',icon('crown')));
 const main=box('rh-panel rh-main'),shell=box('rh-shell',head,aside,main);
 const title=label('h3','rh-subtitle','إعداد اللاعب','Player setup');
 const setup=box('rh-page rh-setup',title);
 const joining=box('rh-page rh-setup',label('h3','rh-subtitle','الانضمام برمز الغرفة','Join by code'));
 const localView=box('rh-page',label('h3','rh-subtitle','اللعب على جهاز واحد','Pass & play'));
 if(battle){
   setup.append(box('rh-row',id('ab-name'),id('ab-avatar')),id('create-colors'));
   joining.append(box('rh-row',id('join-name'),id('join-avatar')),id('join-colors'));
   for(const [screen,panel] of [[entryPage,setup],[join,joining]]){
     const kit=screen.querySelector('.kit-open');if(kit)panel.append(kit)
   }
 }else{
   for(const [n,panel] of [['create',setup],['join',joining]]){
     const field=id(n+'-name').closest('.profile');
     panel.append(field,id(n+'-colors'))
   }
 }
 if(!battle && id('mode-resume')){
   const resume=id('mode-resume');
   resume.replaceChildren(label('span','','استكمال المباراة','Continue match'));
   setup.insertBefore(resume,title);
 }
 if(!battle)quick.replaceChildren(label('span','','لعب سريع ضد الروبوتات','Quick game against bots'));
 const quickBar=box('rh-row rh-quick',quick,battle?id('ab-ambience'):null);
 setup.append(quickBar);
 localView.append(id(battle?'local-count':'seg-local'),id('local-seats'),id(battle?'local-start':'btn-local-go'));
 const editJoin=battle?id('ab-join'):id('hall-join');
 if(battle){
   const a=setup.querySelector('#ab-avatar'),j=joining.querySelector('#join-avatar');
   a.addEventListener('change',()=>{j.value=a.value});
   j.addEventListener('change',()=>{a.value=j.value});
 }
 const change=label('button','rh-change','خيارات الانضمام','Join options');
 change.type='button';change.onclick=()=>editJoin.click();
 const status=box('rh-row rh-status',id('hall-count'),id('lobby-room-title'),battle?null:id('hall-bot'));
 const room=box('rh-page rh-live',box('rh-row rh-share',label('span','rh-label','رمز الغرفة','Room code'),id('lobby-code'),id('btn-copy'),id('btn-share')),status,slots,
 box('rh-row rh-end',id('lobby-hint'),id('btn-ready'),id('btn-start')));
 const actions=box('rh-actions',box('rh-row',id('btn-lobby-chat'),id('btn-lobby-gift'),id('btn-lobby-settings')));
 if(battle)actions.append(box('rh-row',id('lobby-colors'),id('seat-avatar')),id('bot-controls'),id('room-clock').closest('label'));
 const joinGroup=codeBox.parentElement;
 const protect=e=>{if(body.dataset.screen==='lobby'){e.preventDefault();e.stopImmediatePropagation()}};
 for(const node of [nav,joinGroup])node.addEventListener('click',protect,true);
 if(!battle){
   const tip=label('small','rh-label','اختر لونك ثم أنشئ غرفة، أو أدخل رمز الدعوة.','Choose a color and create a room, or enter an invite code.');
   setup.insertBefore(tip,quickBar);
 }
 
 joinGroup.append(change);
 aside.insertBefore(actions,locked);
 main.append(setup,joining,localView,room);
 const views={[entry]:setup,join:joining,local:localView,lobby:room};
 const backs={[entry]:back,join:joinBack,local:localBack,lobby:id('btn-lobby-leave')};
 // Park inactive controls inside the document so the game can still update them by ID.
 const park=make('div','rh-park');park.hidden=true;body.append(park);park.append(shell);
 for(const n of Object.values(backs))park.append(n);
 if(!battle){
   // A direct invitation should return to this mode, not skip the hall.
   joinBack.setAttribute('data-nav','mode')
 }
 for(const s of Object.values(screens))s.dataset.rh='125';
 let current;
 function words(){
   for(const [n,ar,en] of labels)n.textContent=tr(ar,en);
   const game=battle?tr('طور الباتل','Battle'):tr('الطور الكلاسيكي','Classic');
   heading.textContent=game+' · '+tr('غرفة الانتظار','Waiting room');
   code.placeholder=tr('أدخل رمز الغرفة','Room code');code.setAttribute('aria-label',code.placeholder);
   nav.setAttribute('aria-label',tr('طريقة اللعب','Play mode'));
   for(const [key,n] of Object.entries(backs)){
     const title=key==='lobby'?tr('مغادرة الغرفة','Leave room'):tr('رجوع','Back');
     n.setAttribute('aria-label',title);n.title=title;n.replaceChildren(icon('back'))
   }
 }
 function refresh(){
   const key=body.dataset.screen,s=screens[key];
   if(!s){current=null;return}
   if(current===key)return;
   current=key;
   const inside=key==='lobby';
   s.prepend(shell);
   for(const [k,n] of Object.entries(views))n.hidden=k!==key;
   for(const n of [...head.firstChild.children])park.append(n);
   head.firstChild.append(backs[key]);
   shell.dataset.view=key;
   actions.hidden=locked.hidden=!inside;
   nav.inert=inside;
   nav.setAttribute('aria-disabled',String(inside));
   joinGroup.inert=inside;
   if(inside)code.blur();
   if(key==='join'&&!code.value)requestAnimationFrame(()=>{if(body.dataset.screen==='join')code.focus({preventScroll:true})});
   change.hidden=inside||key==='join';
   privateBtn.setAttribute('aria-pressed',String(key!=='local'));
   same.setAttribute('aria-pressed',String(key==='local'));
   online.setAttribute('aria-pressed','false');
   main.scrollTop=aside.scrollTop=s.scrollTop=0;
 }
 function mark(){
   if(!battle)return;
   const colors=['red','green','yellow','blue'];
   const rgb=['211,13,28','37,170,77','242,184,30','47,124,224'];
   const used=new Set();
   for(const seat of slots.querySelectorAll('.seat')){
     const v=seat.style.borderInlineStartColor.replace(/[^0-9,]/g,'');
     const c=colors[rgb.indexOf(v)];if(c){seat.dataset.color=c;used.add(c)}
   }
   const free=colors.filter(c=>!used.has(c)).slice(0,Math.max(0,4-slots.querySelectorAll('.seat').length));
   const empty=[...slots.querySelectorAll('.rh-open')];
   if(empty.map(n=>n.dataset.color).join()===free.join())return;
   empty.forEach(n=>n.remove());
   for(const c of free){const n=box('rh-open',icon('local'),tr('بانتظار لاعب…','Waiting for player…'));n.dataset.color=c;slots.append(n)}
 }
 if(battle){
   for(const group of ['create-colors','join-colors','lobby-colors']){
     const panel=id(group);
     function paint(){for(const b of panel.querySelectorAll('button')){
       b.style.setProperty('--paint',b.style.backgroundColor||b.style.background);
       if(b.dataset.color){b.setAttribute('aria-pressed',String(b.classList.contains('on')));b.setAttribute('aria-label',tr(({red:'أحمر',green:'أخضر',blue:'أزرق',yellow:'أصفر'})[b.dataset.color],b.dataset.color))}
     }}
     new MutationObserver(paint).observe(panel,{childList:true});paint()
   }
   new MutationObserver(mark).observe(slots,{childList:true});mark();
   code.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(!joinGroup.inert)go.click()}});
   code.addEventListener('input',()=>{code.value=code.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5)});
 }
 words();refresh();
 new MutationObserver(refresh).observe(body,{attributes:true,attributeFilter:['data-screen']});
 new MutationObserver(words).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
