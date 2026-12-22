'use strict';
// Run only against a disposable test database with LUDO_TEST_DATABASE_URL.
const assert=require('node:assert/strict');
const {guestStore}=require('../guest-db');
const {createShop}=require('../shop');
async function check(pool){
  const server=()=>createShop(undefined,Date.now,null,guestStore(pool));
  const a=server(),b=server(),key=a.account(require('node:crypto').randomBytes(32).toString('hex'));
  assert.equal((await a.run(key,'buy','ice')).wallet.gems,5);
  assert.equal((await b.run(key,'equip','ice')).wallet.equipped,'ice');
  const pair=await Promise.all([a.run(key,'daily'),b.run(key,'daily')]);
  assert.equal(pair.filter(r=>r.ok).length,1);
  assert.equal((await guestStore(pool).lookup(key)).gems,7);
  assert.equal((await server().run(key,'read')).wallet.gems,7);
  console.log('PostgreSQL wallet checks passed');
}
module.exports=check;
if(require.main===module){
  if(!process.env.LUDO_TEST_DATABASE_URL)throw Error('Set LUDO_TEST_DATABASE_URL to a disposable test database');
  const pool=new (require('pg').Pool)({connectionString:process.env.LUDO_TEST_DATABASE_URL});
  check(pool).finally(()=>pool.end()).catch(e=>{console.error(e.message);process.exitCode=1});
}
