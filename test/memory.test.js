'use strict';
const assert=require('node:assert/strict');
const {RoyalMemory,shuffle,durations}=require('../royal-memory');
const M=require('../memory-rooms');
const B=require('../shared/battle');
for(let i=0;i<1000;i++)assert.deepEqual([...shuffle()].sort(),[1,2,3,4,5,6]);
let time=0,id=0;
const all=()=>true,none=()=>false;
for(const duration of durations){
 const m=new RoyalMemory(['red','blue'],{now:()=>time,duration});
 m.begin('red');
 const send=(op,extra={},legal=all)=>m.request('red',op,{...m.view('red',legal),requestId:String(++id),...extra},legal);
 const {deck}=send('reveal');
 assert.equal(send('reveal').ok,false);
 assert(!('deck' in m.view('red',all)));
 time+=duration-1;
 assert.equal(send('target',{target:6}).error,'MEMORIZING');time++;
 assert.equal(send('discard',{target:1}).ok,false);
 assert.equal(send('card',{target:6,slot:deck.indexOf(6)}).ok,false);
 const request={...m.view('red',all),requestId:'a',target:6};
 assert.equal(m.request('blue','target',request,all).ok,false);
 assert(send('target',{target:6}).ok);
 assert.equal(m.request('red','target',request,all).ok,false);
 const miss=send('card',{target:6,slot:deck.indexOf(4)});
 assert.deepEqual(miss,{ok:true,outcome:'failure'});
 assert.equal(m.view('red',all).used.length,0);
 m.begin('red');
 for(const n of deck){
   if(n===deck[5])assert(send('discard',{target:n},none).ok);
   else{
     assert(send('target',{target:n}).ok);
     const choice={...m.view('red',all),target:n,slot:deck.indexOf(n),requestId:'move'+n};
     assert.equal(m.request('red','card',choice,all).value,n);
     assert(!m.request('red','card',choice,all).ok);
   }
   assert.deepEqual(m.view('red',all).spent,Object.fromEntries(deck.slice(0,deck.indexOf(n)+1).entries()));
   assert.deepEqual(m.view('blue',all).spent,{});
   if(n!==deck[5]){m.begin('red');assert(!send('target',{target:n}).ok)}
 }
 assert.equal(m.view('red',all).cycleId,1);m.begin('red');
 assert.deepEqual(m.view('red',all).spent,{});
 assert.equal(m.view('red',all).cycleId,2);
 assert.equal(m.view('red',all).stats.incorrect,1);
}
for(const battle of [false,true]){
 const colors=['red','green','yellow','blue'],r={memoryMs:1500,colors,players:{},settings:{},phase:'playing',turn:'red',dice:null};
 for(const c of colors)r.players[c]={tokens:[-1,-1,-1,-1]};
 if(battle)r.game=B.newGame(colors);
 M.begin(r,battle);
 for(let i=0;i<500;i++){
   M.prepare(r);
   const result=M.auto(r,'red');
   if(result.outcome==='success')assert.equal(result.value,6);
 }
 assert(r.memory.players.get('red').stats.cycles>20);
}
const g=B.newGame(['red','green']);g.memory=true;
assert(B.rollDice(g,'red',6).ok);assert(B.movePiece(g,'red',0).ok);assert.equal(B.currentColor(g),'green');
console.log('Royal Memory engine, privacy, clock boundaries, failed picks, replay, discard, renewal and bots passed');
{
 const m=new RoyalMemory(['red'],{now:()=>time,duration:1500});
 for(let turn=0;turn<12;turn++){
   m.begin('red');
   const send=(op,extra={})=>m.request('red',op,{...m.view('red',all),requestId:String(++id),...extra},all);
   if(turn%6===0){send('reveal');time+=1500}
   const target=turn%6+1;
   send('target',{target});
   assert.equal(send('card',{target,slot:m.players.get('red').deck.indexOf(target)}).outcome,'success');
   m.recordMove('red',LudoLast(),LudoLast()+1,0);
   m.recordMove('red',1,2,1);
 }
 function LudoLast(){return require('../shared/ludo').LAST_TRACK}
 assert.equal(m.metrics('red').badges.length,6);
 assert.equal(m.metrics('red').rating,1000);
}
