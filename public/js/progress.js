(function(root){
 'use strict';
 const number=n=>Number.isSafeInteger(n)&&n>0?n:0;
 const step=3;
 function stats(p,mode='all'){
   const games=number(p.games),wins=Math.min(games,number(p.wins)),caps=number(p.caps);
   const battle=p.battleStats||{};
   const bg=Math.min(games,number(battle.games)),bw=Math.min(bg,wins,number(battle.wins)),bc=Math.min(caps,number(battle.caps));
   const [played,won,taken]=mode==='battle'?[bg,bw,bc]:mode==='classic'?[games-bg,wins-bw,caps-bc]:[games,wins,caps];
   return {played,won,taken,rate:played?Math.round(won*100/played)+'%':'—',level:1+Math.floor(games/step),xp:100*(games%step),goal:step*100,total:games*100};
 }
 function finish(p,won,mode){
   p.games=number(p.games)+1;
   p.wins=number(p.wins)+Number(!!won);
   p.recent=[{won:!!won,mode,at:Date.now()},...(Array.isArray(p.recent)?p.recent:[])].slice(0,5);
 }
 function recordBattle(p,state,color){
   const g=state.game;
   if(!g?.winner||!g.matchId||state.local||!g.players.includes(color))return false;
   const b=p.battleStats||(p.battleStats={});
   const seen=Array.isArray(b.seen)?b.seen:[];
   if(seen.includes(g.matchId))return false;
   b.seen=[g.matchId,...seen].slice(0,128);
   const win=g.winner===color,caps=number(g.captures?.[color]);
   finish(p,win,'battle');
   p.caps=number(p.caps)+caps;
   b.games=number(b.games)+1;b.wins=number(b.wins)+Number(win);b.caps=number(b.caps)+caps;
   return true;
 }
 const api={stats,finish,recordBattle};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PartyProgress=api;
})(globalThis);
