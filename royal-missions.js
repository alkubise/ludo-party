'use strict';
const e=require('./royal-economy');
const goals=Object.freeze([
 ['daily','games',2,'gold',30],['daily','wins',1,'gold',40],['daily','memory',5,'gold',25],
 ['daily','complete',3,'gold',35],['weekly','games',10,'gems',5],['weekly','wins',4,'gems',5]
].map(([period,metric,target,currency,reward])=>Object.freeze({id:period+'-'+metric,period,metric,target,currency,reward})));
function state(w,now){
 const root=w.royalMissions??={};
 for(const [period,key] of [['daily',e.dayKey(now)],['weekly',e.weekKey(now)]])
  if(root[period]?.key!==key)root[period]={key,counts:{},claims:[]};
 return root;
}
function list(w,now){
 const root=state(w,now);
 return goals.map(g=>{
  const s=root[g.period];
  const count=g.metric==='complete'?goals.filter(x=>x.period==='daily'&&x.metric!=='complete'&&(s.counts[x.metric]||0)>=x.target).length:s.counts[g.metric]||0;
  return {...g,count:Math.min(count,g.target),claimed:s.claims.includes(g.id)};
 });
}
function record(w,now,result){
 const root=state(w,now);
 for(const metric of ['games','wins','memory']){
  const n=result[metric]??0;
  if(!Number.isSafeInteger(n)||n<0)throw Error('INVALID_METRIC');
 }
 for(const s of Object.values(root))for(const metric of ['games','wins','memory']){
  const n=result[metric]??0;
  s.counts[metric]=Math.min(1000000,(s.counts[metric]||0)+n);
 }
}
function claim(w,now,id){
 const g=list(w,now).find(x=>x.id===id);
 if(!g)return 'ITEM';
 if(g.claimed)return 'CLAIMED';
 if(g.count<g.target)return 'INCOMPLETE';
 const next=(w[g.currency]??0)+g.reward;
 if(!Number.isSafeInteger(next)||next<0)return 'BALANCE';
 w[g.currency]=next;
 state(w,now)[g.period].claims.push(id);
 return null;
}
module.exports={goals,list,record,claim};
