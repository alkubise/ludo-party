'use strict';
// Keep regression coverage for installations explicitly using the legacy economy.
process.env.CROWNIX_ROYAL_REWARDS='0';
const assert=require('node:assert/strict');
const {createShop}=require('../shop');
const {cloudWallet}=require('../cloud-wallet');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const rows=new Map(),user='00000000-0000-4000-8000-000000000001';
let outage=false;
async function send(url,options){
  const {headers,method,body}=options;
  if(url.endsWith('/auth/v1/user')){
    assert.equal(headers.apikey,'public');
    const token=headers.Authorization;
    if(!['Bearer first','Bearer other'].includes(token))return new Response(null,{status:401});
    return Response.json({id:token==='Bearer first'?user:user.slice(0,-1)+'2',email_confirmed_at:'verified'});
  }
  assert.equal(headers.apikey,'sb_secret_test');
  if(outage)throw Error('offline');
  const params=new URL(url).searchParams;
  const owner=params.get('owner')?.slice(3);
  const row=rows.get(owner);
  if(method==='GET')return Response.json(row?[row]:[]);
  const data=JSON.parse(body);
  if(method==='POST'){
    if(rows.has(data.owner)||data.source_guest&&[...rows.values()].some(r=>r.source_guest===data.source_guest))
      return new Response(null,{status:409});
    rows.set(data.owner,data);return Response.json([data]);
  }
  assert.equal(method,'PATCH');
  if(params.get('revision')!=='eq.'+row.revision)return Response.json([]);
  Object.assign(row,data);return Response.json([row]);
}
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'cloud-shop-'));
 try{
   const cloud=cloudWallet({url:'https://example.invalid',key:'public'},'sb_secret_test',send);
   const server=()=>createShop(dir,()=>Date.UTC(2026,11,22),cloud);
   function connect(accessToken,wallet='a'.repeat(64)){
     let handle;
     server().bind({data:{},handshake:{auth:{accessToken,wallet}},join(){},on:(k,h)=>{handle=h},to:()=>({emit(){}})},()=>false);
     return (op,id,before)=>new Promise(resolve=>handle({op,id,before},resolve));
   }
   await connect(undefined)('buy','ice');
   assert.equal((await connect('invalid')('daily')).error,'SESSION');
   assert.equal(rows.size,0);
   const first=connect('first');
   assert.equal((await first('equip','ice')).wallet.gems,5);
   const second=connect('first','b'.repeat(64));
   assert.equal((await second('read')).wallet.equipped,'ice');
   const claims=await Promise.all([first('daily'),second('daily')]);
   assert.equal(claims.filter(r=>r.ok).length,1);
   assert.equal((await second('read')).wallet.gems,7);
   assert.equal((await connect('other')('read')).wallet.gems,25);
   const history=await second('history');
   assert.deepEqual(history.rows.map(x=>x.delta),[2,-20]);
   assert.equal(history.rows[1].item,'ice');
   assert.equal(history.rows[0].after,7);
   assert.equal(history.rows[0].id,undefined);
   assert.equal(history.wallet,undefined);
   assert.deepEqual((await connect('other')('history',user)).rows,[]);
   assert.equal((await first('history',null,-1)).error,'CURSOR');
   assert.equal((await first('history',null,1)).rows.length,1);
   assert.equal((await connect('invalid')('history')).error,'SESSION');
   const created=await first('profile',{previous:'',name:'ليث',pixels:Buffer.alloc(49152,128)});
   assert(created.ok);
   assert.equal((await second('read')).wallet.identity.photo,created.wallet.identity.photo);
   const renames=await Promise.all([first,second].map((call,i)=>
     call('profile',{previous:'ليث',name:i?'عمر':'علي',confirm:true})));
   assert.equal(renames.filter(r=>r.ok).length,1);
   const stored=(await connect('first','c'.repeat(64))('read')).wallet.identity;
   assert.equal(stored.renamed,true);
   assert.equal((await first('profile',{previous:stored.name,name:'نور',confirm:true})).error,'NAME_LOCKED');
   assert.equal((await connect('other')('read')).wallet.identity,undefined);
   outage=true;
   assert.equal((await first('equip','palace')).error,'SAVE');
   assert.equal((await connect(undefined)('read')).wallet.gems,5);
   console.log('Cloud wallet mock: identity, import once, multi-device race, guest isolation and outage passed');
 }finally{await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
