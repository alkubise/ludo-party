'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
process.env.CROWNIX_ROYAL_REWARDS='1';
// This suite tests paid checkout, including the 450-gem board. Disable
// development-only free boards before shop.js loads its catalog.
process.env.CROWNIX_FREE_ISLANDS='0';
process.env.CROWNIX_SEASON_START='2026-12-01';
const {createShop}=require('../shop');

test('atomic settlements survive restart, cap, rejection and replay',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'crownix-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const key='a'.repeat(64),file=path.join(dir,key+'.json');
  const open=()=>createShop(dir,()=>Date.parse('2026-12-02'));
  const {run}=open();
  const raw=async()=>JSON.parse(await fs.readFile(file,'utf8'));
  const prize={matchId:'first',games:1,wins:1,place:1,successfulMoves:5};
  const pair=await Promise.all([run(key,'prize',prize),run(key,'prize',prize)]);
  assert.deepEqual(pair.map(r=>r.error),[null,'CLAIMED']);
  assert.equal(pair[0].goals.find(g=>g.id==='daily-memory').count,5);
  assert.equal((await open().run(key,'prize',prize)).error,'CLAIMED');
  assert.equal((await run(key,'mission','daily-memory')).wallet.gold,55);
  assert.equal((await run(key,'daily')).wallet.gold,75);
  assert.equal((await run(key,'buy','snow')).wallet.gems,10);
  assert.equal((await run(key,"mission","daily-memory")).error,"CLAIMED");
  assert.equal((await run(key,"read")).royalSeason.xp,250);
  const saved=await raw();
  assert.deepEqual(saved.royalLedger.map(e=>e.delta),[30,25,20,-15]);
  assert.equal((await run(key,'buy','sun')).error,'FUNDS');
  assert.equal((await run(key,'daily')).error,'CLAIMED');
  assert.deepEqual(await raw(),saved);
  for(let i=0;i<5;i++)assert.ok((await run(key,'prize',{...prize,matchId:'round'+i})).ok);
  assert.equal((await open().run(key,'prize',{...prize,matchId:'round4'})).error,'CLAIMED');
  const {wallet}=await open().run(key,'read');
  assert.equal(wallet.gold,195);
  assert.equal(wallet.onlineGames,6);
  assert.equal(wallet.royalLedger,undefined);
  assert.equal(wallet.royalSettlements,undefined);
  assert.ok(wallet.owned.includes('snow'));
});

test('free track reaches 50 within 56 days, with no paid XP',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'season-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  let now=Date.parse('2026-12-01');
  const {run}=createShop(dir,()=>now);
  const key='b'.repeat(64);
  for(let day=0;day<50;day++){
    for(let i=0;i<4;i++){
      const result=await run(key,'prize',{matchId:day+'-'+i,games:1,wins:1,place:1,successfulMoves:2});
      assert.ok(result.ok);
    }
    for(const id of ['daily-games','daily-wins','daily-memory','daily-complete'])
      assert.ok((await run(key,'mission',id)).ok);
    now+=86400000;
  }
  const r=await run(key,'royal-season-claim','50-gold');
  assert.equal(r.royalSeason.level,50);
  assert.equal(r.wallet.gold,50*(4*30+130)+300);
  assert.equal((await run(key,'royal-season-claim','50-gold')).error,'CLAIMED');
  assert.equal((await run(key,'mission','weekly-wins')).royalSeason.xp,50000);
});

test('lifetime claims survive resets and shared weekly rewards cannot be collected twice',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'career-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const key='c'.repeat(64),file=path.join(dir,key+'.json');
  let now=Date.parse('2026-12-06T23:59:59Z');
  const week=require('../royal-economy').weekKey(now);
  const open=()=>createShop(dir,()=>now);
  await fs.writeFile(file,JSON.stringify({revision:3,gems:12,gold:90,owned:['palace'],missions:{
    weekly:{date:week,claims:['wins'],wins:4},
    career:{date:0,claims:['wins'],wins:100,streak:10,captures:500}
  }}));
  const {run}=open();
  const r=await run(key,'read');
  assert.equal(r.goals.filter(g=>g.period==='career').length,3);
  assert.equal(r.goals.find(g=>g.id==='weekly-wins').endsAt,now+1000);
  for(const id of ['career-wins','weekly-wins'])assert.equal((await run(key,'mission',id)).error,'CLAIMED');
  const pair=await Promise.all([1,2].map(()=>run(key,'mission','career-streak')));
  assert.deepEqual(pair.map(r=>r.error),[null,'CLAIMED']);
  assert.equal(pair[0].wallet.gems,27);
  assert.equal(pair[0].royalSeason.xp,0);
  now+=1000;
  assert.equal((await open().run(key,'mission','career-streak')).error,'CLAIMED');
  assert.equal((await run(key,'mission','weekly-wins')).error,'INCOMPLETE');
  const result=await run(key,'mission','career-captures');
  assert.equal(result.wallet.gems,52);
  assert.equal(result.wallet.gold,90);
  assert.deepEqual(JSON.parse(await fs.readFile(file)).royalLedger.map(x=>x.reason),['achievement','achievement']);
});

