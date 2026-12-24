'use strict';
const pass=require('./royal-pass');
const goals=[
 ['daily','games',2,30,0,30],['daily','wins',1,40,0,30],
 ['daily','memory',5,25,0,20],['daily','all',3,35,0,20],
 ['weekly','games',10,0,5,150],['weekly','wins',4,0,5,150],
 ['career','streak',10,0,0,200],['career','wins',100,0,0,300],['career','captures',500,0,0,300]
];
function periods(day){return {daily:day,weekly:pass.calendar(day).week,career:0}}
function list(w,day){
 const dates=periods(day);
 return goals.map(([period,metric,target,gold,gems,xp])=>{
  const data=w.royalTasks?.[period],active=data?.date===dates[period];
  return {id:period+'-'+metric,period,metric,target,gold,gems,xp,
   count:active?Math.min(target,data[metric]||0):0,claimed:!!active&&data.claims.includes(metric)};
 });
}
function record(w,day,result){
 const stats=w.royalTasks??={};
 for(const [period,date] of Object.entries(periods(day))){
  if(stats[period]?.date!==date)stats[period]={date,claims:[]};
  const state=stats[period];
  for(const metric of ['games','captures','wins'])state[metric]=(state[metric]||0)+(result[metric]||0);
  state.memory=(state.memory||0)+(result.playable||0);
  state.all=Number(state.games>=2)+Number(state.wins>=1)+Number(state.memory>=5);
  state.current=result.wins?1+(state.current||0):0;
  state.streak=Math.max(state.current,state.streak||0);
 }
}
function claim(w,day,id){
 const goal=list(w,day).find(g=>g.id===id);
 if(!goal)return 'ITEM';
 if(goal.claimed)return 'CLAIMED';
 if(goal.count<goal.target)return 'INCOMPLETE';
 w.royalTasks[goal.period].claims.push(goal.metric);
 w.gems+=goal.gems;w.gold=(w.gold||0)+goal.gold;
 pass.advance(w,day,goal.xp);
 return null;
}
module.exports={list,record,claim};
