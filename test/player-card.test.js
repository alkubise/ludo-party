'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs/promises');
const {tmpdir}=require('node:os');
const net=require('node:net');
const {io}=require('socket.io-client');
const {randomBytes}=require('node:crypto');
const {setTimeout:sleep}=require('node:timers/promises');
const sockets=[];
const token=()=>randomBytes(32).toString('hex');
const call=(s,e,d)=>s.timeout(5000).emitWithAck(e,d);
const edit=(s,id)=>call(s,'shop:action',{op:'profile',id});
let child,port,dir;
async function connect(wallet=token()){
  const s=io('http://127.0.0.1:'+port,{transports:['websocket'],auth:{wallet},forceNew:true});
  sockets.push(s);
  for(const e of ['room:state','battle:state'])s.on(e,state=>s.state=state);
  await once(s,'connect');return s;
}
async function play(battle){
  const key=token(),a=await connect(key),b=await connect(),other=await connect(key);
  const data={previous:'',name:'عمر',pixels:Buffer.alloc(128*128*3,89)};
  assert.equal((await edit(a,{...data,pixels:'https://example.org/'})).error,'BAD_PHOTO');
  const r=await edit(a,data);
  assert(r.ok);
  const profile=r.wallet.identity;
  assert(profile.photo.startsWith('data:image/png;base64,iVBOR'));
  const enter=await call(a,battle?'battle:create-room':'room:create',{name:'spoof',color:'red'});
  assert(enter.ok);
  const join=await call(b,battle?'battle:join-room':'room:join',{name:'فارس',code:enter.code});
  assert(join.ok);
  const red=()=>b.state?.players.find(p=>p?.color==='red');
  for(let i=0;i<80&&!red();i++)await sleep(15);
  assert.equal(red().name,'عمر');
  assert.equal(red().card.id,profile.id);
  assert(!JSON.stringify(b.state).includes('base64'));
  assert(!JSON.stringify(b.state).includes(key));
  const photo={color:'red',battle,photoId:profile.photoId};
  assert.equal((await call(b,'profile:photo',photo)).photo,profile.photo);
  assert(!(await call(other,'profile:photo',photo)).ok);
  const gift=once(a,'game:gift');
  assert((await call(b,'game:gift',{battle,gift:'chest',to:'red'})).ok);
  assert.equal((await gift)[0].to,'red');
  assert((await call(b,'profile:contact',{...photo,id:profile.id})).ok);
  assert.equal((await call(b,'shop:action',{op:'read'})).wallet.contacts[0].id,profile.id);
  assert.equal((await edit(a,{previous:'عمر',name:'ليث'})).error,'CONFIRM');
  const pair=await Promise.all([a,other].map((s,i)=>edit(s,{previous:'عمر',name:i?'نور':'ليث',confirm:true})));
  assert.equal(pair.filter(r=>r.ok).length,1);
  const name=pair.find(r=>r.ok).wallet.identity.name;
  for(let i=0;i<80&&red().name!==name;i++)await sleep(15);
  assert.equal(red().name,name);
  a.disconnect();
  const fresh=await connect(key);
  assert.equal((await edit(fresh,{name:'خالد',previous:name,confirm:true})).error,'NAME_LOCKED');
  assert((await call(fresh,battle?'battle:rejoin':'room:rejoin',{code:enter.code,pid:enter.pid})).ok);
  assert((await edit(fresh,{name,previous:name,pixels:null})).ok);
  assert(!(await call(b,'profile:photo',photo)).ok);
  assert.equal((await call(fresh,'shop:action',{op:'read'})).wallet.identity.renamed,true);
  for(const s of sockets)s.disconnect();
  console.log(battle?'Battle':'Classic','private photo, contacts, concurrent rename, reconnect and removal passed');
}
(async()=>{
  dir=await fs.mkdtemp(tmpdir()+'/royal-identity-');
  for(const battle of [false,true]){
  const server=net.createServer();server.listen(0,'127.0.0.1');await once(server,'listening');port=server.address().port;server.close();
  child=spawn(process.execPath,['server.js'],{env:{PATH:process.env.PATH,PORT:String(port),LUDO_FAST:'1',LUDO_SHOP_DIR:dir},stdio:['ignore','pipe','inherit']});
  await once(child.stdout,'data');
  await play(battle);
  child.kill();await once(child,"exit");
  }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  sockets.forEach(s=>s.disconnect());child?.kill();
  if(dir)await fs.rm(dir,{recursive:true,force:true});
});