test('store charges once, restores the selected back and preserves original styles',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'backs-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const key='d'.repeat(64),file=path.join(dir,key+'.json');
  const run=(op,id)=>createShop(dir).run(key,op,id);
  await fs.writeFile(file,JSON.stringify({revision:0,gold:750,gems:200,owned:['palace','ice'],equipped:'ice'}));
  assert.equal((await run('royal-equip','dragon-card')).error,'LOCKED');
  assert.equal((await run('royal-buy','dragon-profile')).error,'ITEM');
  const shop=createShop(dir);
  const pair=await Promise.all([1,2].map(()=>shop.run(key,'royal-buy','dragon-card')));
  assert.deepEqual(pair.map(x=>x.error),[null,'OWNED']);
  assert.equal((await run('royal-buy','royal-crimson-card')).wallet.gold,0);
  for(const id of ['dragon-card','royal-crimson-card']){
    assert.ok((await run('royal-equip',id)).ok);
    assert.equal((await run('read')).royalInventory.equipped['memory-card'],id);
  }
  const r=await run('royal-unequip','memory-card');
  assert.equal(r.royalInventory.equipped['memory-card'],undefined);
  assert.equal(r.royalInventory.owned.length,2);
  assert.equal(r.wallet.equipped,'ice');
  assert.equal(r.wallet.gems,110);
  assert.deepEqual(JSON.parse(await fs.readFile(file)).royalLedger.map(x=>x.delta),[-90,-750]);
});

test('frame ownership, private inventory and online player card sync',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'frames-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const token='e'.repeat(64),shop=createShop(dir),key=shop.account(token);
  await fs.writeFile(path.join(dir,key+'.json'),JSON.stringify({revision:1,gems:210,gold:1200,identity:{name:'Knight',id:'player1'},owned:['palace']}));
  let handle;
  const socket={data:{},handshake:{auth:{wallet:token}},join(){},on(k,h){handle=h},to:()=>({emit(){}})};
  socket.nsp={adapter:{rooms:new Map([['wallet:'+key,['s']]])},sockets:new Map([['s',socket]])};
  shop.bind(socket,()=>false,()=>{});
  const call=(op,id)=>new Promise(resolve=>handle({op,id},resolve));
  assert.equal((await call('royal-equip','dragon-frame')).error,'LOCKED');
  for(const id of ['dragon-card','dragon-frame','royal-gold-frame']){
    assert.ok((await call('royal-buy',id)).ok);
    assert.ok((await call('royal-equip',id)).ok);
    if(id!=='dragon-card')assert.equal(socket.data.card.royalFrame,id);
  }
  const r=await createShop(dir).run(key,'read');
  assert.deepEqual(r.royalInventory.equipped,{'memory-card':'dragon-card',frame:'royal-gold-frame'});
  assert.equal(r.wallet.gold,0);
  assert.equal(r.wallet.gems,0);
  assert.equal(socket.data.card.royalInventory,undefined);
  assert.equal(socket.data.card.gems,undefined);
  assert.ok((await call('royal-unequip','frame')).ok);
  assert.equal(socket.data.card.royalFrame,undefined);
  assert.equal((await call('read')).royalInventory.equipped['memory-card'],'dragon-card');
  const fake={identity:{name:'Test'},royalInventory:{equipped:{frame:'dragon-frame'},owned:[]}};
  assert.equal(require('../player-card').view(fake).royalFrame,undefined);
});

test('dragon horse purchase and gear switch update the public livery without losing ownership',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dragon-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const token='f'.repeat(64),shop=createShop(dir),key=shop.account(token);
  await fs.writeFile(path.join(dir,key+'.json'),JSON.stringify({revision:0,gems:100,owned:['palace']}));
  let handle;
  const socket={data:{},handshake:{auth:{wallet:token}},join(){},on(k,h){handle=h},to:()=>({emit(){}})};
  socket.nsp={adapter:{rooms:new Map([['wallet:'+key,['s']]])},sockets:new Map([['s',socket]])};
  shop.bind(socket,()=>false,()=>{});
  const call=(op,id='dragon-horse')=>new Promise(resolve=>handle({op,id},resolve));
  assert.equal((await call('royal-equip')).error,'LOCKED');
  assert.equal((await call('royal-buy')).wallet.gems,0);
  assert.ok((await call('royal-equip')).ok);
  assert.equal(socket.data.livery,'dragon-horse');
  assert.equal((await createShop(dir).run(key,'read')).royalInventory.equipped.horse,'dragon-horse');
  assert.ok((await call('equip','standard')).ok);
  assert.equal(socket.data.livery,'standard');
  assert.ok((await call('royal-equip')).ok);
  assert.equal(socket.data.livery,'dragon-horse');
});

