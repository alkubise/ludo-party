'use strict';
const {RoyalMemory}=require('./royal-memory');
const L=require('./shared/ludo');
const B=require('./shared/battle');

function configure(r,d){
  if(!r.colors&&d?.mode==='echo'&&process.env.ROYAL_MEMORY!=='1')return;
  if(process.env.ROYAL_MEMORY==='1'||d?.memoryMs){
    r.memoryMs=2000;
    if(r.settings)r.settings.timer=10;
    else r.timer=10;
  }
}
function begin(r,battle=false){
  if(!r.memoryMs)return;
  const colors=battle?r.colors:Object.keys(r.players).filter(c=>r.players[c]&&!r.players[c].left);
  r.memory=new RoyalMemory(colors,{duration:r.memoryMs,levels:Object.fromEntries(colors.map(c=>[c,r.players[c].difficulty||r.settings?.botLevel]))});
  if(battle){r.game.memory=true;B.equipWar(r.game,r.players)}
}
function prepare(r){
  if(!r.memory)return;
  if(r.game){
    if(!r.game.winner&&r.game.turnPhase==='roll')r.memory.begin(B.currentColor(r.game));
  }else if(r.phase==='playing'&&r.dice===null)r.memory.begin(r.turn);
}
function legal(r,c,n){
  return r.game?B.legalPieces({...r.game,dice:n},c):L.legalMoves(r.players[c].tokens,n);
}
function view(r,c){
  return {...r.memory.view(c),code:r.code,battle:!!r.game,local:!!r.local,
    scene:!!r.scene,clockCap:r.game?r.timer:r.settings.timer,seconds:r.deadline?Math.max(0,(r.deadline-Date.now())/1000):null};
}
function notify(io,r){
  if(!r.memory||r.game?.winner||!r.game&&r.phase!=='playing')return;
  const active=r.game?B.currentColor(r.game):r.turn;
  for(const c of r.memory.players.keys()){
    const p=r.players[c];
    if(!p||p.left||p.isBot||p.bot||p.ghost||r.local&&c!==active)continue;
    const owner=r.local?r.players[r.host]:p;
    const sid=owner.sid||owner.socketId;
    if(sid)io.to(sid).emit('memory:sync',view(r,c));
  }
}
function auto(r,c){
  const tokens=r.game?r.game.pieces[c]:r.players[c].tokens;
  const players=r.game?Object.fromEntries(r.colors.map(k=>[k,{tokens:r.game.pieces[k]}])):r.players;
  return r.memory.auto(c,n=>legal(r,c,n).length,n=>Math.max(...legal(r,c,n).map(i=>{
    const to=tokens[i]<0?0:tokens[i]+n;
    return (to===L.FINISH?100:L.captureTargets(players,c,to).length?70:tokens[i]<0?30:0)+n;
  })));
}
function stamp(r,d){
  return !r.memory||!!d&&d.matchId===r.memory.matchId&&d.turnId===r.memory.turnId;
}
module.exports={configure,begin,prepare,view,notify,auto,stamp,legal};
