(()=>{
 'use strict';
 const id=x=>document.getElementById(x), k=id('king'), sheet=id('k-sheet'), msg=id('k-msg');
 const params=new URLSearchParams(location.search);
 if(params.get('boot')==='0'||location.hash.includes('ludo-admin'))return;
 let court,failed,auth,user,guest=false,ready=false;
 try{guest=localStorage.getItem('king.guest')==='1'}catch{}
 function page(name){
   k.dataset.page=name;
   const points={load:[[36,50],[62,50],[5,61],[91,61]],login:[[1,51],[93,51]],home:[[0,36],[51,35],[72,35]]};
   id('k-fire').replaceChildren(...points[name].map(([x,y],index)=>{
     const i=document.createElement('i');
     i.style.cssText='left:'+x+'%;top:'+y+'%;animation-delay:-'+index*.17+'s';
     return i;
   }));
 }
 function hud(){
   if(!court && !failed){court=import("./court.js?v=8.15.1").then(m=>m.mount(k)).catch(e=>{failed=true;console.warn("Court fallback",e);return null})}
   paint();
   let p={};
   try{p=JSON.parse(localStorage.getItem('ludo.profile'))||{}}catch{}
   k.querySelector('#k-me span').textContent=(p.name||user?.email?.split('@')[0]||'ضيف')+'\nالمستوى '+(window.Menu?.levelOf(p)||1);
   const amount=n=>Intl.NumberFormat('en',{notation:'compact'}).format(n||0);
   id('k-money').textContent='🪙 '+amount(window.Menu?.coinsOf(p)??p.coins);
   id('k-gems').textContent='💎 '+amount(p.gems);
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
 function panel(account){
   id('k-modes').hidden=account;id('k-account').hidden=!account;
   k.querySelector('#k-account p').textContent=(user?.email||'ضيف')+' · التقدم محفوظ على هذا الجهاز';
   sheet.hidden=false;
 }
 k.oncancel=e=>{e.preventDefault();sheet.hidden=true;id("k-done").click()};
 id('k-back').onclick=()=>sheet.hidden=true;
 id('k-play').onclick=()=>panel(false);
 const dyes=['#df1830','#1879ff','#21b969','#ffd028','#ae4fff','#00d6dd','#ff6515','#ff75bf'];
 const names=['الأحمر','الأزرق','الأخضر','الذهبي','البنفسجي','الفيروزي','البرتقالي','الوردي'];
 const daily=id('k-daily'),arm=id('k-armory');
 function collection(){
   try{return JSON.parse(localStorage.getItem('king.colors.v1'))||{count:1,selected:0}}catch{return {count:1,selected:0}}
 }
 function persist(data){
   try{localStorage.setItem('king.colors.v1',JSON.stringify(data));return true}catch{return false}
 }
 function paint(){
   const data=collection();
   court?.then(scene=>scene?.color(dyes[data.selected]));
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
 id('k-knight').onclick=async()=>{
   if(!await court){id('btn-avatar-menu').click();return}
   paint();arm.hidden=false;k.classList.add('dressing');
 };
 id('k-done').onclick=()=>{arm.hidden=true;k.classList.remove('dressing')};
 arm.querySelectorAll('[data-clip]').forEach(b=>b.onclick=()=>court.then(scene=>scene.play(b.dataset.clip)));
 id('k-friends').onclick=()=>panel(false);
 id('k-me').onclick=()=>panel(true);
 k.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{sheet.hidden=true;id(b.dataset.open).click()});
 id('k-quest').onclick=()=>{id('btn-rewards').click();id('quest-grid').scrollIntoView({block:'center'})};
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
 async function account(){
   const cfg=await fetch('/account-config',{signal:AbortSignal.timeout(4000)}).then(r=>r.json());
   if(!cfg.url)return;
   const {AuthClient}=await import('/vendor/auth-2.121.0.js');
   auth=new AuthClient({url:cfg.url+'/auth/v1',headers:{apikey:cfg.key},flowType:'pkce',storageKey:'ludo-auth',detectSessionInUrl:true});
   auth.onAuthStateChange((event,s)=>{user=s?.user;if(user)guest=false;if(ready)sync()});
   user=(await auth.getSession()).data.session?.user;
 }
 const start=performance.now();
 let done=0;
 const jobs=['gate','court','login','play','face','chest','quest','store','friends','rank','knight'].map(name=>{
   const img=new Image();img.src='/assets/king/'+name+'.webp';return img.decode();
 });
 jobs.push(account());
 jobs.push(new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true})));
 const loaded=Promise.allSettled(jobs.map(job=>job.finally(()=>{
   const n=Math.round(100*++done/jobs.length)+'%';
   k.querySelector('output').textContent=n;k.querySelector('#k-load b').style.width=n;
 })));
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 Promise.race([loaded,wait(6500)]).then(async()=>{
   await wait(Math.max(0,1600-(performance.now()-start)));
   if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));ready=true;sync();
 });
})();
