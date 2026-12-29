'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
test('default royal catalog, prices, and cosmetic-only checkout',async t=>{
 const dir=fs.mkdtempSync(require('node:os').tmpdir()+'/effects-');
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const key='e'.repeat(64);
 fs.writeFileSync(dir+'/'+key+'.json',JSON.stringify({revision:0,gems:1000,owned:[]}));
 delete process.env.CROWNIX_ROYAL_REWARDS;
 const {run}=require('../shop').createShop(dir,()=>Date.parse('2026-12-26'));
 const r=await run(key,'read');
 assert.equal(r.royalPaymentsEnabled,false);
 assert.equal(r.daily.currency,'gold');
 assert.deepEqual(r.royalCatalog.map(item=>item.id).sort(),[
  'royal-crimson-card','royal-gold-frame','dragon-horse','dragon-rider','dragon-card',
  'dragon-frame','dragon-armor','dragon-sword','dragon-board','four-kingdoms',
  'dragon-victory','dragon-entrance'
 ].sort());
 assert.ok(r.royalCatalog.every(item=>item.cosmeticOnly));
 const free=process.env.NODE_ENV!=='production'&&process.env.CROWNIX_FREE_ISLANDS!=='0';
 for (const item of r.royalCatalog.filter(item=>item.category==='board')) {
  assert.equal(item.price,free?0:450);
  if(free) assert.ok((await run(key,'royal-equip',item.id)).ok);
 }
 for(const id of ['dragon-entrance','dragon-victory']){
  assert.equal((await run(key,'royal-equip',id)).error,'LOCKED');
  assert.ok((await run(key,'royal-buy',id)).ok);
  assert.ok((await run(key,'royal-equip',id)).ok);
 }
 const saved=await run(key,'read');
 assert.equal(saved.wallet.gems,0);
 assert.equal(saved.royalInventory.equipped.victory,'dragon-victory');
 assert.equal(saved.royalInventory.equipped.entrance,'dragon-entrance');
});
test('one entrance and winner animation per match including reconnect',()=>{
 const store=new Map();
 function client(){
  const window={};
  vm.runInNewContext(fs.readFileSync(__dirname+'/../public/js/memory.js','utf8'),{window,document:{},performance,sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
  return window.RoyalMemory;
 }
 const st={presentationId:'1',opening:true,players:[{color:'red',skin:{dragonEntrance:true,dragonVictory:true}}]};
 const c=client();
 assert.equal(c.present(st,'entrance'),1800);
 assert.equal(client().present(st,'entrance'),0);
 st.winner='blue';assert.equal(c.present(st,'victory'),0);
 st.winner='red';assert.equal(c.present(st,'victory'),1550);
 assert.equal(client().present(st,'victory'),0);
});
test('Three.js effects stay finite and release scene nodes',async()=>{
 const T=await import('three');
 const code=fs.readFileSync(__dirname+'/../public/js/dragon-effects.js','utf8').replace('/vendor/three.module.js',require('node:url').pathToFileURL(__dirname+'/../node_modules/three/build/three.module.js').href);
 const {flight}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
 for(const kind of ['entrance','victory']){
  const scene=new T.Scene(),fx=flight(scene,kind,'yellow');
  for(let i=0;i<=30;i++){
   fx.frame(i/30);
   scene.traverse(o=>{if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))});
  }
  fx.dispose();assert.equal(scene.children.length,0);
 }
});
