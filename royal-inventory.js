'use strict';
const {validateCosmetic}=require('./royal-economy');
const ID=/^[a-z0-9-]{1,80}$/;
function catalog(items){
 const map=new Map();
 for(const item of items){
  validateCosmetic(item);
  if(map.has(item.id))throw Error('DUPLICATE_ITEM');
  map.set(item.id,Object.freeze({...item}));
 }
 return map;
}
function state(w){return w.royalInventory??={version:1,owned:[],equipped:{}};}
function view(w){const s=state(w);return {version:s.version,owned:s.owned.map(x=>({...x})),equipped:{...s.equipped}};}
function grant(w,items,id,source,now){
 const item=items.get(id);
 if(!item)return 'ITEM';
 if(!['store','season','gift','achievement','migration'].includes(source))return 'SOURCE';
 if(!Number.isSafeInteger(now)||now<0)return 'TIME';
 const s=state(w);
 if(s.owned.some(x=>x.id===id))return 'OWNED';
 s.owned.push({id,category:item.category,source,acquiredAt:now});
 return null;
}
function buy(w,items,id,now){
 const item=items.get(id);
 if(!item)return 'ITEM';
 const balance=w[item.currency]??0;
 if(!Number.isSafeInteger(balance)||balance<0)return 'BALANCE';
 if(balance<item.price)return 'FUNDS';
 const err=grant(w,items,id,'store',now);
 if(err)return err;
 w[item.currency]=balance-item.price;
 return null;
}
function equip(w,items,id){
 const item=items.get(id);
 if(!item)return 'ITEM';
 const s=state(w);
 if(!s.owned.some(x=>x.id===id))return 'LOCKED';
 s.equipped[item.category]=id;
 return null;
}
function unequip(w,category){
 if(typeof category!=='string'||!ID.test(category))return 'CATEGORY';
 const s=state(w);
 if(Object.hasOwn(s.equipped,category))delete s.equipped[category];
 return null;
}
module.exports={catalog,view,grant,buy,equip,unequip};
