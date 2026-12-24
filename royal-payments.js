'use strict';
const {PACKS}=require('./royal-economy');
const products=Object.freeze(PACKS.map(p=>Object.freeze({...p,id:'gems-'+p.gems})));
const ID=/^[a-zA-Z0-9:_-]{1,160}$/;
// Internal only. The adapter must authenticate the provider event, retrieve the
// settled payment, bind it to a server-created order, and normalize its fields.
// Commit the wallet, order state and globally unique provider/payment ID atomically.
function prepare({wallet,order,payment,accountId,now}){
 const fail=error=>({ok:false,error});
 if(!wallet||!order||!payment||!Number.isSafeInteger(now)||now<0)return fail('INPUT');
 if(![accountId,order.id,payment.id,payment.provider].every(x=>typeof x==='string'&&ID.test(x)))return fail('IDENTITY');
 if(order.accountId!==accountId||payment.orderId!==order.id||payment.accountId!==accountId||order.provider!==payment.provider)return fail('BINDING');
 const product=products.find(p=>p.id===order.productId);
 if(!product)return fail('PRODUCT');
 if(order.status!=='pending'||payment.status!=='settled')return fail('STATUS');
 if(order.amountCents!==product.cents||payment.amountCents!==product.cents||order.currency!==product.currency||payment.currency!==product.currency)return fail('AMOUNT');
 if(!Number.isSafeInteger(payment.paidAt)||!Number.isSafeInteger(order.createdAt)||payment.paidAt<order.createdAt||payment.paidAt>now)return fail('TIME');
 const draft=structuredClone(wallet),history=draft.royalPayments??=[];
 if(history.some(p=>p.orderId===order.id||(p.provider===payment.provider&&p.paymentId===payment.id)))return fail('CLAIMED');
 const balance=draft.gems??0;
 if(!Number.isSafeInteger(balance)||balance<0||!Number.isSafeInteger(balance+product.gems))return fail('BALANCE');
 draft.gems=balance+product.gems;
 const receipt={orderId:order.id,provider:payment.provider,paymentId:payment.id,productId:product.id,amountCents:product.cents,currency:product.currency,gems:product.gems,paidAt:payment.paidAt};
 history.push(receipt);
 return {ok:true,wallet:draft,order:{...order,status:'fulfilled',fulfilledAt:now},receipt};
}
module.exports={products,prepare};
