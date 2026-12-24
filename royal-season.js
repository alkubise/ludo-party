'use strict';
const e=require('./royal-economy');
const DAY=86400000;
const rewards=Object.freeze([
 ...Array.from({length:10},(_,i)=>Object.freeze({level:(i+1)*5,currency:'gold',amount:300})),
 ...[10,20,30,40].map(level=>Object.freeze({level,currency:'gems',amount:10}))
].map(r=>Object.freeze({...r,id:r.level+'-'+r.currency})));
function config(c){
 if(!c||typeof c.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(c.id)||!Number.isSafeInteger(c.start)||c.start<0)throw Error('INVALID_SEASON');
 return c;
}
function active(c,now){return e.seasonWindow(config(c).start,now).active;}
function state(w,c){
 config(c);
 const seasons=w.royalSeasons??={};
 return seasons[c.id]??={xp:0,claims:[],day:-1,matchXp:0};
}
function view(w,c,now){
 const s=state(w,c),level=e.seasonLevel(s.xp);
 return {id:c.id,...e.seasonWindow(c.start,now),xp:s.xp,level,maxLevel:e.POLICY.seasonLevels,xpPerLevel:e.POLICY.xpPerLevel,rewards:rewards.map(r=>({...r,claimed:s.claims.includes(r.id),unlocked:level>=r.level}))};
}
function recordMatch(w,c,now,{won=false}={}){
 if(!active(c,now))return 0;
 const s=state(w,c),day=Math.floor(now/DAY);
 if(s.day!==day){s.day=day;s.matchXp=0;}
 const gain=Math.max(0,Math.min(won===true?150:100,600-s.matchXp,50000-s.xp));
 s.xp+=gain;s.matchXp+=gain;return gain;
}
// Called only after the mission claim succeeds in the same wallet transaction.
function missionXp(w,c,now,id){
 if(!active(c,now))return;
 const s=state(w,c);
 s.xp=Math.min(e.POLICY.seasonLevels*e.POLICY.xpPerLevel,s.xp+(id.startsWith('weekly-')?250:100));
}
function claim(w,c,now,id){
 if(!active(c,now))return 'SEASON_CLOSED';
 const r=rewards.find(x=>x.id===id);
 if(!r)return 'ITEM';
 const s=state(w,c);
 if(s.claims.includes(id))return 'CLAIMED';
 if(e.seasonLevel(s.xp)<r.level)return 'INCOMPLETE';
 const next=(w[r.currency]??0)+r.amount;
 if(!Number.isSafeInteger(next)||next<0)return 'BALANCE';
 w[r.currency]=next;s.claims.push(id);return null;
}
module.exports={rewards,active,view,recordMatch,missionXp,claim};
