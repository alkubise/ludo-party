'use strict';
const cards=require('./player-card');
const missions=require('./missions');
const ledger=require('./royal-ledger');
const economy=require('./royal-economy');
const royalMissions=require('./royal-missions');
const royalCatalog=require('./royal-catalog');
const royalInventory=require('./royal-inventory');
const royalSeason=require('./royal-season');
const royalPayments=require('./royal-payments');
const seasonStart=Date.parse(process.env.CROWNIX_SEASON_START??'2026-12-25T00:00:00+03:00');
const season=Number.isSafeInteger(seasonStart)&&seasonStart>=0?{id:'dragon-kingdom',start:seasonStart}:null;
const royalRewards=(process.env.CROWNIX_ROYAL_REWARDS??'1')==='1';
const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const gear=Object.freeze({standard:0,snow:15,obsidian:30,sun:45});
const prices=Object.freeze({...gear,palace:0,ice:20,cloud:35,babylon:60});
const initial=()=>({gems:25,owned:['palace'],equipped:'palace',day:0,earned:0,revision:0});
const gifts=Object.freeze(royalRewards?Array(7).fill(economy.DAILY.login):[2,3,4,5,6,7,10]);
const matchLimit=30,dayMs=86400000;
function calendar(w,now){
  const day=Math.floor(now/dayMs),claimed=w.chestDay>=day;
  return {claimed,index:claimed?w.chestIndex:((w.chestIndex??-1)+1)%gifts.length,
    rewards:gifts,currency:royalRewards?'gold':'gems',remaining:dayMs-now%dayMs,earned:royalRewards?(w.royalMatchDay===day?w.royalMatchGold||0:0):(w.day===day?w.earned:0),limit:royalRewards?economy.POLICY.matchGoldLimit:matchLimit};
}
const developerDigest='c5ca429a8ce410205a71c20dfd204d6a5f866ef799500963da541bc4b877a493';
const ranks=[[150,100],[100,70],[60,40],[30,20]];
// Both modes use the original lifetime counters and the same claim receipts.
function goalsAt(w,now){
  const legacy=missions.list(w,economy.dayKey(now));
  const royal=royalRewards?royalMissions.list(w,now):[];
  const goals=royalRewards?[...royal,...legacy.filter(g=>g.period==='career')]:legacy;
  const week=w.royalMissions?.weekly;
  return goals.map(g=>{
    if(g.period==='career')return g;
    const weekly=g.period==='weekly';
    const endsAt=(weekly?(economy.weekKey(now)+1)*7-3:economy.dayKey(now)+1)*dayMs;
    if(weekly){
      const prior=legacy.find(x=>x.id===g.id);
      if(prior?.claimed||(week?.key===economy.weekKey(now)&&week.claims.includes(g.id)))g.claimed=true;
    }
    return {...g,endsAt};
  });
}
function change(w,op,id,now){
  if(op==='read')return null;
  const day=Math.floor(now/dayMs);
  if(op==='enroll'||op==='profile'){
    if(op==='enroll'&&w.identity)return null;
    const err=cards.edit(w,op==='enroll'?{name:cards.cleanName(id)||'فارس',previous:''}:id);
    if(err)return err;
  }else if(op==='contact'){
    const list=(w.contacts||[]).filter(c=>c.id!==id.id);
    if(!id.remove)list.unshift({id:id.id,name:id.name});
    w.contacts=list.slice(0,100);
  }else if(op==='developer'){
    if(w.developerGrant)return 'CLAIMED';
    w.developerGrant=true;w.gems+=100000;
  }else if(op==='daily'){
    const gift=calendar(w,now);
    if(gift.claimed)return 'CLAIMED';
    w.chestDay=day;w.chestIndex=gift.index;
    if(royalRewards)w.gold=(w.gold||0)+gifts[gift.index];
    else w.gems+=gifts[gift.index];
  }else if(op==='royal-buy'||op==='royal-equip'||op==='royal-unequip'){
    if(!royalRewards)return 'ACTION';
    if(typeof id!=='string')return 'ITEM';
    const items=royalInventory.catalog(royalCatalog.list());
    if(op==='royal-equip'&&items.get(id)?.category==='board'&&items.get(id).price===0){
      const grant=royalInventory.grant(w,items,id,'store',now);
      if(grant&&grant!=='OWNED')return grant;
    }
    const error=op==='royal-buy'?royalCatalog.buy(w,id,now):op==='royal-equip'?royalInventory.equip(w,items,id):royalInventory.unequip(w,id);
    if(error)return error;
  }else if(op==='royal-season-claim'){
    if(!royalRewards||!season)return 'ACTION';
    const error=royalSeason.claim(w,season,now,id);
    if(error)return error;
  }else if(op==='mission'){
    const goal=goalsAt(w,now).find(g=>g.id===id);
    if(!goal)return 'ITEM';
    if(goal.claimed)return 'CLAIMED';
    const seasonal=royalRewards&&goal.period!=='career';
    const error=seasonal?royalMissions.claim(w,now,id):missions.claim(w,day,id);
    if(error)return error;
    if(seasonal&&season)royalSeason.missionXp(w,season,now,id);
  }else if(op==='prize'){
    missions.record(w,day,id);
    if(royalRewards)royalMissions.record(w,now,{games:id.games,wins:id.wins,memory:id.successfulMoves??0});
    if(royalRewards&&season)royalSeason.recordMatch(w,season,now,{won:!!id.wins});
    w.onlineGames=(w.onlineGames||0)+1;
    w.onlineWins=(w.onlineWins||0)+Number(!!id.wins);
    if(id.memory){
      w.memoryBest=Math.max(w.memoryBest||0,id.memory.rating);
      w.memoryBadges=[...new Set([...(w.memoryBadges||[]),...id.memory.badges])];
    }
    const [legacyGold,xp]=ranks[id.place-1];
    if(royalRewards&&w.royalMatchDay!==day){w.royalMatchDay=day;w.royalMatchGold=0;}
    const gold=royalRewards?economy.matchGold({place:id.place,earned:w.royalMatchGold}):legacyGold;
    if(w.rewardDay!==day){w.rewardDay=day;w.rewardCount=0}
    const eligible=w.rewardCount<12;
    w.lastAward={place:id.place,gold:royalRewards?gold:(eligible?gold:0),xp:eligible?xp:0};
    w.gold=(w.gold||0)+w.lastAward.gold;
    w.xp=(w.xp||0)+w.lastAward.xp;
    w.rewardCount++;
    if(day!==w.day){w.day=day;w.earned=0}
    const reward=Math.min(id.wins?5:2,matchLimit-w.earned);
    if(royalRewards)w.royalMatchGold+=gold;
    else {w.earned+=reward;w.gems+=reward;}
  }else{
    if(typeof id!=='string'||!Object.hasOwn(prices,id))return 'ITEM';
    if(id==='standard'&&op==='buy')return 'OWNED';
    if(op==='buy'){
      if(w.owned.includes(id))return 'OWNED';
      if(w.gems<prices[id])return 'FUNDS';
      w.gems-=prices[id];w.owned.push(id);
    }else if(op==='equip'){
      if(id!=='standard'&&!w.owned.includes(id))return 'LOCKED';
      if(Object.hasOwn(gear,id)){
        w.livery=id;
        if(w.royalInventory?.equipped)delete w.royalInventory.equipped.horse;
      }
      else w.equipped=id;
    }else return 'ACTION';
  }
  w.revision++;return null;
}
// Commit the server-computed changes and receipts together in the wallet's
// existing revision-checked transaction. A rejected draft never reaches storage.
function settle(w,op,id,now){
  if(op==='read')return null;
  const match=op==='prize';
  if(match&&(!id||typeof id.matchId!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(id.matchId)))return 'MATCH';
  const ref=match?'match:'+id.matchId:'revision:'+(w.revision+1);
  if(match&&w.royalSettlements?.includes(ref))return 'CLAIMED';
  const draft=structuredClone(w);
  const error=change(draft,op,id,now);
  if(error)return error;
  if(match)(draft.royalSettlements??=[]).push(ref);
  let history={gold:w.gold,gems:w.gems,royalLedger:w.royalLedger};
  for(const currency of ['gold','gems']){
    const delta=(draft[currency]??0)-(w[currency]??0);
    if(delta===0)continue;
    let reason;
    switch(op){
      case 'daily':reason=royalRewards?'daily-login':'classic-login';break;
      case 'mission':reason=id.startsWith('career-')?'achievement':royalRewards?(id.startsWith('weekly-')?'weekly-mission':'daily-mission'):'classic-mission';break;
      case 'prize':reason=royalRewards?'match':'classic-match-'+currency;break;
      case 'royal-season-claim':reason='season-'+currency;break;
      case 'buy':case 'royal-buy':reason='store-'+currency;break;
      case 'developer':reason='developer';break;
      default:return 'ACTION';
    }
    const result=ledger.prepare(history,{id:ref+':'+currency,reason,amount:Math.abs(delta),now});
    if(!result.ok)return result.error;
    if(result.entry.currency!==currency||result.entry.after!==draft[currency])return 'BALANCE';
    history=result.wallet;
    if(op==='buy'||op==='royal-buy')result.entry.item=id;
    draft.royalLedger=history.royalLedger;
  }
  Object.assign(w,draft);
  return null;
}
function createShop(dir=process.env.LUDO_SHOP_DIR||path.join(process.cwd(),'data','palaces'),clock=Date.now,cloud=null,db=null,digest=developerDigest){
  const queue=new Map();
  function account(token){
    if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return null;
    return crypto.createHash('sha256').update(token).digest('hex');
  }
  function run(key,op,id,internal=false){
    const remote=cloud&&typeof key==='string'&&key.startsWith('user:');
    if(!remote&&(!key||!/^[a-f0-9]{64}$/.test(key)))return Promise.resolve({ok:false,error:'SESSION'});
    const file=path.join(dir,key+'.json');
    const action=(queue.get(key)||Promise.resolve()).then(async()=>{
      if(op==='developer'){
        if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)||crypto.createHash('sha256').update(id).digest('hex')!==digest)
          return {ok:false,error:'CODE'};
        if(db){
          if(!await db.reserveGrant(key))return {ok:false,error:'CLAIMED'};
        }else{
          await fs.mkdir(dir,{recursive:true,mode:0o700});
          const lock=path.join(dir,'developer.owner');
          try{await fs.writeFile(lock,key,{flag:'wx',mode:0o600})}
          catch(e){
            if(e.code!=='EEXIST')throw e;
            if(await fs.readFile(lock,'utf8')!==key)return {ok:false,error:'CLAIMED'};
          }
        }
      }
      function apply(w){
        const now=clock(),error=settle(w,op,id,now);
        const {royalLedger,royalSettlements,...visible}=w;
        return {ok:!error,error,wallet:internal?w:visible,award:op==='prize'?w.lastAward:undefined,prices,daily:calendar(w,now),goals:goalsAt(w,now),cloud:!!remote,...(royalRewards?{royalCatalog:royalCatalog.list(),royalInventory:royalInventory.view(w),royalSeason:season?royalSeason.view(w,season,now):null,royalPaymentProducts:royalPayments.products,royalPaymentsEnabled:false}:{})};
      }
      if(remote)return cloud.transact(key.slice(5),apply);
      async function loadFile(){
        try{return JSON.parse(await fs.readFile(file,'utf8'))}
        catch(e){if(e.code!=='ENOENT')throw e;return initial()}
      }
      if(db)return db.transact(key,loadFile,apply);
      const w=await loadFile();
      const already=!!w.identity,result=apply(w);
      if(result.ok&&op!=='read'&&!(op==='enroll'&&already)){
        await fs.mkdir(dir,{recursive:true,mode:0o700});
        await fs.writeFile(file+'.tmp',JSON.stringify(w),{mode:0o600});
        await fs.rename(file+'.tmp',file);
      }
      return result;
    }).catch(()=>({ok:false,error:'SAVE'}));
    queue.set(key,action);
    return action.finally(()=>{if(queue.get(key)===action)queue.delete(key)});
  }
  const settled=new WeakSet();
  function reward(io,match,players,winner,memory){
    if(!match||settled.has(match))return;
    settled.add(match);
    const matchId=memory?.matchId||match.matchId||crypto.randomUUID();
    const paid=new Set(),participants=new Set(players.filter(p=>p?.connected&&!p.left&&!p.bot&&!p.isBot&&!p.ghost)
      .map(p=>io.sockets.sockets.get(p.sid||p.socketId)?.data.shopKey).filter(Boolean));
    const score=p=>p.color===winner?1e6:(p.tokens||match.pieces?.[p.color]||[]).reduce((s,v)=>s+v+1,0);
    const ordered=players.filter(Boolean).sort((a,b)=>score(b)-score(a));
    for(const [position,p] of ordered.entries()){
      if(p.left||p.bot||p.isBot||p.ghost||!p.connected)continue;
      const socket=io.sockets.sockets.get(p.sid||p.socketId);
      const key=socket?.data.shopKey;
      if(!key||paid.has(key))continue;
      paid.add(key);
      run(key,'prize',{matchId,successfulMoves:memory?.players?.get(p.color)?.stats?.playable??0,memory:memory?.metrics(p.color),place:position+1,games:1,wins:Number(p.color===winner),together:Number(participants.size>1),
        captures:match.captures?.[p.color]??p.stats?.captures??0,powers:match.missionPowers?.[p.color]||0}).then(result=>{
        if(result.ok){publish(socket,key,result);io.to('wallet:'+key).emit('shop:wallet',result)}
      });
    }
  }
  const listeners=new WeakMap();
  function refresh(socket,w){
    if((socket.data.profileRevision??-1)>w.revision)return;
    socket.data.profileRevision=w.revision;
    const card=cards.view(w);
    socket.data.card=card;
    const inv=w.royalInventory;
    const dragon=royalRewards&&inv?.equipped?.horse==='dragon-horse'&&inv.owned.some(x=>x.id==='dragon-horse'&&x.category==='horse');
    for(const [slot,id,flag] of [['weapon','dragon-sword','dragonSword'],['armor','dragon-armor','dragonShield'],['entrance','dragon-entrance','dragonEntrance'],['victory','dragon-victory','dragonVictory']]){
      socket.data[flag]=!!(royalRewards&&inv?.equipped?.[slot]===id&&inv.owned.some(x=>x.id===id&&x.category===slot));
    }
    socket.data.dragonRider=!!(royalRewards&&inv?.equipped?.rider==='dragon-rider'&&inv.owned.some(x=>x.id==='dragon-rider'&&x.category==='rider'));
    socket.data.livery=dragon?'dragon-horse':w.livery||'standard';
    socket.data.photo=w.identity?.photo;
    if(card)listeners.get(socket)?.(socket);
  }
  function publish(socket,key,result){
    const peers=socket.nsp?.adapter.rooms.get('wallet:'+key)||[];
    for(const sid of peers){
      const peer=socket.nsp.sockets.get(sid);
      if(peer)refresh(peer,result.wallet);
    }
  }
  function bind(socket,limited,onCard){
    listeners.set(socket,onCard);
    const auth=socket.handshake.auth||{},guest=account(auth.wallet);
    async function resolveWallet(){
      let key=guest;
      if(auth.accessToken!==undefined){
        if(!cloud||limited(socket,'walletAuth',30))return null;
        const owner=await cloud.identify(auth.accessToken);
        await cloud.open(owner,guest,async()=>{
          if(!guest)return initial();
          const source=await run(guest,'read',undefined,true);
          if(!source.ok)throw Error('SAVE');
          const w=source.wallet;
          // Copied guest wallets and signed-in accounts must never share public IDs.
          if(w.identity)w.identity.id=cards.publicId();
          return w;
        },initial);
        key='user:'+owner;
      }
      if(key&&socket.connected!==false){socket.data.shopKey=key;socket.join('wallet:'+key)}
      return key;
    }
    let ready=resolveWallet().catch(()=>null);
    const entrances=new Set(['room:create','room:join','room:rejoin','battle:create-room','battle:join-room','battle:rejoin','battle:create-bot-match','battle:local']);
    socket.use?.(async([event,d,cb],next)=>{
      if(!entrances.has(event)||(!guest&&auth.accessToken===undefined)||event==='battle:local'||(event==='room:create'&&d?.mode==='local'))return next();
      if(socket.data.card)return next();
      if(limited(socket,'identity',60)){
        if(typeof cb==='function')cb({ok:false,error:'RATE'});
        return;
      }
      if(!ready)ready=resolveWallet().catch(()=>null);
      const key=await ready;
      const rejoin=event.endsWith(':rejoin');
      const r=await run(key,rejoin?'read':'enroll',d?.name);
      if(!r.ok){
        if(!key)ready=null;
        if(typeof cb==='function')cb({ok:false,error:r.error});
        return;
      }
      refresh(socket,r.wallet);
      if(!rejoin)socket.emit('shop:wallet',r);
      next();
    });
    socket.on('shop:action',async(d,cb)=>{
      if(typeof cb!=='function')return;
      if(limited(socket,'shop',60))return cb({ok:false,error:'RATE'});
      if(!['history','read','profile','equip','buy','daily','mission','developer','royal-buy','royal-equip','royal-unequip','royal-season-claim'].includes(d?.op))return cb({ok:false,error:'ACTION'});
      if(d.op==='profile'&&limited(socket,'profileSave',10))return cb({ok:false,error:'RATE'});
      if(d.op==='developer'&&limited(socket,'developerGrant',6))return cb({ok:false,error:'RATE'});
      if(!ready)ready=resolveWallet().catch(()=>null);
      const key=await ready;
      if(!key)ready=null;
      if(d.op==='history'){
        // Cursor is an exclusive index in this authenticated wallet only.
        const r=await run(key,'read',undefined,true);
        if(!r.ok)return cb({ok:false,error:r.error});
        const w=r.wallet,entries=w.royalLedger??[];
        const end=d.before??entries.length;
        if(!Number.isSafeInteger(end)||end<0||end>entries.length)return cb({ok:false,error:'CURSOR'});
        const start=Math.max(0,end-20);
        const rows=entries.slice(start,end).reverse().map(({reason,currency,delta,after,createdAt,item})=>
          ({reason,currency,delta,after,createdAt,item}));
        return cb({ok:true,rows,next:start||null,revision:w.revision,gold:w.gold??0,gems:w.gems});
      }
      const result=await run(key,d.op,d.id);
      if(result.ok&&d.op==='read')refresh(socket,result.wallet);
      if(result.ok&&['profile','royal-equip','royal-unequip'].includes(d.op))publish(socket,key,result);
      if(result.ok&&d.op==='equip'&&Object.hasOwn(gear,d.id))publish(socket,key,result);
      if(result.ok&&d.op!=='read')socket.to('wallet:'+key).emit('shop:wallet',result);
      cb(result);
    });
  }
  return {bind,reward,run,account};
}
module.exports={createShop};
