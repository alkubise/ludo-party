'use strict';
const {FREE_ISLANDS_IN_DEV}=require('./royal-economy');
const inventory=require('./royal-inventory');
const entries=[
 ['royal-crimson-card','memory-card','common','gold',750],
 ['royal-gold-frame','frame','common','gold',1200],
 // REMOVED_STORE_FLAG: ['emerald-banner','banner','uncommon','gold',2500],
 ['silver-knight-horse','horse','uncommon','gold',3500],
 ['dragon-horse','horse','rare','gems',100],
 ['dragon-rider','rider','epic','gems',220],
 ['dragon-card','memory-card','rare','gems',90],
 ['dragon-frame','frame','rare','gems',120],
 ['dragon-armor','armor','epic','gems',200],
 ['dragon-sword','weapon','epic','gems',180],
 ['dragon-board','board','legendary','gems',450],
 ['four-kingdoms','board','legendary','gems',450],
 
 ['dragon-victory','victory','legendary','gems',350],
 ['dragon-entrance','entrance','royal','gems',650],
 ['dragon-profile','profile-background','rare','gems',100],
 ['imperial-dragon-horse','horse','imperial','gems',1200]
].map(([id,category,rarity,currency,price])=>Object.freeze({id,category,rarity,currency,price:FREE_ISLANDS_IN_DEV&&category==='board'?0:price,cosmeticOnly:true,assetReady:['four-kingdoms','dragon-card','royal-crimson-card','dragon-frame','royal-gold-frame','dragon-horse','dragon-rider','dragon-sword','dragon-armor','dragon-board','dragon-entrance','dragon-victory'].includes(id)}));
const planned=Object.freeze(entries);
const all=inventory.catalog(planned);
function available(){return inventory.catalog(planned.filter(x=>x.assetReady===true));}
function list(){return [...available().values()];}
function buy(w,id,now){return inventory.buy(w,available(),id,now);}
module.exports={planned,list,buy};
