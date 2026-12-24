'use strict';
const inventory=require('./royal-inventory');
const {validateCosmetic}=require('./royal-economy');
const ID=/^[a-zA-Z0-9:_-]{1,160}$/;
// Pure transaction planner. Caller must authenticate sender, resolve recipient,
// enforce friendship/block policy, and commit BOTH wallets plus unique gift ID
// in one durable database transaction. Never persist the drafts separately.
function prepare({sender,recipient,senderId,recipientId,items,itemId,giftId,message='',now}){
 if(![senderId,recipientId,giftId].every(x=>typeof x==='string'&&ID.test(x))||senderId===recipientId||sender===recipient)return {ok:false,error:'IDENTITY'};
 if(!Number.isSafeInteger(now)||now<0)return {ok:false,error:'TIME'};
 if(typeof message!=='string'||Array.from(message).length>120||/[\u0000-\u001f\u007f]/.test(message))return {ok:false,error:'MESSAGE'};
 const item=items.get(itemId);
 if(!item||item.assetReady!==true)return {ok:false,error:'ITEM'};
 try{validateCosmetic(item);}catch{return {ok:false,error:'ITEM'};}
 const a=structuredClone(sender),b=structuredClone(recipient);
 const sent=a.royalGiftsSent??=[],received=b.royalGiftsReceived??=[];
 if(sent.some(g=>g.id===giftId)||received.some(g=>g.id===giftId))return {ok:false,error:'CLAIMED'};
 if(inventory.view(b).owned.some(x=>x.id===itemId))return {ok:false,error:'OWNED'};
 const balance=a[item.currency]??0;
 if(!Number.isSafeInteger(balance)||balance<0)return {ok:false,error:'BALANCE'};
 if(balance<item.price)return {ok:false,error:'FUNDS'};
 const error=inventory.grant(b,items,itemId,'gift',now);
 if(error)return {ok:false,error};
 a[item.currency]=balance-item.price;
 const gift={id:giftId,senderId,recipientId,itemId,currency:item.currency,price:item.price,message,createdAt:now,status:'delivered'};
 sent.push({...gift});received.push({...gift});
 return {ok:true,sender:a,recipient:b,gift};
}
module.exports={prepare};