test('dragon rider and horse remain independent across purchase, reconnect and removal',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'rider-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const token='7'.repeat(64),shop=createShop(dir),key=shop.account(token);
  await fs.writeFile(path.join(dir,key+'.json'),JSON.stringify({revision:0,gems:320,owned:['palace']}));
  let handle;
  const socket={data:{},handshake:{auth:{wallet:token}},join(){},on(k,h){handle=h},to:()=>({emit(){}})};
  socket.nsp={adapter:{rooms:new Map([['wallet:'+key,['s']]])},sockets:new Map([['s',socket]])};
  shop.bind(socket,()=>false,()=>{});
  const call=(op,id='dragon-rider')=>new Promise(resolve=>handle({op,id},resolve));
  assert.equal((await call('royal-equip')).error,'LOCKED');
  assert.equal((await call('royal-buy')).wallet.gems,100);
  assert.ok((await call('royal-equip')).ok);
  assert.equal(socket.data.dragonRider,true);
  assert.equal(socket.data.livery,'standard');
  assert.ok((await call('royal-buy','dragon-horse')).ok);
  assert.ok((await call('royal-equip','dragon-horse')).ok);
  const r=await createShop(dir).run(key,'read');
  assert.equal(r.wallet.gems,0);
  assert.deepEqual(r.royalInventory.equipped,{rider:'dragon-rider',horse:'dragon-horse'});
  assert.ok((await call('royal-unequip','rider')).ok);
  assert.equal(socket.data.dragonRider,false);
  assert.equal(socket.data.livery,'dragon-horse');
  assert.ok((await call('royal-equip')).ok);
  assert.ok((await call('equip','standard')).ok);
  assert.equal(socket.data.dragonRider,true);
});

test('verified sword and shield slots change independently of rider and mount',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'arms-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const token='8'.repeat(64),shop=createShop(dir),key=shop.account(token);
  await fs.writeFile(path.join(dir,key+'.json'),JSON.stringify({revision:0,gems:700,owned:['palace']}));
  let handle;
  const socket={data:{},handshake:{auth:{wallet:token}},join(){},on(k,h){handle=h},to:()=>({emit(){}})};
  socket.nsp={adapter:{rooms:new Map([['wallet:'+key,['s']]])},sockets:new Map([['s',socket]])};
  shop.bind(socket,()=>false,()=>{});
  const call=(op,id)=>new Promise(resolve=>handle({op,id},resolve));
  for(const id of ['dragon-sword','dragon-armor','dragon-rider','dragon-horse']){
    assert.equal((await call('royal-equip',id)).error,'LOCKED');
    assert.ok((await call('royal-buy',id)).ok);
    assert.ok((await call('royal-equip',id)).ok);
  }
  const r=await createShop(dir).run(key,'read');
  assert.equal(r.wallet.gems,0);
  assert.deepEqual(r.royalInventory.equipped,{weapon:'dragon-sword',armor:'dragon-armor',rider:'dragon-rider',horse:'dragon-horse'});
  assert.deepEqual((await call('history')).rows.map(x=>x.delta),[-100,-220,-200,-180]);
  assert.equal(socket.data.dragonSword,true);
  assert.equal(socket.data.dragonShield,true);
  await call('royal-unequip','weapon');
  assert.equal(socket.data.dragonSword,false);
  assert.equal(socket.data.dragonShield,true);
  await call('royal-equip','dragon-sword');
  await call('royal-unequip','armor');
  assert.equal(socket.data.dragonSword,true);
  assert.equal(socket.data.dragonShield,false);
  assert.equal(socket.data.dragonRider,true);
  assert.equal(socket.data.livery,'dragon-horse');
});

test('Dragon board costs 450 once and can be removed without losing the old board or card',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dragon-board-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const key='a'.repeat(64),file=path.join(dir,key+'.json');
  await fs.writeFile(file,JSON.stringify({revision:0,owned:['palace'],gems:540,gold:300}));
  const {run}=createShop(dir);
  const id='dragon-board';
  assert.equal((await run(key,'royal-equip',id)).error,'LOCKED');
  const buys=await Promise.all([run(key,'royal-buy',id),run(key,'royal-buy',id)]);
  assert.equal(buys.filter(x=>x.ok).length,1);
  assert.equal((await run(key,'royal-equip',id)).wallet.gems,90);
  await run(key,'royal-buy','dragon-card');
  await run(key,'royal-equip','dragon-card');
  const restored=await createShop(dir).run(key,'read');
  assert.equal(restored.royalInventory.equipped.board,id);
  const r=await run(key,'royal-unequip','board');
  assert.equal(r.wallet.gold,300);
  assert.equal(r.wallet.gems,0);
  assert.deepEqual(r.royalInventory.equipped,{'memory-card':'dragon-card'});
  assert.ok((await run(key,'royal-equip',id)).ok);
  assert.deepEqual(JSON.parse(await fs.readFile(file)).royalLedger.map(e=>e.delta),[-450,-90]);
});
