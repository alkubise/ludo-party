'use strict';
const assert=require('node:assert/strict');
const B=require('../shared/battle');
function setup(kit){
 const g=B.newGame(['red','blue']);g.memory=true;B.equipWar(g,{red:{kit}});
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
 assert.equal(g.pieces.blue[0],19);assert.equal(g.war.hp.blue[0],50);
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
 const g=setup(['dash','shield','bow']);assert(fire(g,'dash',{piece:0}).ok);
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
 const g=setup(['dash','shield','bow']);g.pieces.red[0]=50;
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
const offensive=['sword','spear','horn'];
assert.deepEqual(B.loadout(['bow','bow','wall']),['bow','shield','trap']);
assert.deepEqual(B.loadout(['spear','wall','fake']),['bow','shield','trap']);
{
 const g=setup(offensive);g.war.energy.red=3;
 assert(!fire(g,'shield',{piece:0}).ok);
 assert(!fire(g,'sword',target).ok);
 g.pieces.blue[0]=15;
 assert(fire(g,'sword',target).ok);
 assert.equal(g.pieces.blue[0],-1);
 assert.equal(g.captures.red,1);assert.equal(g.war.energy.red,1);
}
{
 const g=setup(offensive);g.war.energy.red=3;g.pieces.blue[0]=15;g.shields.blue[0]=true;
 assert(fire(g,'sword',target).action.blocked);assert.equal(g.pieces.blue[0],15);
 assert(!g.shields.blue[0]);assert.equal(g.war.energy.red,0);
}
{
 const g=setup(offensive);g.war.energy.red=4;g.shields.blue[0]=true;
 assert(fire(g,'spear',target).ok);
 assert(!g.shields.blue[0]);assert.equal(g.pieces.blue[0],19);
 assert.equal(g.war.energy.red,0);
}
{
 const g=setup(offensive);
 assert(fire(g,'horn',{},'h').ok);assert.equal(B.currentColor(g),'blue');
 assert.equal(g.war.energy.red,4);
 B.advanceTurn(g);assert.equal(g.war.energy.red,5);
 assert(!fire(g,'horn',{}).ok);
}
for(const start of [15,16]){
 const g=setup(['wall','dash','horn']);g.pieces.blue[0]=start;
 assert(fire(g,'wall',{piece:0,node:4}).ok);
 B.advanceTurn(g);B.rollDice(g,'blue',4);
 assert(B.movePiece(g,'blue',0).ok);assert.equal(g.pieces.blue[0],16);
 assert.equal(g.war.traps.length,0);
}
console.log('Loadouts, melee, spear, walls and horn passed');
{
 const g=setup(['spear','sword','dash']);g.war.energy.red=4;
 g.pieces.blue=[15,18,-1,-1];g.shields.blue[0]=true;
 const before=JSON.stringify(g);
 assert.equal(B.botChoosePowerup(g,'red','hard').kind,'spear');
 assert.equal(JSON.stringify(g),before);
 delete g.shields.blue[0];
 assert.equal(B.botChoosePowerup(g,'red','hard').kind,'sword');
}
{
 const g=setup(['wall','shield','bow']);g.pieces.blue[0]=-1;
 assert.equal(B.botChoosePowerup(g,'red','normal'),null);
 g.pieces.blue[0]=16;g.inventory.red=['wall'];
 assert.equal(B.botChoosePowerup(g,'red','normal').node,4);
}
{
 const g=setup();g.pieces.red[1]=30;B.rollDice(g,'red',5);
 const before=JSON.stringify(g);
 assert.equal(B.botChooseMove(g,'red','hard'),0);
 assert.equal(JSON.stringify(g),before);
 g.war.traps.push({node:2,kind:'wall',owner:'blue'});
 assert.equal(B.botChooseMove(g,'red','normal'),1);
}
console.log('Battle tactical targeting and movement passed');
{
 const g=setup(['bow','shield','trap']);
 g.shields.blue[0]=true;
 assert.notEqual(B.botChoosePowerup(g,'red','normal')?.kind,'bow');
 g.inventory.red=['spear','bow','shield'];g.war.energy.red=3;
 assert.notEqual(B.botChoosePowerup(g,'red','hard')?.kind,'spear');
 delete g.shields.blue[0];
 assert.equal(B.botChoosePowerup(g,'red','hard').kind,'bow');
}
{
 const g=setup(['bow','shield','trap']);
 g.pieces.red=[4,7,-1,-1];g.pieces.blue=[16,-1,-1,-1];
 const choice=B.botChoosePowerup(g,'red','normal');
 assert.equal(choice.kind,'shield');
 assert.equal(choice.piece,0);
}
{
 const g=setup(['heal','spear','bow']);
 assert(!fire(g,'heal',{piece:0}).ok);
 assert(!fire(g,'spear',target).ok);
 g.war.energy.red=4;
 assert(fire(g,'spear',target).action.defeated);
 assert.equal(g.pieces.blue[0],-1);assert.equal(g.war.hp.blue[0],100);
 assert.equal(g.war.energy.red,1);
}
{
 const g=setup();assert(fire(g,'bow',target).ok);
 B.advanceTurn(g);B.advanceTurn(g);g.war.energy.red=2;
 assert(fire(g,'bow',target).action.defeated);
 assert.equal(g.pieces.blue[0],-1);assert.equal(g.war.hp.blue[0],100);
}
{
 const g=setup();g.inventory.blue=['heal','bow','trap'];
 assert(fire(g,'bow',target).ok);B.advanceTurn(g);
 assert(B.usePowerup(g,'blue','heal',{piece:0}).ok);
 assert.equal(g.war.hp.blue[0],100);assert.equal(g.war.energy.blue,0);
}
{
 const g=setup();g.pieces.blue[0]=15;g.war.hp.blue[0]=50;
 assert(fire(g,'trap',{node:4,piece:0}).ok);
 B.advanceTurn(g);g.shields.blue[0]=true;B.rollDice(g,'blue',6);
 assert(B.movePiece(g,'blue',0).ok);
 assert.equal(g.event.defeated,true);assert.equal(g.pieces.blue[0],-1);
 assert.equal(g.war.hp.blue[0],100);assert(!g.shields.blue[0]);
 assert.equal(g.captures.red,1);
}
console.log('Health, spear, healing, lethal traps and reset passed');
