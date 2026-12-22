'use strict';
function guestStore(pool){
  let schema;
  function init(){
    return schema??=pool.query(`CREATE TABLE IF NOT EXISTS ludo_guest_wallets (
      guest_key text PRIMARY KEY, wallet jsonb NOT NULL
    )`).catch(e=>{schema=null;throw e});
  }
  async function lookup(key){
    await init();
    const result=await pool.query('SELECT wallet FROM ludo_guest_wallets WHERE guest_key=$1',[key]);
    return result.rows[0]?.wallet;
  }
  async function transact(key,loadFile,apply){
    let wallet=await lookup(key);
    if(!wallet){
      await pool.query('INSERT INTO ludo_guest_wallets VALUES ($1,$2) ON CONFLICT DO NOTHING',[key,await loadFile()]);
      wallet=await lookup(key);
    }
    for(let i=0;i<4;i++){
      const previous=wallet.revision,result=apply(wallet);
      result.persistent=true;
      if(result.error||wallet.revision===previous)return result;
      const saved=await pool.query(`UPDATE ludo_guest_wallets SET wallet=$2 WHERE guest_key=$1
        AND (wallet->>'revision')::bigint=$3 RETURNING guest_key`,[key,wallet,previous]);
      if(saved.rows.length)return result;
      wallet=await lookup(key);
    }
    throw Error('CONFLICT');
  }
  return {lookup,transact};
}
function fromEnvironment(){
  if(!process.env.DATABASE_URL)return null;
  const {Pool}=require('pg');
  const pool=new Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:3500,query_timeout:5000});
  pool.on('error',()=>console.warn('Wallet database connection interrupted'));
  return guestStore(pool);
}
module.exports={guestStore,fromEnvironment};
