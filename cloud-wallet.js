'use strict';
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
function cloudWallet(config,secret,send=fetch){
  if(!config||!/^sb_secret_[\w-]+$/.test(secret))return null;
  async function identify(token){
    if(typeof token!=='string'||!token||token.length>12000)throw Error('SESSION');
    const r=await send(config.url+'/auth/v1/user',{redirect:'error',signal:AbortSignal.timeout(4000),
      headers:{apikey:config.key,Authorization:'Bearer '+token}});
    if(!r.ok)throw Error('SESSION');
    const user=await r.json();
    if(!uuid.test(user.id)||user.is_anonymous||!user.email_confirmed_at)throw Error('SESSION');
    return user.id;
  }
  async function table(query,method='GET',data){
    const r=await send(config.url+'/rest/v1/ludo_wallets'+query,{
      method,redirect:'error',signal:AbortSignal.timeout(4000),
      headers:{apikey:secret,'Content-Type':'application/json',Prefer:'return=representation'},
      body:JSON.stringify(data)
    });
    if(method==='POST'&&r.status===409)return [];
    if(!r.ok)throw Error('CLOUD');
    return r.json();
  }
  async function open(owner,guest,seed,initial){
    const existing=async()=> (await table('?owner=eq.'+owner+'&select=wallet'))[0]?.wallet;
    const found=await existing();
    if(found)return;
    const insert=async(wallet,source_guest)=>table('','POST',{owner,wallet,source_guest,revision:wallet.revision});
    if((await insert(await seed(),guest)).length||await existing())return;
    // Another account has already copied this guest. Never duplicate its assets.
    if(!(await insert(initial(),null)).length&&!await existing())throw Error('CLOUD');
  }
  async function transact(owner,apply){
    const query='?owner=eq.'+owner;
    for(let i=0;i<3;i++){
      const [row]=await table(query+'&select=wallet,revision');
      if(!row||row.wallet.revision!==row.revision)throw Error('CLOUD');
      const result=apply(row.wallet);
      if(result.error||row.wallet.revision===row.revision)return result;
      const saved=await table(query+'&revision=eq.'+row.revision,'PATCH',
        {wallet:row.wallet,revision:row.wallet.revision});
      if(saved.length===1)return result;
    }
    throw Error('CONFLICT');
  }
  return {identify,open,transact};
}
module.exports={cloudWallet};
