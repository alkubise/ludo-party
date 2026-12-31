/* P15: one in-page hall per game. Only relocate controls owned by this page. */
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
 const code=id('inp-code'),go=id('btn-join-go'),slots=id('lobby-slots');
 const back=entryPage.querySelector(battle?'a.back':'.mm-back'),localBack=local.querySelector(battle?'[data-back]':'[data-nav]'),joinBack=join.querySelector(battle?'[data-back]':'[data-nav]');
 const required=[id(battle?'ab-join':'hall-join'),id('btn-copy'),id('btn-share'),id('local-seats'),id('join-name'),id('join-colors'),id('create-colors'),id(battle?'ab-name':'create-name'),id(battle?'local-start':'btn-local-go'),privateBtn,online,same,quick,code,go,slots,back,localBack,joinBack,id('btn-start'),id('btn-ready'),id('hall-count'),id('btn-lobby-leave'),id('lobby-code')];
 if(required.some(n=>!n))return;
 if(battle&&(!id('room-clock')?.closest('label')||!id('seat-avatar')||!id('ab-avatar')||!id('join-avatar')||!id('bot-controls')))return;
 if(!battle&&(!id('btn-lobby-settings')||!id('create-name').closest('.profile')||!id('join-name').closest('.profile')))return;
 const icons={
  invite:'M8 3a4 4 0 1 0 .01 0M1 21q0-7 7-7t7 7ZM19 9v10M14 14h10',
  copy:'M3 7h13v14H3ZM8 7V3h13v14h-5',
  share:'M6 12l12-7M6 12l12 7M5 9a3 3 0 1 0 .01 0M18 2a3 3 0 1 0 .01 0M18 16a3 3 0 1 0 .01 0',
  back:'M3 12h17M13 5l7 7-7 7'
 };
 function icon(k){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',icons[k]);svg.append(path);return svg
 }
 const tab=make('button','rh-choice');
 tab.type='button';
 tab.onclick=()=>{if(body.dataset.screen===entry&&code.value){code.value='';code.dispatchEvent(new Event('input',{bubbles:true}));return}if(body.dataset.screen==='local')localBack.click();else if(body.dataset.screen==='join')joinBack.click()};
 for(const [node,ar,en] of [[tab,'خاصة','Private'],[online,'أونلاين','Online'],[same,'نفس الجهاز','Pass & play']]){
   node.classList.add('rh-choice');
   node.replaceChildren(label('strong','',ar,en));
 }
 const nav=make('nav','rh-choices',tab,online,same);
 privateBtn.replaceChildren(label('span','','إنشاء غرفة','Create room'));
 privateBtn.classList.add('rh-primary');
 const codeBox=box('rh-codebox',code,go);
 const state=id('join-status');
 const aside=make('aside','rh-aside',nav);
 const tools=box('rh-actions',id('btn-lobby-chat'),id('btn-lobby-gift'));
 const gear=battle?make('button','rh-gear'):id('btn-lobby-settings');
 if(!battle){gear.classList.add('rh-gear');gear.replaceChildren()}
 gear.type='button';
 const heading=make('h2','rh-heading'),head=make('header','rh-headingbar',box('rh-back'),heading,gear);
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
 setup.append(privateBtn,quickBar);
 localView.append(id(battle?'local-count':'seg-local'),id('local-seats'),id(battle?'local-start':'btn-local-go'));
 const joinGroup=box('rh-join',codeBox,state);
 if(battle){
   const avatars=[setup.querySelector('#ab-avatar'),joining.querySelector('#join-avatar'),id('seat-avatar')];
   for(const field of avatars)field.addEventListener('change',()=>{for(const other of avatars)other.value=field.value});
 }
 const status=box('rh-row rh-status',label('strong','','اللاعبون','Players'),id('lobby-room-title'),id('hall-count'));
 const share=box('rh-row rh-share',label('span','rh-label','رمز الغرفة','Room code'),id('lobby-code'),id('btn-copy'),id('btn-share'));
 const end=box('rh-end',id('btn-ready'),id('btn-start'),id('lobby-hint'));
 const room=box('rh-page rh-live',share,status,slots,battle?id('bot-controls'):id('hall-bot'));
 const settings=box('rh-settings');
 if(battle)settings.append(box('rh-row',id('lobby-colors'),id('seat-avatar')),id('room-clock').closest('label'));
 if(battle)gear.onclick=()=>{
   settings.hidden=!settings.hidden;
   gear.setAttribute('aria-expanded',String(!settings.hidden));
 };

 const protect=e=>{if(body.dataset.screen==='lobby'){e.preventDefault();e.stopImmediatePropagation()}};
 for(const node of [nav,joinGroup])node.addEventListener('click',protect,true);
 main.append(joinGroup,setup,joining,localView,room,settings);
 shell.append(end);
 aside.append(tools);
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
 function editCode(){
   if(current!==entry)return;
   setup.hidden=!!code.value;
   joining.hidden=!setup.hidden;
 }
 code.addEventListener('input',editCode);
 function words(){
   for(const [n,ar,en] of labels)n.textContent=tr(ar,en);
   heading.textContent=battle?tr('غرفة الباتل','Battle room'):tr('غرفة الكلاسيك','Classic room');
   gear.setAttribute('aria-label',tr('إعدادات الغرفة','Room settings'));
   for(const [key,ar,en] of [['copy','نسخ الرمز','Copy code'],['share','مشاركة الدعوة','Share invitation']]){
     const b=id('btn-'+key);
     b.title=tr(ar,en);b.setAttribute('aria-label',b.title);b.replaceChildren(icon(key));
   }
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
   editCode();
   for(const n of [...head.firstChild.children])park.append(n);
   head.firstChild.append(backs[key]);
   shell.dataset.view=key;
   tools.hidden=end.hidden=!inside;
   settings.hidden=true;
   gear.hidden=!inside;
   if(battle)gear.setAttribute('aria-expanded','false');
   joinGroup.hidden=inside||key==='local';
   nav.inert=inside;
   nav.setAttribute('aria-disabled',String(inside));
   joinGroup.inert=inside;
   if(inside)code.blur();
   if(key==='join'&&!code.value)requestAnimationFrame(()=>{if(body.dataset.screen==='join')code.focus({preventScroll:true})});
   tab.setAttribute('aria-pressed',String(key!=='local'));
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
   for(const c of free){const n=box('rh-open');n.dataset.color=c;slots.append(n)}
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
 function invitations(){
   for(const seat of slots.children){
     const empty=seat.classList.contains('empty')||seat.classList.contains('rh-open');
     if(!empty||seat.querySelector('.rh-invite'))continue;
     const invite=make('button','rh-invite',icon('invite'));
     invite.type='button';
     invite.setAttribute('aria-label',tr('دعوة لاعب','Invite player'));
     invite.onclick=()=>id('btn-share').click();
     seat.replaceChildren(invite);
   }
 }
 new MutationObserver(invitations).observe(slots,{childList:true});invitations();
 if(!battle)slots.addEventListener('click',e=>{
   if(e.target.closest('.slot.me')&&!e.target.closest('button'))id('btn-lobby-settings').click();
 });
 words();refresh();
 new MutationObserver(refresh).observe(body,{attributes:true,attributeFilter:['data-screen']});
 new MutationObserver(words).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();

