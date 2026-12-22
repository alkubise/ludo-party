'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createShop}=require('../shop');
const os=require('node:os');
const path=require('node:path');
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'palaces-'));
 try{
   let now=Date.UTC(2026,11,22,23,59,59);
   const shop=createShop(dir,()=>now),key=shop.account('3'.repeat(64));
   const tx=(op,id)=>shop.run(key,op,id);
   assert.equal((await tx('read')).wallet.gems,25);
   assert.equal((await tx('buy','__proto__')).error,'ITEM');
   assert.equal((await tx('equip','ice')).error,'LOCKED');
   assert.equal((await tx('buy','cloud')).error,'FUNDS');
   const group=await Promise.all([tx('buy','ice'),tx('buy','ice')]);
   assert.equal(group.filter(r=>r.ok).length,1);
   assert.equal((await tx('equip','ice')).wallet.gems,5);
   assert.equal((await createShop(dir).run(key,'read')).wallet.equipped,'ice');
   const socket={data:{shopKey:key}},io={sockets:{sockets:new Map([['sid',socket]])},to:()=>({emit(){}})};
   const match={},list=[{sid:'sid',connected:true,color:'red'}];
   shop.reward(io,match,list,'red');shop.reward(io,match,list,'red');
   assert.equal((await tx('read')).wallet.gems,10);
   for(let i=0;i<15;i++)shop.reward(io,{},list,'blue');
   assert.equal((await tx('read')).wallet.gems,35);
   assert.equal((await tx('buy','cloud')).wallet.gems,0);
   let handle;
   shop.bind({data:{},handshake:{auth:{wallet:'3'.repeat(64)}},join(){},to(){return {emit(){}}},on:(k,h)=>{handle=h}},()=>false);
   assert.equal((await new Promise(cb=>handle({op:'prize',id:2000},cb))).error,'ACTION');
   const claim=()=>new Promise(cb=>handle({op:'daily',id:9999,amount:9999},cb));
   const pair=await Promise.all([claim(),claim()]);
   assert.deepEqual(pair.map(r=>r.error),[null,'CLAIMED']);
   assert.equal(pair[0].daily.remaining,1000);
   assert.equal(pair[0].wallet.gems,2);
   assert.equal(pair[0].daily.earned,30);
   assert.equal((await createShop(dir,()=>now).run(key,'daily')).error,'CLAIMED');
   now+=1000;
   assert.equal((await tx('read')).daily.earned,0);
   let balance=2;
   for(const gift of [3,4,5,6,7,10,2]){
     const result=await claim();
     assert.equal(result.wallet.gems,balance+=gift);
     assert.equal(result.wallet.equipped,'ice');
     now+=2*86400000;
   }
   console.log('Daily chest: double claim, midnight, missed days, restart, rollover and independent cap passed');
   console.log('Shop: balance, ownership, persistence, parallel buys, award cap and forged prize passed');
 }finally{await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
