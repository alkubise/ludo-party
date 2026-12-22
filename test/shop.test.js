'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createShop}=require('../shop');
const os=require('node:os');
const path=require('node:path');
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'palaces-'));
 try{
   const shop=createShop(dir),key=shop.account('3'.repeat(64));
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
   shop.bind({data:{},handshake:{auth:{wallet:'3'.repeat(64)}},join(){},on:(k,h)=>{handle=h}},()=>false);
   assert.equal((await new Promise(cb=>handle({op:'prize',id:2000},cb))).error,'ACTION');
   console.log('Shop: balance, ownership, persistence, parallel buys, award cap and forged prize passed');
 }finally{await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
