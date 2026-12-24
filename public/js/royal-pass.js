(()=>{
 'use strict';
 let send,data,dialog,tab=0,busy=false,pending='',message='';
 const el=(tag,cls='',text='')=>{
  const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;
 };
 function button(title,fn,disabled=false){
  const b=el('button','',title);b.type='button';b.disabled=disabled;b.onclick=fn;return b;
 }
 function palette(type){
  const id=data?.wallet?.outfit?.[type];
  return id&&data.season.items.find(i=>i.id===id)?.colors;
 }
 function sync(res){
  if(!res?.season||!res.wallet||res.wallet.revision<(data?.wallet.revision??-1))return;
  data=res;
  const root=document.documentElement;
  for(const key of ['frame','card','board','banner','victory']){
   const pair=palette(key);
   root.classList.toggle('rp-'+key,!!pair);
   if(pair)pair.forEach((color,i)=>root.style.setProperty('--rp-'+key+i,color));
  }
  if(dialog?.open)render();
 }
 async function action(op,id){
  if(busy||!send)return;
  busy=true;pending='';message='جارٍ التحديث…';render();
  try{
   const r=await send(op,id);
   message=r.ok?({read:'',wear:'تم تحديث المظهر للمباراة القادمة',purchase:'أضيف إلى مقتنياتك',daily:'استلمت هدية اليوم',mission:'استلمت المكافأة'}[op]):r.error==='FUNDS'?'الرصيد غير كافٍ':'تعذّر التنفيذ، حدّث الموسم';
  }catch{message='تعذّر الاتصال بالخادم'}
  finally{busy=false;if(dialog.open)render()}
 }
 const glyph={horse:'♞',rider:'♜',board:'▦',card:'♛',frame:'✥',banner:'⚑',victory:'✦'};
 function art(item){
  const tile=el('i','rp-art '+item.type,glyph[item.type]);
  tile.style.setProperty('--base',item.colors[0]);tile.style.setProperty('--edge',item.colors[1]);return tile;
 }
 const tasks={wins:'الفوز بمباريات',games:'إكمال مباريات',memory:'بطاقات قابلة للحركة',all:'إكمال مهام اليوم الثلاث',captures:'أسر الفرسان',streak:'انتصارات متتالية'};
 const price=item=>item.price+(item.currency==='gold'?' 🪙':' 💎');
 function render(){
  const s=data?.season,w=data?.wallet;
  const old=dialog.querySelector('main')?.scrollTop||0;
  const head=el('header'),close=button('×',()=>dialog.close());
  close.setAttribute('aria-label','إغلاق');
  head.append(close,el('strong','',s?'الموسم '+(s.n+1)+'  /  '+s.theme[0]:'البتل باس'));
  dialog.replaceChildren(head);
  if(!s){dialog.append(el('p','',message||'اتصل بالخادم لتحميل الموسم'),button('تحديث',()=>action('read'),busy));return}
  dialog.style.setProperty('--realm',s.theme[1]);
  const level=Math.floor(s.xp/100);
  head.append(el('b','',(w.gold||0)+' 🪙   '+w.gems+' 💎'),button('↻',()=>action('read'),busy));
  const meta=el('section','rp-summary'),bar=el('progress');
  bar.max=5000;bar.value=s.xp;
  meta.append(el('b','','المستوى '+level+' / 50'),bar,el('span','',s.xp+' XP · '+s.points+' نقطة · متبقي '+Math.max(0,Math.ceil((s.end-Date.now())/86400000))+' يوم'));
  const nav=el('nav'),body=el('main'),status=el('small','',message);
  status.setAttribute('role','status');
  ['المسار','المهام والهدايا','متجر الموسم','الحزمة الملكية','مقتنياتي'].forEach((label,i)=>{
   const b=button(label,()=>{tab=i;message=pending='';body.scrollTop=0;render()});
   b.setAttribute('aria-pressed',String(i===tab));nav.append(b);
  });
  dialog.append(meta,nav,status,body);
  const note=t=>body.append(el('p','',t));
  const grid=el('div','rp-grid');
  if(tab===0){
   note('كل 100 خبرة تفتح مستوى تلقائياً. أول 12 مباراة أونلاين مكتملة يومياً تمنح 25 خبرة لكل مباراة. نقاط اللعب مع الآخرين للعرض فقط.');
   for(const r of s.levels){
    const item=s.items.find(i=>i.level===r.level&&i.source==='free');
    const box=el('article',r.level<=level?'done':r.level===level+1?'next':'');
    box.append(el('small','',(r.level<=level?'✓ ':'')+'المستوى '+r.level),item?art(item):el('i','rp-coin','✧'),el('b','',r.gold?r.gold+' 🪙':r.gems+' 💎'));
    if(item)box.append(el('span','',item.name));
    grid.append(box);
   }
  }else if(tab===1){
   const gift=data.daily;
   body.append(button(gift.claimed?'✓ استلمت هدية اليوم':'استلم 20 ذهباً',()=>action('daily'),gift.claimed||busy));
   for(const period of ['daily','weekly','career']){
    note(({daily:'اليوم',weekly:'الأسبوع',career:'إنجازات دائمة'})[period]);
    for(const g of data.goals.filter(t=>t.period===period)){
     const row=el('div','rp-mission');
     row.append(el('span','',tasks[g.metric]+'  '+g.count+' / '+g.target),button(g.claimed?'✓ تم':(g.gold?g.gold+' 🪙 · ':g.gems?g.gems+' 💎 · ':'')+g.xp+' XP',()=>action('mission',g.id),busy||g.claimed||g.count<g.target));
     body.append(row);
    }
   }
   body.scrollTop=old;return;
  }else{
   if(tab===3){
    note('حزمة الموسم · $4.99 · جميع القطع أدناه تُمنح فور الشراء بغض النظر عن المستوى. الدفع غير مفعّل.');
    note(s.packs.map(([g,c])=>g+' 💎 = $'+(c/100).toFixed(2)).join('   |   '));
   }
   if(tab===2)note('المظاهر للزينة فقط. اضغط السعر ثم أكّد الشراء. الألوان والرموز عينات للمظهر.');
   for(const item of s.items){
    const owned=w.owned.includes(item.id),active=w.outfit?.[item.type]===item.id;
    if(tab===4?!owned:item.source!==(tab===2?'store':'premium'))continue;
    const box=el('article',active?'next':'');
    box.append(art(item),el('b','',item.name));
    if(owned)box.append(button(active?'✓ إزالة':'تجهيز',()=>action('wear',item.id),busy));
    else if(tab===2){
     const confirm=pending===item.id;
     box.append(button((confirm?'تأكيد ':'')+price(item),()=>{if(confirm)action('purchase',item.id);else{pending=item.id;render()}},busy));
     if(confirm)box.append(button('إلغاء',()=>{pending='';render()}));
    }else box.append(el('small','','ضمن الحزمة'));
    grid.append(box);
   }
   if(!grid.children.length)note('ستجد هنا مقتنيات الموسم بعد فتحها.');
  }
  body.append(grid);body.scrollTop=old;
  if(!old&&tab===0&&level>4)grid.querySelector('.next')?.scrollIntoView({block:'nearest'});
 }
 function open(){
  if(!dialog){
   dialog=el('dialog','rp-dialog');dialog.dir='rtl';dialog.setAttribute('aria-label','البتل باس');
   document.body.append(dialog);
  }
  tab=0;pending=message='';dialog.showModal();render();action('read');
 }
 document.addEventListener('click',e=>{if(e.target.closest?.('.rp-open')){e.preventDefault();e.stopPropagation();open()}},true);
 window.RoyalPass={bind:fn=>{send=fn},sync,palette};
})();
