'use strict';
const goals=[
 ['daily','powers',3,2],['daily','together',1,1],
 ['weekly','games',10,5],['weekly','captures',15,4],['weekly','wins',4,5],
 ['career','streak',10,15],['career','wins',100,25],['career','captures',500,25]
];
function periods(day){return {daily:day,weekly:Math.floor((day+3)/7),career:0}}
function list(w,day){
  const dates=periods(day);
  return goals.map(([period,metric,target,gems])=>{
    const data=w.missions?.[period],active=data?.date===dates[period];
    return {id:period+'-'+metric,period,metric,target,gems,
      count:active?Math.min(target,data[metric]||0):0,claimed:active&&data.claims.includes(metric)};
  });
}
function record(w,day,result){
  const stats=w.missions??={};
  for(const [period,date] of Object.entries(periods(day))){
    if(stats[period]?.date!==date)stats[period]={date,claims:[]};
    const state=stats[period];
    for(const metric of ['games','captures','wins','powers','together'])
      state[metric]=(state[metric]||0)+result[metric];
    state.current=result.wins?1+(state.current||0):0;
    state.streak=Math.max(state.current,state.streak||0);
  }
}
function claim(w,day,id){
  const goal=list(w,day).find(g=>g.id===id);
  if(!goal)return 'ITEM';
  if(goal.claimed)return 'CLAIMED';
  if(goal.count<goal.target)return 'INCOMPLETE';
  w.missions[goal.period].claims.push(goal.metric);
  w.gems+=goal.gems;
  return null;
}
module.exports={list,record,claim};
