'use strict';
const {randomInt,randomUUID}=require('node:crypto');
const L=require('./shared/ludo');
const durations=[1500,2000,3000,4000,5000,8000,12000];
const numbers=[1,2,3,4,5,6];
function shuffle(random=randomInt){
  const deck=numbers.slice();
  for(let i=5;i>0;i--){
    const j=random(i+1);
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  return Object.freeze(deck);
}
function recall(deck,difficulty,random){
  const copy=deck.slice();
  const laps={easy:3,normal:2,hard:1}[difficulty]||2;
  for(let i=0;i<laps;i++){
    if(random(100)<({easy:80,normal:50,hard:20}[difficulty]||50)){
      const a=random(6),b=random(6);
      [copy[a],copy[b]]=[copy[b],copy[a]];
    }
  }
  return copy;
}
const reject=error=>({ok:false,error});
class RoyalMemory {
  constructor(colors,{duration=5000,now=Date.now,random=randomInt,levels={}}={}){
    this.matchId=randomUUID();this.now=now;this.random=random;this.levels=levels;
    this.duration=durations.includes(duration)?duration:5000;
    this.players=new Map();this.turnId=0;
    for(const c of colors)this.deal(c);
  }
  deal(c){
    const old=this.players.get(c);
    const deck=shuffle(this.random);
    this.players.set(c,{playerId:c,cycleId:(old?.cycleId||0)+1,deck,
      consumedCards:[],revealEndsAt:null,stateVersion:(old?.stateVersion||0)+1,
      lastProcessedRequestId:null,recall:recall(deck,this.levels[c],this.random),
      stats:old?.stats||{playable:0,blocked:0,total:0,streak:0,best:0,cycles:0,ms:0,fast:0,captures:0,escapes:0,full:0},
      clean:true,seen:new Set()});
  }
  begin(c){
    if(this.active===c)return;
    const p=this.players.get(c);
    if(p.consumedCards.length===6)this.deal(c);
    this.active=c;this.turnId++;
    const current=this.players.get(c);
    current.stateVersion++;current.started=this.now();
    current.seen.clear();
  }
  complete(){
    const p=this.players.get(this.active);
    if(p){p.stateVersion++}
    this.active=null;
  }
  recordMove(c,from,to,captures){
    const p=this.players.get(c);
    if(!p)return;
    p.stats.captures+=captures;
    if(from>=0&&from<=L.LAST_TRACK&&!L.SAFE.has(L.trackIndex(c,from))&&
       (to>L.LAST_TRACK||to>=0&&L.SAFE.has(L.trackIndex(c,to))))p.stats.escapes++;
  }
  metrics(c){
    const s=this.players.get(c)?.stats;
    if(!s?.total)return {rating:0,badges:[]};
    const moveRate=s.playable/s.total;
    const speed=Math.max(0,1-s.ms/s.total/15000);
    const rating=Math.round(moveRate*(550+100*speed+100*Math.min(1,1500/this.duration)
      +100*Math.min(1,s.best/6)+100*Math.min(1,s.full/2)+50*Math.min(1,(s.captures+s.escapes)/3)));
    const flags={master:s.full,cycle:s.cycles,genius:s.total>=12&&rating>=850,
      capture:s.captures,escape:s.escapes,streak:s.best>=5};
    return {rating,badges:Object.keys(flags).filter(k=>flags[k])};
  }
  view(c){
    const p=this.players.get(c),turn=this.active===c,now=this.now();
    const remaining=Math.max(0,p.revealEndsAt-now);
    const phase=p.revealEndsAt===null?'INITIALIZE':remaining?'MEMORIZING':!turn?'WAITING_FOR_TURN':
      'HIDDEN';

    return {matchId:this.matchId,playerId:c,turnId:this.turnId,cycleId:p.cycleId,stateVersion:p.stateVersion,
      phase,remaining,duration:this.duration,turn,used:p.consumedCards.slice(),
      spent:Object.fromEntries(p.consumedCards.map(slot=>[slot,p.deck[slot]])),
      skill:this.metrics(c),stats:{...p.stats}};
  }
  request(c,op,d,legal){
    const p=this.players.get(c);
    if(!p||!d||d.matchId!==this.matchId||d.playerId!==c||d.turnId!==this.turnId||
       d.cycleId!==p.cycleId||d.stateVersion!==p.stateVersion)return reject('STALE');
    if(typeof d.requestId!=='string'||!d.requestId.length||d.requestId.length>80||p.seen.has(d.requestId))return reject('REQUEST');
    const now=this.now();
    const accept=result=>{
      p.lastProcessedRequestId=d.requestId;p.seen.add(d.requestId);p.stateVersion++;
      return {ok:true,...result};
    };
    if(op==='reveal'){
      if(p.revealEndsAt!==null)return reject('ALREADY_SHOWN');
      p.revealEndsAt=now+this.duration;
      return accept({deck:p.deck.slice(),duration:this.duration});
    }
    if(this.active!==c)return reject('NOT_YOUR_TURN');
    if(p.revealEndsAt===null||now<p.revealEndsAt)return reject('MEMORIZING');
    if(op!=='card')return reject('BAD_ACTION');
    const slot=d.slot;
    if(!Number.isInteger(slot)||slot<0||slot>5||p.consumedCards.includes(slot))return reject('SLOT');
    return accept(this.resolve(p,slot,legal));
  }
  resolve(p,slot,legal){
    const value=p.deck[slot],canMove=!!legal(value),s=p.stats;
    const elapsed=Math.max(0,this.now()-Math.max(p.started,p.revealEndsAt));
    s.total++;s.ms+=elapsed;if(elapsed<120)s.fast++;
    p.consumedCards.push(slot);
    if(canMove){
      s.playable++;s.streak++;s.best=Math.max(s.best,s.streak);
    }else{
      s.blocked++;s.streak=0;p.clean=false;
    }
    if(p.consumedCards.length===6){
      s.cycles++;if(p.clean)s.full++;
    }
    this.complete();
    return {outcome:canMove?'success':'pass',value};
  }
  auto(c,legal,score){
    const p=this.players.get(c);
    if(this.active!==c)throw Error('inactive seat');
    if(p.revealEndsAt===null)p.revealEndsAt=this.now();
    // Only the remembered value is used for planning. Resolve the actual slot once.
    let slot=-1,best=-Infinity;
    p.recall.forEach((guess,i)=>{
      if(p.consumedCards.includes(i))return;
      const rank=legal(guess)?score(guess):-Infinity;
      if(slot===-1||rank>best){slot=i;best=rank}
    });
    return this.resolve(p,slot,legal);
  }
}
module.exports={RoyalMemory,shuffle,durations};
