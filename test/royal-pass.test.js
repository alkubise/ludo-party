'use strict';
process.env.CROWNIX_SEASON_START='2026-12-24T00:00:00Z';
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const pass=require('../royal-pass'),{createShop}=require('../shop');
(async()=>{
 const dir=await fs.mkdtemp(require('node:path').join(require('node:os').tmpdir(),'royal-pass-'));
 try{
  const start=Date.parse(process.env.CROWNIX_SEASON_START);let now=start;
  const shop=createShop(dir,()=>now),key=shop.account('a'.repeat(64));
  const tx=(op,id)=>shop.run(key,op,id);
  const first=await tx('read');
  assert.equal(first.season.items.length,31);
  const paid=first.season.items.find(i=>i.source==='premium');
  assert.equal((await tx('purchase',paid.id)).error,'ITEM');
  assert.equal((await tx('wear',paid.id)).error,'LOCKED');
  assert.equal((await tx('verifiedOrder',{})).error,'SESSION');
  for(let day=0;day<56;day++){
   now=start+day*86400000;
   assert.ok((await tx('daily')).ok);
   for(let i=0;i<5;i++)assert.ok((await tx('prize',{games:1,wins:1,place:1,playable:5,together:1})).ok);
   for(const metric of ['games','wins','memory','all'])assert.ok((await tx('mission','daily-'+metric)).ok);
   if(day%7===6)for(const metric of ['games','wins']){
    assert.ok((await tx('mission','weekly-'+metric)).ok);
    assert.equal((await tx('mission','weekly-'+metric)).error,'CLAIMED');
   }
  }
  const {wallet:w,season:s}=await tx('read');
  assert.equal(w.gems-first.wallet.gems,120);assert.equal(w.gold,19800);
  assert.equal(s.xp,5000);assert.equal(s.points,2800);
  assert.equal(w.owned.length,6);
  const item=s.items.find(i=>i.price===120);
  const buys=await Promise.all([tx('purchase',item.id),tx('purchase',item.id)]);
  assert.equal(buys.filter(x=>x.ok).length,1);
  assert.equal((await tx('wear',item.id)).wallet.outfit.horse,item.id);
  now+=86400000;
  const next=await tx('read');
  assert.equal(next.season.xp,0);assert.equal(next.season.n,1);
  assert.equal(next.wallet.gems,25);assert.equal(next.wallet.outfit.horse,item.id);
  assert.equal((await tx('purchase',item.id)).error,'ITEM');
  assert.equal((await tx('mission','weekly-wins')).error,'INCOMPLETE');
  const order={receipt:'order-001',n:0,sku:'pass-0',cents:499};
  assert.equal(pass.fulfill(w,{...order,cents:1}),'ORDER');
  assert.equal(pass.fulfill(w,order),null);
  assert.equal(pass.fulfill(w,order),'CLAIMED');
  assert.equal(w.owned.length,20);
  assert.equal(pass.fulfill(w,{receipt:'order-002',sku:'gems-100',cents:99}),null);
  assert.equal(w.gems,245);
  console.log('56 days, 280 matches, XP, 120 gems, 19800 gold, inventory rollover and order replay passed');
 }finally{await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
