'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
process.env.CROWNIX_ROYAL_REWARDS='1';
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
