'use strict';
// CROWNIX economic policy v1. Pure server-side policy; not yet wired to wallets.
const FREE_ISLANDS_IN_DEV=process.env.NODE_ENV!=='production' && process.env.CROWNIX_FREE_ISLANDS!=='0';
const DAY=86400000, WEEK=7*DAY;
const POLICY=Object.freeze({version:1,seasonDays:56,seasonLevels:50,xpPerLevel:1000,matchGoldLimit:150,dailyGoldLimit:150,weeklyGemsLimit:10,seasonFreeGems:40,seasonFreeGold:3000,passPriceCents:499});
const MATCH_GOLD=Object.freeze([30,20,10,5]);
const DAILY=Object.freeze({login:20,games:30,win:40,memory:25,complete:35});
const PACKS=Object.freeze([[100,99],[300,299],[550,499],[1150,999],[2400,1999],[6500,4999]].map(([gems,cents])=>Object.freeze({gems,cents,currency:'USD'})));
const RARITY=Object.freeze({common:Object.freeze(['gold',500,1500]),uncommon:Object.freeze(['gold',2000,4000]),rare:Object.freeze(['gems',80,120]),epic:Object.freeze(['gems',180,250]),legendary:Object.freeze(['gems',350,500]),royal:Object.freeze(['gems',600,900]),imperial:Object.freeze(['gems',1000,1500])});
const COSMETICS=Object.freeze(['horse','rider','armor','weapon','board','frame','memory-card','entrance','victory','hoof-trail','battle-effect','profile-background','banner','emote']);
function amount(n){if(!Number.isSafeInteger(n)||n<0)throw new Error('INVALID_AMOUNT');return n;}
function dayKey(now){return Math.floor(amount(now)/DAY);}
function weekKey(now){return Math.floor((dayKey(now)+3)/7);}
function migrateWallet(wallet){
 if(!wallet||typeof wallet!=='object'||Array.isArray(wallet))throw new Error('INVALID_WALLET');
 const gold=amount(wallet.gold??0),gems=amount(wallet.gems??0);
 if(wallet.economy&&wallet.economy.version!==1)throw new Error('UNSUPPORTED_ECONOMY_VERSION');
 return {...wallet,gold,gems,economy:wallet.economy??{version:1}};
}
function matchGold({place,withdrawn=false,earned=0}){
 amount(earned);
 if(withdrawn)return 0;
 if(!Number.isInteger(place)||place<1||place>4)throw new Error('INVALID_PLACE');
 return Math.min(MATCH_GOLD[place-1],Math.max(0,POLICY.matchGoldLimit-earned));
}
function validateCosmetic(item){
 if(!item||typeof item.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(item.id)||!COSMETICS.includes(item.category)||item.cosmeticOnly!==true||item.gameplayModifiers!==undefined||!Object.hasOwn(RARITY,item.rarity))throw new Error('INVALID_COSMETIC');
 const [currency,min,max]=RARITY[item.rarity];
 if(item.currency!==currency||(!(FREE_ISLANDS_IN_DEV&&item.category==='board'&&item.price===0)&&(amount(item.price)<min||item.price>max)))throw new Error('INVALID_PRICE');
 return true;
}
function seasonWindow(start,now){
 amount(start);amount(now);
 const end=start+POLICY.seasonDays*DAY;
 amount(end);
 return {start,end,active:now>=start&&now<end,remainingMs:Math.max(0,end-now)};
}
function seasonLevel(xp){return Math.min(POLICY.seasonLevels,Math.floor(amount(xp)/POLICY.xpPerLevel));}
module.exports={FREE_ISLANDS_IN_DEV,POLICY,MATCH_GOLD,DAILY,PACKS,RARITY,COSMETICS,dayKey,weekKey,migrateWallet,matchGold,validateCosmetic,seasonWindow,seasonLevel};
