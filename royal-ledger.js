'use strict';
const ID=/^[a-zA-Z0-9:_-]{1,160}$/;
const rules=Object.freeze({
 'classic-login':['gems',1,10],'classic-mission':['gems',1,25],
 'classic-match-gold':['gold',1,150],'classic-match-gems':['gems',1,5],
 'achievement':['gems',1,25],
 'developer':['gems',1,100000],
 'daily-login':['gold',1,20],'daily-mission':['gold',1,130],
 'weekly-mission':['gems',1,5],'match':['gold',1,30],
 'season-gold':['gold',1,300],'season-gems':['gems',1,10],
 'payment':['gems',1,6500],'store-gold':['gold',-1,4000],
 'store-gems':['gems',-1,1500],'gift-gold':['gold',-1,4000],
 'gift-gems':['gems',-1,1500]
});
// Internal planner only: source eligibility, exact amount and account identity
// must be established by trusted server logic. Persist wallet and ledger entry
// atomically with a database unique constraint on account + operation ID.
function prepare(wallet,{id,reason,amount,now}={}){
 const fail=error=>({ok:false,error});
 if(!wallet||typeof id!=='string'||!ID.test(id)||!Object.hasOwn(rules,reason))return fail('INPUT');
 if(!Number.isSafeInteger(now)||now<0)return fail('TIME');
 const [currency,direction,max]=rules[reason];
 if(!Number.isSafeInteger(amount)||amount<=0||amount>max)return fail('AMOUNT');
 const draft=structuredClone(wallet),ledger=draft.royalLedger??=[];
 if(!Array.isArray(ledger))return fail('LEDGER');
 if(ledger.some(x=>x.id===id))return fail('CLAIMED');
 const before=draft[currency]??0,delta=direction*amount,after=before+delta;
 if(!Number.isSafeInteger(before)||before<0||!Number.isSafeInteger(after))return fail('BALANCE');
 if(after<0)return fail('FUNDS');
 const entry={id,reason,currency,delta,before,after,createdAt:now};
 draft[currency]=after;ledger.push(entry);
 return {ok:true,wallet:draft,entry};
}
module.exports={prepare};
