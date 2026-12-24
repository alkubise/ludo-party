'use strict';
const dayMs=86400000, start=Math.floor(Date.parse(process.env.CROWNIX_SEASON_START||'2026-12-24T00:00:00Z')/dayMs);
if(!Number.isFinite(start))throw Error('Invalid CROWNIX_SEASON_START');
const themes=[
 ['مملكة التنين','#822737','#ffbf65'],['تاج الجليد','#204874','#a1edff'],
 ['فرسان اللهب','#913516','#ffdb83'],['قمر البنفسج','#452464','#edbbff'],
 ['عهد الزمرد','#135149','#85f3cb'],['العرش الإمبراطوري','#282139','#f6db89']
];
const types={horse:'حصان',rider:'درع الفارس',frame:'إطار',card:'بطاقة',board:'لوحة',banner:'خلفية',victory:'احتفال'};
const free={5:'frame',15:'card',25:'banner',40:'horse',50:'victory'};
const premium=['frame','frame','frame','horse','horse','rider','rider','board','card','card','victory','victory','banner','banner'];
const store=[['frame',800],['banner',1200],['card',2000],['board',4000],['horse',120],['rider',100],['card',80],['victory',180],['board',350],['frame',90],['horse',500],['rider',600]];
const packs=[[100,99],[300,299],[550,499],[1150,999],[2400,1999],[6500,4999]];
const names=['الفجر','الشفق','الليل','الجمر','الثلج','العقيق','الياقوت','العرش','القمر','الصقر','العاصفة','الشمس','الضباب','النجوم'];
function calendar(day){
 const offset=Math.max(0,day-start),n=Math.floor(offset/56);
 return {n,week:Math.floor(offset/7),end:(start+(n+1)*56)*dayMs,theme:themes[n%6]};
}
function catalog(n){
 const [name,base,gold]=themes[n%6],items=[];
 function add(type,source,i,price,level){
  const alt=themes[(n+i+1+Math.floor(n/6))%6];
  const shade=[base,alt[1],gold,alt[2]];
  // Separate variants that share the same family of materials.
  const mix=(a,b,f)=>'#'+[1,3,5].map(k=>Math.round(parseInt(a.slice(k,k+2),16)*(1-f)+parseInt(b.slice(k,k+2),16)*f).toString(16).padStart(2,'0')).join('');
  const accent=mix(shade[3],gold,(i+1)/18);
  items.push({id:'s'+n+'-'+source+i,type,source,price,level,currency:price>=800?'gold':'gems',
   name:types[type]+' '+names[i]+' · '+name,
   colors:source==='free'?[shade[1],gold]:source==='premium'?[mix(base,alt[1],.35),accent]:[mix(shade[1],'#080614',(i+1)/28),accent]});
 }
 Object.entries(free).forEach(([level,type],i)=>add(type,'free',i,0,+level));
 premium.forEach((type,i)=>add(type,'premium',i,0));
 store.forEach(([type,price],i)=>add(type,'store',i,price));
 return items;
}
function progress(w,n){
 return w.pass?.n===n?w.pass:{n,xp:0,points:0};
}
function prize(level){
 return {level,gold:level%5?75:0,gems:level%5?0:4};
}
function advance(w,day,xp,points=0){
 const {n}=calendar(day),p=w.pass=progress(w,n),previous=Math.floor(p.xp/100);
 p.xp=Math.min(5000,p.xp+xp);p.points+=points;
 for(let l=previous+1;l<=Math.floor(p.xp/100);l++){
  const r=prize(l);
  w.gold=(w.gold||0)+r.gold;w.gems+=r.gems;
  if(free[l])w.owned.push(catalog(n).find(i=>i.level===l).id);
 }
}
function ownedItem(w,id){
 if(typeof id!=='string'||!w.owned.includes(id))return;
 const m=/^s(\d+)-/.exec(id);
 return m&&catalog(+m[1]).find(i=>i.id===id);
}
function action(w,day,op,id){
 const {n}=calendar(day);
 if(op==='purchase'){
  const item=catalog(n).find(i=>i.id===id&&i.source==='store');
  if(!item)return 'ITEM';
  if(w.owned.includes(id))return 'OWNED';
  if((w[item.currency]||0)<item.price)return 'FUNDS';
  w[item.currency]-=item.price;w.owned.push(id);
 }else if(op==='wear'){
  const item=ownedItem(w,id);
  if(!item)return 'LOCKED';
  const slots=w.outfit??={};
  if(slots[item.type]===id)delete slots[item.type];else slots[item.type]=id;
 }else return 'ACTION';
 return null;
}
function view(w,day){
 const c=calendar(day),p=progress(w,c.n),items=catalog(c.n);
 for(const id of w.owned)if(!items.some(i=>i.id===id)){
  const old=ownedItem(w,id);if(old)items.push({...old,source:'archive'});
 }
 return {...c,...p,items,packs,price:499,levels:Array.from({length:50},(_,i)=>prize(i+1))};
}
// Server only. The payment adapter must verify provider status, recipient,
// order ID, USD price and SKU before calling this internal operation.
function fulfill(w,order){
 const {receipt,sku,cents}=order||{};
 if(!/^[A-Za-z0-9_-]{8,128}$/.test(receipt||'')||typeof receipt!=='string')return 'ORDER';
 if(w.receipts?.includes(receipt))return 'CLAIMED';
 const pack=packs.find(([g,c])=>sku==='gems-'+g&&c===cents);
 if(pack)w.gems+=pack[0];
 else if(Number.isSafeInteger(order.n)&&order.n>=0&&sku==='pass-'+order.n&&cents===499){
  const list=catalog(order.n).filter(i=>i.source==='premium');
  if(list.some(i=>w.owned.includes(i.id)))return 'OWNED';
  w.owned.push(...list.map(i=>i.id));
 }else return 'ORDER';
 (w.receipts??=[]).push(receipt);
 return null;
}
module.exports={calendar,action,view,advance,fulfill,ownedItem};
