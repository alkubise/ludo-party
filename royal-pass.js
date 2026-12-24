'use strict';
const inventory=require('./royal-inventory');
const {POLICY,seasonWindow}=require('./royal-economy');
const bundle=Object.freeze(['dragon-pass-frame-1','dragon-pass-frame-2','dragon-pass-frame-3','dragon-pass-horse-1','dragon-pass-horse-2','dragon-pass-rider-1','dragon-pass-rider-2','dragon-pass-board','dragon-pass-card-1','dragon-pass-card-2','dragon-pass-victory-1','dragon-pass-victory-2','dragon-pass-background-1','dragon-pass-background-2']);
function offer(season,items,now){
 const active=seasonWindow(season.start,now).active;
 return {id:season.id,priceCents:POLICY.passPriceCents,currency:'USD',items:[...bundle],available:active&&bundle.every(id=>items.get(id)?.assetReady===true),autoRenew:false};
}
// Internal fulfillment only. Caller MUST verify payment, account binding and provider receipt before calling.
// Never expose this function directly through a client socket or HTTP endpoint.
function fulfillVerified(w,season,items,receipt,now){
 if(!receipt||receipt.seasonId!==season.id||receipt.amountCents!==POLICY.passPriceCents||receipt.currency!=='USD'||typeof receipt.id!=='string'||!/^[a-zA-Z0-9_-]{1,160}$/.test(receipt.id))return 'RECEIPT';
 if(!Number.isSafeInteger(receipt.paidAt)||receipt.paidAt>now||!offer(season,items,receipt.paidAt).available)return 'UNAVAILABLE';
 const passes=w.royalPasses||[];
 if(passes.some(p=>p.receiptId===receipt.id||p.seasonId===season.id))return 'CLAIMED';
 const draft=structuredClone(w);
 for(const id of bundle){
  const err=inventory.grant(draft,items,id,'season',now);
  if(err&&err!=='OWNED')return err;
 }
 draft.royalPasses=[...passes,{seasonId:season.id,receiptId:receipt.id,paidAt:receipt.paidAt}];
 w.royalInventory=draft.royalInventory;
 w.royalPasses=draft.royalPasses;
 return null;
}
module.exports={bundle,offer,fulfillVerified};
