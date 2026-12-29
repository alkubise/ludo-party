// Run with Node 22.15+ using node test/stable.test.mjs.
// Exercise the production glTF loader, skeletons and battle controller without
// a GPU. Image bytes are inspected here, actual rendering needs a WebGL device.
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const base = new URL('../public/', import.meta.url);
const file = path => readFileSync(new URL(path, base));
const manifest = kind => JSON.parse(gunzipSync(file('assets/stable/v1/'+kind+'.json.gz.bin')));
const horses = manifest('horse'), rides = manifest('ride');
const ids = Object.keys(horses);
assert.equal(ids.length,19);
assert.deepEqual(Object.keys(rides),ids);
const menu = file('js/stable.js').toString();
const pages = new Map();
for (const id of ids) {
  assert(menu.includes("['"+id+"',"), id+' missing in stable');
  for (const doc of [horses[id], rides[id]]) {
    assert.equal(doc.animations.length,doc === horses[id] ? 5 : 12);
    assert.equal(doc.skins.length,doc === horses[id] ? 1 : 2);
    const buffers = doc.buffers.map(({uri,byteLength}) => {
      assert.match(uri,/^[a-z0-9-]+\.bin$/);
      if (!pages.has(uri)) pages.set(uri,file('assets/stable/v1/'+uri));
      const bytes = pages.get(uri);
      assert.equal(bytes.length,byteLength);
      return bytes;
    });
    for (const view of doc.bufferViews) {
      assert.equal(view.byteOffset % 4,0);
      assert(view.byteOffset + view.byteLength <= buffers[view.buffer].length);
    }
    for (const mesh of doc.meshes) {
      const triangles = mesh.primitives.reduce((n,p)=>n+doc.accessors[p.indices].count/3,0);
      if (mesh.name === 'Pony_Body') assert.equal(triangles,14615);
      if (mesh.name === 'Knight_Body') assert.equal(triangles,11776);
    }
  }
}
registerHooks({
  resolve(spec,ctx,next) {
    if (/^\/(vendor|js)\//.test(spec)) return {shortCircuit:true,url:new URL(spec.slice(1),base).href};
    return next(spec,ctx);
  },
  load(url,ctx,next) {
    if (url.startsWith(base.href)) return {format:'module',source:readFileSync(new URL(url),'utf8'),shortCircuit:true};
    return next(url,ctx);
  }
});
globalThis.window = globalThis.self = globalThis;
globalThis.ProgressEvent ??= class extends Event {};
globalThis.createImageBitmap = async blob => {
  const data = Buffer.from(await blob.arrayBuffer());
  if (blob.type === 'image/png') {
    assert.equal(data.readUInt32BE(16),1024);
    assert.equal(data.readUInt32BE(20),1024);
  } else {
    assert.equal(data.readUInt16BE(0),0xffd8);
    let offset = 2;
    while (![0xffc0,0xffc1,0xffc2].includes(data.readUInt16BE(offset))) {
      offset += 2 + data.readUInt16BE(offset+2);
    }
    assert.equal(data.readUInt16BE(offset+5),1024);
    assert.equal(data.readUInt16BE(offset+7),1024);
  }
  return {width:1024,height:1024,close(){}};
};
const builtinFetch = fetch;
let rideRequests=0;
globalThis.fetch = (input, options) => {
  const url = new URL(typeof input === 'string' ? input : input.url,'https://test.invalid');
  if (url.protocol === 'blob:') return builtinFetch(url,options);
  assert.equal(url.origin,'https://test.invalid');
  if(url.pathname.endsWith('/ride.json.gz.bin') && ++rideRequests===1) {
    return Promise.resolve(new Response('interrupted',{status:503}));
  }
  return Promise.resolve(new Response(file(url.pathname.slice(1))));
};
globalThis.Request = class extends Request {
  constructor(url,opts) { super(new URL(url,'https://test.invalid'),opts); }
};
await import('/js/palette.js');
const {acquireMount,prepareRide}=await import('/js/stable-models.js?stable=2');
const T=await import('/vendor/three.module.js');
const {createKnightPawn}=await import('/js/board3d.js');
const {Board3D:Battle}=await import('/js/battle-castle.js');
const {attach}=await import('/js/red-knight.js');
const {Vector3:V}=T;
const make=(c='red',i=0)=>createKnightPawn(T,c,i,{},(_,color)=>new T.MeshBasicMaterial({color}),{pos:2,finish:56});
const valid=vec=>assert(vec.toArray().every(Number.isFinite));
// Even when the shared manifest fetch fails, every pawn gets the selected
// horse on retry. Exercise a non-red online seat as well as a local one.
{
 const players=[0,1,2,3].map(i=>make('blue',i));
 const owner={tokens:Object.fromEntries(players.map((p,i)=>['blue'+i,p])),skins:{blue:{trialMount:'onyx'}}};
 await Promise.all(players.map(p=>attach(owner,p)));
 assert.equal(rideRequests,2,'one interrupted load and one shared retry');
 assert(players.every(p=>p.royal?.trial==='onyx'));
 players.forEach(p=>p.royal.dispose());
 prepareRide('rose-dawn');
 prepareRide('azure-storm');
 const ride=await acquireMount('azure-storm',true);
 assert(ride.model.getObjectByName('Knight_Body_1'));
 ride.dispose();
 prepareRide('pearl');
 prepareRide(null);
 console.log('PASS interrupted load, shared retry and cancelled preloads');
}
let totalClips=0,totalShots=0;
for (const id of ids){
 const solo=await acquireMount(id);
 assert(!solo.model.getObjectByName('Knight'));
 for(const clip of ['Idle','Idle_Playful','Walk','Gallop','Rear']){
  for(let q=0;q<=10;q++){
   solo.sample(clip,q/10);
   solo.model.updateMatrixWorld(true);
   const root=solo.model.getObjectByName('Pony_Root');
   assert(Math.abs(root.position.z)<1e-5);
   valid(solo.model.getObjectByName('Pony_Head').getWorldPosition(new V()));
  }
  totalClips++;
 }
 solo.dispose();
 const a=make(),d=make('blue');
 const root=new T.Group();
 root.add(a.g,d.g);root.rotation.y=.7;root.position.set(2,0,3);
 root.updateMatrixWorld(true);
 const cues=[];
 const board={
   root,tokens:{red0:a,blue0:d},skins:{red:{trialMount:id},blue:{trialMount:id}},
   epoch:1,dirty:false,flights:[],effects:new T.Group(),_sound(s){cues.push(s);},_shake(){},
   _tween:async(ms,fn)=>{for(let n=0;n<=20;n++){fn(n/20,n/20);root.updateMatrixWorld(true);}},
   shot:(_a,_d,v)=>valid(v),burst:v=>valid(v),effect:()=>{},wound:()=>{},_placeAt:()=>{},_hoofTrail:valid,
   mountedShot:Battle.prototype.mountedShot
 };
 prepareRide(id);
 await Promise.all([attach(board,a),attach(board,d)]);
 assert.equal(a.royal?.trial,id);assert.equal(d.royal?.trial,id);
 const rig=a.royal,unit=rig.asset.model,twin=d.royal.asset.model;
 const obj=n=>unit.getObjectByName(n);
 assert(obj('Knight_Body_1').isSkinnedMesh);
 assert.notEqual(obj('Knight_Body_1').skeleton,twin.getObjectByName('Knight_Body_1').skeleton);
 assert.equal(obj('Knight_Body_1').geometry,twin.getObjectByName('Knight_Body_1').geometry);
 for (const name of rig.asset.events.keys()){
   for(const q of [0,.2,.5,.65,.9,1]){
    rig.play(name,q);
    root.updateMatrixWorld(true);
    assert(Math.abs(obj('Pony_Root').position.z)<1e-5);
    valid(rig.tip());valid(rig.impact(true));valid(rig.impact(false));
    for(const mesh of ['Pony_Body','Knight_Body_1']){
     const p=obj(mesh).getVertexPosition(3,new V());valid(p);
     assert(p.length()<2,name+' left board');
    }
   }
   totalClips++;
 }
 for(const gait of ['walk','canter','gallop'])for(let i=0;i<10;i++)rig.stride(.1*i,gait,.92,0,valid);
 await rig.walk(board,a,{from:2},[3,4,5,6],1,{coord:(_c,p)=>[p,p%2]});
 assert.equal(a.pos,6); assert.equal(rig.locked,false);
 rig.idle(2000);rig.block(1);rig.strike(1);rig.recover(.4);rig.finish();
 for(const blocked of [false,true]){
  for(const [kind,range] of [['bow',4],['spear',4],['spear',1],['sword',1]]){
   d.g.position.set(0,0,range);
   const event={color:'red',piece:0,blocked,kind};
   if(kind==='bow')await Battle.prototype.shoot.call(board,event,a.g.position,d.g.position,d);
   if(kind==='spear')await Battle.prototype.spear.call(board,event,a,d);
   if(kind==='sword')await Battle.prototype.slash.call(board,event,a,d);
   assert.equal(rig.locked,false);assert.equal(root.children.length,2);
   assert(obj('Sword').visible && obj('Shield').visible);
   assert(!obj('Bow').visible && !obj('Spear').visible && !obj('Arrow').visible);
   totalShots++;
  }
 }
 for (const name of ['spear','bow','arrow','swing'])assert(cues.includes(name));
 // A standard opponent may still be loading its rig on a scaled map.
 const group=new T.Group(), other=make('blue',1);
 root.add(group);group.add(other.g);group.scale.setScalar(1.08);
 other.g.position.set(3,0,4);
 const shield=new T.Group();shield.name='Shield';shield.position.set(.24,.8,0);other.g.add(shield);
 for(const blocked of [false,true]){
   let hit;
   board.burst=point=>{hit=point.clone();};
   await Battle.prototype.spear.call(board,{blocked,kind:'spear'},a,other);
   assert(Math.abs(hit.z-(4+(blocked?.15:0))*1.08)<1e-5);
   assert(Math.abs(hit.x-(3+(blocked?.24:0))*1.08)<1e-5);
   totalShots++;
 }
 group.removeFromParent();
 rig.dispose();d.royal.pose('Attack',.61);valid(d.royal.tip());d.royal.dispose();
 const late=make();board.tokens.red0=late;const pending=attach(board,late);board.tokens.red0=null;await pending;assert(!late.royal);
 console.log('PASS',id,totalClips,totalShots);
}
