'use strict';
const assert=require('node:assert/strict');
const B=require('../shared/battle');
function setup(){
 const g=B.newGame(['red','blue']);g.memory=true;B.equipWar(g);
 g.pieces.red[0]=1;g.pieces.blue[0]=19;
 return g;
}
const fire=(g,kind,params,id)=>B.usePowerup(g,'red',kind,params,id);
const target={piece:0,targetColor:'blue',targetPiece:0};
{
 const g=setup();
 assert(!fire(g,'freeze',target).ok);
 assert(!fire(g,'bow',{...target,targetPiece:2}).ok);
 assert(!B.usePowerup(g,'blue','shield',{piece:0}).ok);
 assert.equal(g.war.energy.red,2);
 assert(fire(g,'bow',target,'arrow').ok);
 assert.equal(g.pieces.blue[0],16);
 assert(fire(g,'bow',target,'arrow').duplicate);
 assert.equal(g.war.energy.red,0);
 assert(!fire(g,'shield',{piece:0}).ok);
 B.advanceTurn(g);B.advanceTurn(g);assert.equal(g.war.energy.red,1);
 assert(!fire(g,'bow',target).ok);
}
{
 const g=setup();g.shields.blue[0]=true;
 assert(fire(g,'bow',target).action.blocked);assert.equal(g.pieces.blue[0],19);
 assert(!g.shields.blue[0]);
 for(const p of [21,25,51,-1]){const s=setup();s.pieces.blue[0]=p;assert(!fire(s,'bow',target).ok)}
}
{
 const g=setup();g.pieces.blue[0]=15;
 assert(fire(g,'trap',{node:4,piece:0}).ok);
 B.advanceTurn(g);B.rollDice(g,'blue',6);B.movePiece(g,'blue',0);
 assert.equal(g.pieces.blue[0],17);assert.equal(g.war.traps.length,0);
 assert.equal(g.event.trapped,true);
}
{
 const g=setup();assert(fire(g,'dash',{piece:0}).ok);
 B.rollDice(g,'red',3);assert(B.movePiece(g,'red',0).ok);
 assert.equal(g.pieces.red[0],6);assert.equal(g.pieces.blue[0],-1);
 assert.equal(g.war.energy.red,1);assert.equal(g.war.dash,null);
}
{
 const g=setup();assert(fire(g,'shield',{piece:0}).ok);
 B.advanceTurn(g);B.advanceTurn(g);assert(!g.shields.red[0]);
 for(let i=0;i<14;i++)B.advanceTurn(g);
 assert.equal(g.war.energy.red,5);
 for(const d of ['easy','normal','hard']){
   const s=setup(),pw=B.botChoosePowerup(s,'red',d);
   assert(fire(s,pw.kind,pw).ok);
 }
}
{
 const g=setup();g.pieces.red[0]=50;
 assert(fire(g,'dash',{piece:0}).ok);
 B.rollDice(g,'red',6);assert(B.movePiece(g,'red',0).ok);
 assert.equal(g.pieces.red[0],56);
}
{
 const g=setup();
 assert(!fire(g,'trap',{node:8,piece:0}).ok);
 assert(fire(g,'trap',{node:4,piece:0}).ok);
 B.advanceTurn(g);B.advanceTurn(g);
 assert.equal(g.war.traps.length,0);
}
console.log('War skills, energy, target validation, expiry and bot choices passed');
