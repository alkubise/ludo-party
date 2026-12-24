'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const net=require('node:net');
const {io}=require('socket.io-client');
const sockets=[];
let child,port,seq=0;
async function connect(){
 const s=io('http://127.0.0.1:'+port,{transports:['websocket'],forceNew:true});
 sockets.push(s);
 s.onAny((event,data)=>{
   if(event==='memory:sync')s.memory=data;
   if(['room:state','battle:state'].includes(event))s.room=data;
   if(['room:state','battle:state','memory:sync'].includes(event))assert(!JSON.stringify(data).includes('"deck"'));
 });
 await once(s,'connect');return s;
}
const call=(s,e,d={})=>s.timeout(4000).emitWithAck(e,d);
async function play(battle){
 const clients=await Promise.all([connect(),connect(),connect(),connect()]);
 const host=clients[0],enter=await call(host,battle?'battle:create-room':'room:create',{name:'Host',color:'red',kit:['spear','shield','horn'],memoryMs:5000});
 assert(enter.ok);
 for(const s of clients.slice(1)){
   const join=await call(s,battle?'battle:join-room':'room:join',{name:'Friend',kit:['sword','wall','dash'],code:enter.code});
   assert(join.ok,JSON.stringify(join));
   assert((await call(s,battle?'battle:ready':'room:ready',{ready:true})).ok);
 }
 assert((await call(host,battle?'battle:start':'game:start')).ok);
 const sync=s=>call(s,'memory:action',{battle,op:'sync'}).then(r=>r.state);
 const send=(s,state,op,data={})=>call(s,'memory:action',{...state,battle,op,requestId:'test'+(++seq),...data});
 const shown=await Promise.all(clients.map(async s=>send(s,await sync(s),'reveal')));
 for(const r of shown)assert.equal(new Set(r.deck).size,6);
 for(const r of shown)assert.equal(r.duration,2000);
 assert.equal(battle?host.room.timer:host.room.settings.timer,10);
 assert(shown[0].state.seconds>11.8&&shown[0].state.seconds<=12);
 const deck=shown[0].deck;
 assert.equal((await call(host,battle?'battle:roll-dice':'game:roll')).error,'MEMORY_REQUIRED');
 assert(!(await send(host,await sync(host),'target',{target:6})).ok);
 host.disconnect();
 const restored=clients[0]=await connect();
 assert((await call(restored,battle?'battle:rejoin':'room:rejoin',enter)).ok);
 assert.equal((await send(restored,await sync(restored),'reveal')).error,'ALREADY_SHOWN');
 await sleep(2050);
 const current=await sync(restored);
 assert(current.turn);
 assert(!(await send(clients[1],current,'card',{slot:0})).ok);
 assert(!(await send(restored,current,'discard',{target:1})).ok);
 assert(!(await send(restored,current,'target',{target:6})).ok);
 const hit=await send(restored,current,'card',{slot:deck.indexOf(6)});
 assert.equal(hit.value,6);
 const left=(await sync(restored)).seconds;assert(left>0&&left<10);
 assert.deepEqual((await sync(restored)).spent,{[deck.indexOf(6)]:6});
 assert(!(await send(restored,current,'card',{target:6,slot:deck.indexOf(6)})).ok);
 const move=battle?'battle:move-piece':'game:move';
 assert(!(await call(restored,move,{token:0,piece:0})).ok);
 assert((await call(restored,move,{...current,token:0,piece:0})).ok);
 assert(!(await sync(restored)).turn);
 const turns=await Promise.all(clients.map(sync));
 const next=clients[turns.findIndex(s=>s.turn)];
 assert(next);
 if(battle){
   const scene=next.room.scene;
   assert(scene);
   assert.equal((await sync(next)).scene,true);
   assert.equal((await sync(next)).seconds,null);
   assert.equal((await send(next,await sync(next),'card',{slot:0})).error,'COMBAT_ACTIVE');
   const clock=once(next,'battle:clock');
   // No acknowledgement: a disconnected or slow client cannot stall play.
   await clock;
   assert((await sync(next)).seconds>9.8);
 }
 const slot=shown[clients.indexOf(next)].deck.indexOf(1);
 const pass=await send(next,await sync(next),'card',{slot,target:6,value:6});
 assert.deepEqual(pass,{ok:true,outcome:'pass',value:1});
 const after=await sync(next);assert.deepEqual(after.spent,{[slot]:1});assert(!after.turn);assert.equal(after.stats.blocked,1);
 if(battle){
   for(let i=0;i<2;i++){
     const actor=clients[(await Promise.all(clients.map(sync))).findIndex(s=>s.turn)];
     const slot=shown[clients.indexOf(actor)].deck.indexOf(2);
     assert.equal((await send(actor,await sync(actor),'card',{slot})).outcome,'pass');
   }
   const stamp=await sync(restored);
   assert(stamp.turn);
   assert.deepEqual(restored.room.game.inventory[stamp.playerId],['spear','shield','horn']);
   assert.deepEqual(restored.room.game.inventory[restored.room.game.players[1]],['sword','wall','dash']);
   const skill={kind:'shield',piece:0,opId:'guard-1'};
   const use=data=>call(restored,'battle:use-powerup',data);
   assert.equal((await use({...current,...skill})).error,'STALE');
   assert.equal((await use({...stamp,...skill})).ok,true);
   assert.equal((await use({...stamp,...skill})).error,'COMBAT_ACTIVE');
   assert.equal((await use({...stamp,...skill,opId:'guard-2'})).error,'COMBAT_ACTIVE');
   assert.equal(restored.room.game.war.energy[stamp.playerId],1);
   assert(restored.room.game.shields[stamp.playerId][0]);
   const scene=restored.room.scene,deadline=restored.room.deadline;
   assert(scene&&scene.until>Date.now());
   clients[1].emit('battle:scene-done',scene);
   restored.emit('battle:scene-done',{id:'stale'});
   await sleep(150);
   assert.equal((await sync(restored)).seconds,null);
   assert.equal((await sync(restored)).scene,true);
   const clock=once(restored,'battle:clock');
   restored.emit('battle:scene-done',scene);
   const [msg]=await clock;
   assert.equal(deadline,0);
   assert(msg.deadline>Date.now()+9800);
   restored.emit('battle:scene-done',scene);
   const seconds=(await sync(restored)).seconds;
   assert(seconds>9.8&&seconds<=10);
 }
 clients.forEach(s=>s.disconnect());
 console.log('Memory 4 seats, private reveal, rejoin, move, six, stale inputs and forced pass:',battle?'Battle':'Classic');
}
async function classicCapture(){
 const red=await connect(),green=await connect();
 const enter=await call(red,'room:create',{name:'Red',color:'red',memoryMs:2000});
 assert(enter.ok);
 assert((await call(green,'room:join',{name:'Green',color:'green',code:enter.code})).ok);
 assert((await call(green,'room:ready',{ready:true})).ok);
 assert((await call(red,'game:start')).ok);
 const sync=s=>call(s,'memory:action',{op:'sync'}).then(r=>r.state);
 const send=(s,state,op,data={})=>call(s,'memory:action',{...state,op,requestId:'capture'+(++seq),...data});
 const decks=await Promise.all([red,green].map(async s=>(await send(s,await sync(s),'reveal')).deck));
 await sleep(2050);
 async function move(s,value,pass=false){
   const stamp=await sync(s);
   assert(stamp.turn);
   const result=await send(s,stamp,'card',{slot:decks[s===red?0:1].indexOf(value)});
   assert.equal(result.outcome,pass?'pass':'success');
   if(!pass)assert((await call(s,'game:move',{...stamp,token:0})).ok);
 }
 await move(red,6);await move(green,2,true);
 await move(red,5);await move(green,3,true);
 await move(red,4);await move(green,4,true);
 await move(red,3);await move(green,6);
 await move(red,2);await move(green,1);await sleep(100);
 const active=red.room.turn==='red'?red:green,other=active===red?green:red;
 assert.equal(active.room.action.type,'capture');
 const scene=active.room.scene;
 assert(scene);assert.equal(active.room.deadline,null);
 assert.equal((await send(active,await sync(active),'card',{slot:0})).error,'COMBAT_ACTIVE');
 assert.equal((await call(active,'game:move',{token:0})).error,'COMBAT_ACTIVE');
 other.emit('game:scene-done',{id:scene.id});
 active.emit('game:scene-done',{id:'stale'});
 await sleep(100);
 assert.equal((await sync(active)).scene,true);
 active.emit('game:scene-done',{id:scene.id});
 await sleep(100);
 const state=await sync(active);
 assert.equal(state.scene,false);assert(state.seconds>9.7&&state.seconds<=10);
 active.emit('game:scene-done',{id:scene.id});
 assert.equal((await sync(active)).scene,false);
 red.disconnect();green.disconnect();
 console.log('Classic capture locks the server and restarts the full 10-second turn');
}
async function publicMatchmaking(){
 const list=await Promise.all(Array.from({length:6},()=>connect()));
 const [a,b,c,d,e,f]=list;
 const find=(s,mode,count)=>call(s,'match:find',{name:'Online',color:'red',mode,count,kit:['spear','shield','horn']});
 const found=s=>once(s,'match:found').then(x=>x[0]);
 let aFound=found(a),bFound=found(b);
 assert((await find(a,'classic',2)).ok);
 assert((await find(a,'classic',2)).ok); // duplicate request cannot create another seat
 assert((await find(b,'classic',2)).ok);
 const [one,two]=await Promise.all([aFound,bFound]);
 assert.equal(one.code,two.code);assert.notEqual(one.color,two.color);
 assert.equal(one.humans,2);assert.equal(one.bots,0);
 await sleep(80);
 assert.equal(a.room.publicMatch,true);assert.equal(a.room.phase,'playing');
 assert.equal(a.room.settings.timer,10);assert.equal(a.room.memoryMs,2000);
 assert.equal(a.room.players.filter(Boolean).length,2);
 assert.equal((await find(a,'battle',2)).error,'MATCH_ACTIVE');
 // Classic fills remaining seats only after the queue's timeout.
 const start=Date.now();let fallback=found(c);
 assert((await find(c,'classic',4)).ok);
 const mixed=await fallback;assert(Date.now()-start>=550);
 assert.equal(mixed.humans,1);assert.equal(mixed.bots,3);
 await sleep(80);assert.equal(c.room.players.filter(p=>p?.bot).length,3);
 // Battle remains queued beyond Classic timeout and accepts only a real peer.
 let battleFound=false;d.once('match:found',()=>{battleFound=true});
 assert((await find(d,'battle',2)).ok);
 assert((await find(e,'battle',4)).ok); // separate size
 await sleep(850);assert.equal(battleFound,false);assert(!d.room);
 assert((await call(e,'match:cancel')).ok);
 const p1=found(d),p2=found(f);
 assert((await find(f,'battle',2)).ok);
 const [x,y]=await Promise.all([p1,p2]);assert.equal(x.code,y.code);
 assert.equal(x.humans,2);assert.equal(x.bots,0);
 await sleep(80);
 assert.equal(d.room.publicMatch,true);assert(d.room.started);
 assert(d.room.players.every(p=>!p.bot));assert.equal(d.room.timer,10);
 assert.deepEqual(d.room.game.inventory[x.color],['spear','shield','horn']);
 // Rejoin via the same authenticated room protocol.
 d.disconnect();const restored=await connect();
 assert((await call(restored,'battle:rejoin',x)).ok);
 // No room or match created for cancelled/disconnected queue seats.
 assert(!e.room);let accidental=false;e.once('match:found',()=>accidental=true);
 assert((await find(e,'classic',4)).ok);assert((await call(e,'match:cancel')).ok);
 const g=await connect();assert((await find(g,'classic',4)).ok);g.disconnect();
 await sleep(800);assert.equal(accidental,false);assert(!e.room);
 // Full four-human Battle (same preferred color must not collide).
 const group=await Promise.all(Array.from({length:4},()=>connect()));
 const results=group.map(found);
 for(const s of group)assert((await find(s,'battle',4)).ok);
 const ready=await Promise.all(results);
 assert.equal(new Set(ready.map(r=>r.code)).size,1);assert.equal(new Set(ready.map(r=>r.color)).size,4);
 assert(ready.every(r=>r.humans===4&&r.bots===0));
 [...list,restored,...group].forEach(s=>s.disconnect());
 console.log('Public matchmaking: separate modes/sizes, real players, Classic bot fallback, Battle no bots, cancel, reconnect and 4-human table');
}
(async()=>{
 const server=net.createServer();server.listen(0,'127.0.0.1');await once(server,'listening');port=server.address().port;server.close();
 child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),LUDO_FAST:'1'},stdio:['ignore','pipe','inherit']});
 await once(child.stdout,'data');
 await play(false);await play(true);await classicCapture();await publicMatchmaking();
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{sockets.forEach(s=>s.disconnect());child?.kill()});
