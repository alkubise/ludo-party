(()=>{
 'use strict';
 const id=x=>document.getElementById(x), k=id('king'), sheet=id('k-sheet'), msg=id('k-msg');
 const params=new URLSearchParams(location.search);
 if(params.get('boot')==='0'||location.hash.includes('ludo-admin'))return;
 let auth,user,guest=false,ready=false;
 try{guest=localStorage.getItem('king.guest')==='1'}catch{}
 function page(name){
   k.dataset.page=name;
   const points={load:[[36,50],[62,50],[5,61],[91,61]],login:[[1,51],[93,51]],home:[[1,23],[93,23],[47,13]]};
   id('k-fire').replaceChildren(...points[name].map(([x,y],index)=>{
     const i=document.createElement('i');
     i.style.cssText='left:'+x+'%;top:'+y+'%;animation-delay:-'+index*.17+'s';
     return i;
   }));
 }
 function hud(){
   paint();
   let p={};
   try{p=JSON.parse(localStorage.getItem('ludo.profile'))||{}}catch{}
   k.querySelector('#k-me span').textContent=(p.name||user?.email?.split('@')[0]||'ضيف')+'\nالمستوى '+(window.Menu?.levelOf(p)||1);
   const amount=n=>Intl.NumberFormat('en',{notation:'compact'}).format(n||0);
   id('k-money').textContent='🪙 '+amount(window.Menu?.coinsOf(p)??p.coins);
   id('k-gems').textContent='💎 '+amount(window.PalaceWallet?.balance??p.gems);
 }
 function sync(){
   if(document.body.dataset.screen!=='menu'||document.querySelector('.modal:not([hidden])')){
     k.close();sheet.hidden=true;return;
   }
   if(!k.open)k.showModal();
   if(ready){page(user||guest?'home':'login');if(user||guest)hud()}
 }
 new MutationObserver(changes=>{if(changes.some(c=>c.target===document.body||c.target.classList.contains("modal")))sync()}).observe(document.body,{attributes:true,subtree:true,attributeFilter:['data-screen','hidden']});
 // Observe only game state changes, not the dialog's own visibility changes.
 sync();page('load');
 let filter='all';
 function profileData(){
   try{return JSON.parse(localStorage.getItem('ludo.profile'))||{}}catch{return {}}
 }
 function tab(name){
   for(const b of k.querySelectorAll('[data-panel]')){
     const on=b.dataset.panel===name;
     b.setAttribute('aria-pressed',String(on));id('pr-'+b.dataset.panel).hidden=!on;
   }
 }
 function renderProfile(){
   const p=profileData(),menu=window.Menu;
   const stats=window.PartyProgress.stats(p,filter);
   const level=menu.levelOf(p),worn=menu.titleOf(p);
   id('pr-name').textContent=p.name||'ضيف';
   id('pr-title').textContent=worn?menu.titleName(worn):'فارس المملكة';
   id('pr-lv').textContent='المستوى '+level;
   const xp=window.PalaceWallet.xp||0;
   id('pr-online').textContent='المباريات عبر الإنترنت · '+xp+' XP · '+(window.PalaceWallet.gold||0)+' 🪙';
   id('pr-meter').value=stats.xp;
   id('pr-xp').textContent=stats.xp+' / '+stats.goal+' XP';
   id('pr-next').textContent=menu.isDev(p)?'عرض المطوّر · المستوى تجميلي':('تقدم الجهاز · 100 نقطة لكل مباراة محسوبة');
   for(const key of ['played','won','rate','taken'])id('pr-'+key).textContent=stats[key];
   for(const b of k.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(filter===b.dataset.filter));
   const results=id('pr-results');results.replaceChildren();
   const modes={classic:'كلاسيك',echo:'صدى',battle:'بتل'};
   const recent=Array.isArray(p.recent)?p.recent:[];
   for(const item of recent.filter(x=>filter==='all'||(x.mode==='battle'?'battle':'classic')===filter).slice(0,5)){
     const row=document.createElement('div'),label=document.createElement('b'),date=document.createElement('span');
     label.textContent=item.won?'فوز':'خسارة';label.className=item.won?'victory':'defeat';
     date.textContent=new Date(item.at).toLocaleDateString('ar-IQ',{day:'numeric',month:'short'});
     row.append(label,modes[item.mode]||'الذاكرة الملكية',date);results.append(row);
   }
   if(!results.children.length)results.textContent='ستظهر هنا نتائج المباريات القادمة';
   const awards=id('pr-awards');awards.replaceChildren();
   for(const d of menu.titles){
     const b=document.createElement('button'),star=document.createElement('i'),tag=document.createElement('b'),desc=document.createElement('small');
     const metric=Number(p[d.metric])||0;
     b.disabled=!menu.isDev(p)&&metric<d.need;
     b.setAttribute('aria-pressed',String(worn===d.id));
     star.textContent=b.disabled?'◇':worn===d.id?'♛':'★';
     tag.textContent=menu.titleName(d.id);
     desc.textContent=b.disabled?window.I18N.t('titleNeed.'+d.metric,{n:d.need})+' · '+metric+'/'+d.need:worn===d.id?'مُجهّز':'تجهيز';
     b.append(star,tag,desc);
     b.onclick=()=>{if(menu.equipTitle(d.id)){const index=[...awards.children].indexOf(b);renderProfile();awards.children[index].focus({preventScroll:true})}};
     awards.append(b);
   }
 }
 k.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>tab(b.dataset.panel));
 k.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;renderProfile()});
 window.addEventListener('party-wallet',()=>{
   hud();if(!sheet.hidden&&!id('k-account').hidden)renderProfile();
 });
 window.addEventListener('storage',e=>{
   if(e.key!=='ludo.profile'||!ready||k.dataset.page!=='home')return;
   hud();if(!sheet.hidden&&!id('k-account').hidden)renderProfile();
 });
 function panel(account){
   sheet.classList.toggle("profile-open",account);
   if(account){filter="all";tab("stats");renderProfile()}
   id('k-modes').hidden=account;id('k-account').hidden=!account;
   k.querySelector('#k-account p').textContent=(user?.email||'ضيف')+(window.PalaceWallet.persistent?' · محفظة سحابية برمز استعادة · الإحصائيات على الجهاز':window.PalaceWallet.cloud?' · الجواهر والقصور محفوظة سحابياً · الإحصائيات على الجهاز':user?' · لم يتأكد الحفظ السحابي':' · محفظة ضيف مرتبطة بهذا المتصفح');
   sheet.hidden=false;
   sheet.scrollTop=0;
   sheet.querySelector(account?"[data-panel=stats]":"[data-open=btn-quick]").focus({preventScroll:true});
 }
 k.oncancel=e=>{e.preventDefault();sheet.hidden=true};
 id('k-back').onclick=()=>sheet.hidden=true;
 const dyes=['#df1830','#1879ff','#21b969','#ffd028','#ae4fff','#00d6dd','#ff6515','#ff75bf'];
 const names=['الأحمر','الأزرق','الأخضر','الذهبي','البنفسجي','الفيروزي','البرتقالي','الوردي'];
 const daily=id('k-daily');
 function collection(){
   try{return JSON.parse(localStorage.getItem('king.colors.v1'))||{count:1,selected:0}}catch{return {count:1,selected:0}}
 }
 function persist(data){
   try{localStorage.setItem('king.colors.v1',JSON.stringify(data));return true}catch{return false}
 }
 function paint(){
   const data=collection();
   k.style.setProperty('--badge',dyes[data.selected]);
   id('k-colors').replaceChildren(...dyes.map((hex,i)=>{
     const b=document.createElement('button');
     b.style.background=hex;b.disabled=i>=data.count;
     b.setAttribute('aria-label',names[i]);b.setAttribute('aria-pressed',String(data.selected===i));
     b.textContent=b.disabled?'·':i===data.selected?'✓':'';
     b.onclick=()=>{const current=collection();if(i<current.count){current.selected=i;persist(current);paint()}};
     return b;
   }));
 }
 function refreshDaily(){
   const data=collection(),btn=daily.querySelector('button');
   const today=Math.floor(Date.now()/86400000);
   daily.querySelector('div').replaceChildren(...dyes.slice(1).map((hex,i)=>{
     const s=document.createElement('span');s.style.background=hex;s.textContent=i+1<data.count?'✓':i+1;s.style.opacity=i+1>data.count?'.46':'1';return s;
   }));
   btn.disabled=data.count>=dyes.length||data.day>=today;
   btn.textContent=data.count>=dyes.length?'اكتملت المجموعة':btn.disabled?'تم الاستلام · عد غداً':'استلم اللون '+names[data.count];
 }
 daily.querySelector('button').onclick=()=>{
   const data=collection(),today=Math.floor(Date.now()/86400000);
   if(data.day>=today||data.count>=dyes.length)return refreshDaily();
   data.selected=data.count++;data.day=today;
   if(!persist(data)){daily.querySelector('button').textContent='تعذّر الحفظ على الجهاز';return}
   refreshDaily();paint();
 };
 id('btn-rewards').addEventListener('click',refreshDaily);
 id('pr-edit').onclick=()=>PlayerCard.edit();
 id('k-friends').onclick=()=>PlayerCard.list(()=>panel(false));
 id('k-me').onclick=id('realm-account').onclick=()=>panel(true);
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let realm,loading,opening=false;
 function updateRealm(){
   if(document.documentElement.classList.contains('cx-native-menu'))return; // Native menu owns the home presentation
   const key=profileData().style?.theme||'classic';
   k.dataset.realm=key;
   if(!loading)loading=import('./portal.js?v=8.17.11').then(m=>{
     realm=m.create(id('realm-stage'));
     if(k.open&&k.dataset.page==='home')realm.show(k.dataset.realm);
   }).catch(()=>k.classList.add('realm-flat'));
   realm?.show(key);
 }
 const observer=new MutationObserver(()=>{
   if(k.open&&k.dataset.page==='home')updateRealm();
   else realm?.sleep();
 });
 observer.observe(k,{attributes:true,attributeFilter:['open','data-page']});
 for(const [i,skin] of RoyalMemory.backs.entries()){
   const button=document.createElement('button');
   button.style.setProperty('--n',i-2.5);
   button.setAttribute('aria-label',RoyalMemory.styles[skin][0]);
   button.append(RoyalMemory.card(skin));
   button.onclick=()=>{
     if(!motion.matches)button.animate([{rotate:'y 0deg'},{rotate:'y 360deg'}],{duration:680,easing:'ease-out'});
     realm?.spark(i);
   };
   id('realm-hand').append(button);
 }
 function travel(next){
   if(opening)return;
   opening=true;k.classList.add('entering');realm?.open();
   setTimeout(()=>{
     if(k.open&&sheet.hidden&&k.dataset.page==='home')next();
     opening=false;k.classList.remove('entering');
   },motion.matches?0:540);
 }
 id('realm-play').onclick=()=>travel(()=>panel(false));
 const storeButton=k.querySelector('#k-home [data-open=btn-themes]');
 const goStore=storeButton.onclick;
 storeButton.onclick=()=>travel(goStore);

 k.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{sheet.hidden=true;id(b.dataset.open).click()});
 id('k-quest').onclick=()=>{id('btn-rewards').click();id('treasury-tasks').click()};
 function setGuest(on){
   guest=on;
   try{localStorage.setItem('king.guest',on?'1':'0')}catch{}
   sheet.hidden=true;msg.textContent='';sync();
 }
 id('k-guest').onclick=()=>setGuest(true);
 id('k-exit').onclick=async()=>{
   if(user&&auth){
     const {error}=await auth.signOut({scope:'local'});
     if(error){k.querySelector('#k-account p').textContent='تعذر تسجيل الخروج';return}
   }
   user=null;setGuest(false);
 };
 const redirectTo=location.origin+'/';
 function available(){
   if(auth)return true;
   msg.textContent='تسجيل الحسابات غير مفعّل حالياً. يمكنك اللعب كضيف.';
   return false;
 }
 id('k-google').onclick=async()=>{
   if(!available())return;
   const {error}=await auth.signInWithOAuth({provider:'google',options:{redirectTo}});
   if(error)msg.textContent='تعذّر تسجيل الدخول';
 };
 const form=k.querySelector('form');
 id('k-mail').onclick=()=>{if(available()){form.hidden=!form.hidden;if(!form.hidden)form.elements[0].focus()}};
 form.onsubmit=async e=>{
   e.preventDefault();form.elements[1].disabled=true;
   try{
     const {error}=await auth.signInWithOtp({email:form.elements[0].value.trim(),options:{emailRedirectTo:redirectTo}});
     msg.textContent=error?'تعذّر الإرسال، حاول لاحقاً':'افتح رابط الدخول في المتصفح نفسه';
   }finally{form.elements[1].disabled=false}
 };
 const recovery=id('k-recovery').querySelector('form');
 id('k-restore').onclick=()=>{
   recovery.hidden=!recovery.hidden;
   if(!recovery.hidden)recovery.elements[0].focus();
   else recovery.reset();
 };
 id('k-copy-key').onclick=async()=>{
   const button=id('k-copy-key');
   try{
     const key=localStorage.getItem('ludo.palace.key');
     if(!window.PalaceWallet.persistent||!key)throw Error();
     await navigator.clipboard.writeText(key);
     button.textContent='نُسخ الرمز · احفظه بسرية';
   }catch{button.textContent='تعذّر النسخ، تحقّق من إذن الحافظة'}
   setTimeout(()=>button.textContent='نسخ رمز الاستعادة',3500);
 };
 recovery.onsubmit=async e=>{
   e.preventDefault();
   const wallet=recovery.elements[0].value;
   recovery.elements[1].disabled=true;
   try{
     const response=await fetch('/wallet/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({wallet}),signal:AbortSignal.timeout(6000)});
     if(!response.ok)throw Error();
     if(!(await response.json()).found){msg.textContent='لم نجد محفظة بهذا الرمز';return}
     const old=localStorage.getItem('ludo.palace.key');
     if(old&&old!==wallet&&!confirm('سيُستبدل رمز المحفظة على هذا الجهاز. احفظ رمزك الحالي أولاً. هل تريد المتابعة؟'))return;
     localStorage.setItem('ludo.palace.key',wallet);
     localStorage.setItem('king.guest','1');
     location.reload();
   }catch{msg.textContent='تعذّر الاتصال بالمحفظة، حاول مجدداً'}
   finally{recovery.elements[1].disabled=false;recovery.reset()}
 };
 window.addEventListener('storage',e=>{if(e.key==='ludo.palace.key'&&e.oldValue)location.reload()});
 async function account(){
   const state=await window.PalaceWallet.ready;
   auth=state.client;user=state.user;
   if(user)guest=false;
   id('k-recovery').hidden=!state.persistent;
   if(state.persistent&&!auth){
     id('k-google').hidden=id('k-mail').hidden=true;
     msg.textContent='احفظ رمز الاستعادة من حسابك لنقل جواهرك وقصورك';
   }else if(!auth)msg.textContent='اللعب كضيف متاح · تسجيل الحسابات غير متصل حالياً';
   else if(state.cloud)msg.textContent='أول دخول لحساب جديد ينسخ جواهر الضيف وقصوره مرة واحدة';
 }
 const start=performance.now();
 let done=0;
 const cxNative=document.documentElement.classList.contains('cx-native-menu');
 const jobs=cxNative?[]:['gate','palace','login','chest','quest','store','friends','rank'].map(name=>{
   const img=new Image();img.src='/assets/king/'+name+'.webp';return img.decode();
 });
 jobs.push(account());
 if(window.CrownixNativeMenu)jobs.push(window.CrownixNativeMenu.ready);
 if(document.readyState==='loading')jobs.push(new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true})));
 const loaded=Promise.allSettled(jobs.map(job=>job.finally(()=>{
   const n=Math.round(100*++done/jobs.length)+'%';
   if(!cxNative){const outEl=k.querySelector('output'),barEl=k.querySelector('#k-load b');if(outEl)outEl.textContent=n;if(barEl)barEl.style.width=n;}
 })));
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 Promise.race([loaded,wait(6500)]).then(async()=>{
   await wait(Math.max(0,(window.CrownixLoading?.finish?2400:1600)-(performance.now()-start)));
   if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));try{await window.CrownixLoading?.finish?.()}catch(error){console.warn('CROWNIX loading transition skipped',error);}ready=true;sync();
 });
})();
