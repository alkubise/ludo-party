// Exercise the real scene graph with Three.js and no GPU, server or DOM.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import Ludo from '../shared/ludo.js';
import catalog from '../shared/catalog.js';

globalThis.window=Object.assign(new EventTarget(),{Ludo});
globalThis.document={hidden:false};
globalThis.location=new URL("https://test.invalid/");
const motion={matches:false};
globalThis.matchMedia=()=>motion;
const src=await readFile(new URL('../public/js/living-worlds.js',import.meta.url),'utf8');
const three=new URL('../node_modules/three/build/three.module.js',import.meta.url);
const garden=await readFile(new URL('../public/js/sky-kingdom.js',import.meta.url),'utf8');
const cumulus=await readFile(new URL('../public/assets/realms/sky-cumulus-v1.bin',import.meta.url));
assert.equal(cumulus.length,64*32*32*2);
// Both halves must taper to empty voxels, including at their shared edge.
for(let bank=0;bank<2;bank++){
  let lit=0,shaded=0;
  for(let z=0;z<16;z++)for(let y=0;y<32;y++)for(let x=0;x<64;x++){
    const i=2*((bank*16+z)*32*64+y*64+x);
    if(!x||x===63||!y||y===31||!z||z===15)assert.equal(cumulus[i],0);
    if(cumulus[i]>160){
      if(cumulus[i+1]>170)lit++;
      if(cumulus[i+1]<100)shaded++;
    }
  }
  assert(lit>50&&shaded>50,'each formation needs both sunlight and self-shadow');
}
const gardenModule='data:text/javascript;base64,'+Buffer.from(garden).toString('base64');
const code=src.replace('/vendor/three.module.js',three.href)
  .replace(/\.\/sky-kingdom\.js\?v=\d+/,gardenModule);
const {createWorld}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const expected=[...Ludo.TRACK,...Object.values(Ludo.LANES).flat()].map(([x,z])=>[x-7,z-7]).sort();
assert.equal(expected.length,72);
for(const variant of [...catalog.THEMES,'dragon-board','royal-low']){
  const low=variant==='royal-low',id=low?'royal':variant;
  const scene=new T.Scene(),root=new T.Group(),camera=new T.PerspectiveCamera(28,.56,.1,180);
  camera.position.set(0,64,34);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  scene.add(root);
  let handler;
  const canvas={
    width:low?1040:390,height:low?524:844,
    addEventListener(e,f){assert.equal(e,'pointerdown');handler=f},
    removeEventListener(e,f){assert.equal(handler,f);handler=null},
    getBoundingClientRect(){return {width:400,height:800,left:0,top:0}}
  };
  const tokens={red0:{pos:-1}};
  // The ocean reads renderer diagnostics during construction even in
  // this CPU-only scene test. Keep the production quality path enabled.
  const renderer={
    getContext:()=>({getContextAttributes:()=>({antialias:true}),getParameter:()=>4,SAMPLES:0x80a9}),
    getRenderTarget:()=>null,
    getPixelRatio:()=>1,
    shadowMap:{enabled:true,type:T.PCFShadowMap}
  };
  const tokenGroup=new T.Group(),fxGroup=new T.Group();
  const images=[];
  if(id==='royal')document.createElementNS=()=>{
    const image=new EventTarget();
    images.push(image);
    return image;
  };
  const boardState={low,scene,root,camera,canvas,tokens,renderer,tokenGroup,fxGroup};
  let requested;
  window.fetch=(url,{signal})=>{
    assert.equal(id,'royal');
    assert.equal(url,'/assets/realms/sky-cumulus-v1.bin');
    assert(!requested);
    requested=signal;
    return Promise.resolve(new Response(cumulus));
  };
  const world=createWorld(boardState,id);
  delete window.fetch;
  delete document.createElementNS;
  const board=root.children[0],sky=scene.children[1];
  assert.deepEqual(tokenGroup.scale.toArray(),board.scale.toArray(),"mounted pieces follow board scale");
  assert.deepEqual(fxGroup.scale.toArray(),board.scale.toArray(),"projectiles follow board scale");
  const cells=board.children.find(m=>m.isInstancedMesh&&m.geometry.type==='ExtrudeGeometry');
  assert.equal(cells.count,144); // a foundation and a tile at every legal coordinate
  const coords=[],v=new T.Matrix4();
  for(let i=0;i<cells.count;i++){
    cells.getMatrixAt(i,v);
    if(v.elements[13]>-.2)coords.push([v.elements[12],v.elements[14]]);
  }
  assert.deepEqual(coords.sort(),expected);
  for(let k=0;k<4;k++){
    root.rotation.y=-k*Math.PI/2;
    world.frame(false);scene.updateMatrixWorld();
    scene.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    if(id==='royal'){
      const turf=board.getObjectByName('Sky Kingdom / Gardens');
      const sites=turf.material.userData.sites;
      assert.equal(sites.length,10);
      const pavilions=board.getObjectsByProperty('name','Sky Kingdom / Pavilion')
        .filter(o=>o.material.isMeshPhongMaterial);
      assert.equal(pavilions.length,4);
      for(const mesh of pavilions){
        const p=mesh.getWorldPosition(new T.Vector3());
        const radius=mesh.getWorldScale(new T.Vector3()).x*.52;
        assert(sites.slice(0,4).some(s=>Math.hypot(s.x-p.x,s.y-p.z,s.z-radius)<1e-5),
          'the shadow follows the resized pavilion on every quarter turn');
      }
      const poles=board.getObjectsByProperty('name','Sky Kingdom / Flagpole');
      assert.equal(poles.length,4);
      const outer=poles.map(m=>m.getWorldPosition(new T.Vector3())).filter(p=>Math.abs(p.x)>6.8);
      assert.equal(outer.length,low?2:0,'the two foreground flags move outwards in landscape');
      assert(outer.every(p=>p.z>0));
    }
  }
  const resources=new Set();
  if(id==='royal'){
    const banks=sky.getObjectByName('Sky Kingdom / Cumulus');
    assert(banks.isInstancedMesh && banks.count===16 && !banks.visible);
    assert.equal(banks.material.defines.CLOUD_STEPS,low?6:10);
    assert(banks.material.depthTest && !banks.material.depthWrite);
    const field=banks.material.uniforms.cloudField.value;
    resources.add(field);
    boardState.dirty=false;
    await new Promise(resolve=>setImmediate(resolve));
    assert(banks.visible && boardState.dirty && field.isData3DTexture);
    assert.equal(field.format,T.RGFormat);
    assert.deepEqual(field.image.data,new Uint8Array(cumulus));
    for(let i=0;i<banks.count;i++){
      banks.getMatrixAt(i,v);
      const top=v.elements[13]+v.elements[5]+.13;
      assert(top<-.5,'even the highest gust must stay below the playfield');
    }
    const hits=[];
    banks.raycast(new T.Raycaster(),hits);
    assert.equal(hits.length,0);
    // Check the actual geometry, including the lower-cost vegetation path.
    const turf=board.getObjectByName('Sky Kingdom / Gardens');
    const cliffs=sky.getObjectByName('Sky Kingdom / Palace cliffs');
    assert(turf && cliffs);
    assert.equal(turf.material,cliffs.material,'all ten islands share a single terrain material');
    const {terrainReady,terrain}=turf.material.userData;
    const breeze=turf.material.userData.wind.value;
    assert(Math.abs(Math.hypot(breeze.x,breeze.y)-1)<1e-6);
    assert(breeze.z>0 && breeze.z<=1);
    assert.equal(terrainReady.value,0,'render from vertex colours until delivery');
    const maps=images.filter(image=>image.src.includes('/sky-terrain-'));
    assert.equal(maps.length,1);
    boardState.dirty=false;
    maps[0].dispatchEvent(new Event(low?'error':'load'));
    if(low){
      assert.equal(terrainReady.value,0,'missing texture must preserve the fallback');
      assert.equal(terrain.value,null);
    }else{
      assert.equal(terrainReady.value,1);
      assert.equal(terrain.value.image,maps[0]);
      assert(boardState.dirty,'redraw when terrain arrives');
      resources.add(terrain.value);
    }
    for(const mesh of [turf,cliffs]){
      const {habitat,position,bend,siteID}=mesh.geometry.attributes;
      assert.equal(siteID.count,position.count);
      assert.deepEqual(new Set(siteID.array),new Set(mesh===turf?[0,1,2,3]:[4,5,6,7,8,9]));
      assert(habitat.normalized && habitat.array instanceof Uint8Array);
      assert.equal(habitat.itemSize,4);
      assert.equal(habitat.count,position.count);
      const types=new Set(),pinned=new Set(),moving=new Set();
      let crowns=0;
      for(let i=0;i<habitat.count;i++){
        const grass=habitat.getX(i),rock=habitat.getY(i),moss=habitat.getZ(i);
        const lag=habitat.getW(i),travel=bend.getX(i);
        assert(grass+rock<=1 && moss<=rock);
        if(travel>0){
          assert.equal(grass+rock,0,'wind-blown leaves are not terrain');
          assert(lag>0 && travel<.23,'motion must fit inside the culling margin');
          moving.add(lag);
        }else if(lag>0)pinned.add(lag);
        if(lag===1){
          assert.equal(mesh,cliffs,'trees must stay in the background');
          if(travel>.1)crowns++;
        }
        types.add(grass+rock*2+moss*4);
      }
      assert(moving.size>=3,'expected individual grass, ivy and flower or tree responses');
      assert.deepEqual(moving,pinned,'each group must include fixed roots and flexible tips');
      if(mesh===cliffs)assert(crowns>0,'the treetops must move');
      assert.deepEqual(types,new Set([0,1,2,6]),'foliage, grass, bare stone and mossy ledges');
    }
    assert(sky.getObjectByName('Sky Kingdom / Flight'));
    const crown=sky.getObjectsByProperty('name','Sky Kingdom / Diadem');
    assert.equal(crown.length,2);
    const initial=camera.position.clone();
    // Cast each vertex's farthest point over a full revolution onto the
    // tile plane. A single still frame can miss the tips of the crown.
    for(const [eyeY,eyeZ] of [[11.58,29.86],[26,38],[64,34]]){
      camera.position.set(0,eyeY,eyeZ);
      world.frame(false);
      const scale=crown[0].parent.scale.x;
      assert(scale>.43 && scale<=1,'the crown must remain visible');
      for(const m of crown){
        const p=m.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          const h=p.getY(i)*scale,r=scale*Math.hypot(p.getX(i),p.getZ(i));
          const depth=r+(eyeZ+r)*(h-.04)/(eyeY-h);
          assert(depth<1.5,'the spinning diadem must clear the entire rear lane');
        }
      }
    }
    camera.position.copy(initial);
    world.frame(false);
    const palaces=sky.getObjectsByProperty('name','Sky Kingdom / Palaces');
    assert.equal(palaces.length,2,'stone and illuminated windows are each shared across islands');
    assert(palaces.every(m=>m.count===6));
    const daylight=turf.material.userData.daylight;
    const skyUniforms=sky.getObjectByName('Sky Kingdom / Clouds').material.uniforms;
    assert.equal(daylight.sunKey.value,world.sunPosition);
    assert.equal(daylight.sunDrift,skyUniforms.sunDrift);
    assert.equal(daylight.sunMap,skyUniforms.cloudMap);
    assert.deepEqual(world.sunPosition.toArray(),[low?-11:-1.2,18,-9]);
    assert(daylight.sunDrift.value>0);
    const stone=palaces.find(m=>m.material.isMeshPhongMaterial);
    for(let i=0;i<stone.count;i++){
      stone.getMatrixAt(i,v);
      const site=turf.material.userData.sites[i+4],a=v.elements;
      assert(Math.hypot(site.x-a[12],site.y-a[14],site.z-a[0]*.8)<1e-5);
    }
    const clock=skyUniforms.time;
    let polished=0,windows=0;
    const glass=palaces.find(m=>m.material.name==='Sky Kingdom / Amber glass').material;
    assert.equal(glass.userData.clock,clock);
    scene.traverse(m=>{
      if(!m.isMesh||!['Sky Kingdom / Palaces','Sky Kingdom / Pavilion'].includes(m.name))return;
      const uv=m.geometry.attributes.detailUV;
      assert.equal(uv.count,m.geometry.attributes.position.count);
      const roles=new Set();
      let arches=0;
      for(let i=0;i<uv.count;i++){
        roles.add(uv.getZ(i));
        // One lower left corner per independently mapped lancet.
        if(uv.getY(i)===0 && Math.abs(uv.getX(i))<1e-6)arches++;
      }
      const copies=m.isInstancedMesh?m.count:1;
      if(m.material===glass){
        assert.deepEqual(roles,new Set([1,2,3,4,5,6,7,8]));
        assert.equal(arches,m.isInstancedMesh?24:8);
        windows+=arches*copies;
        return;
      }
      assert.deepEqual(roles,new Set([0,1,2]),'plain, carved and fluted surfaces');
      assert.equal(m.material.name,'Sky Kingdom / Glazed domes');
      assert(m.material.isMeshPhongMaterial && m.material.userData.daylight===daylight);
      polished+=copies;
    });
    assert.equal(polished,10,'six palaces and four pavilions, excluding their windows');
    assert.equal(windows,176);
    const flags=board.getObjectsByProperty('name','Sky Kingdom / Standard');
    const row=sky.getObjectByName('Sky Kingdom / Pennants');
    assert.equal(flags.length,4);
    assert(row.isInstancedMesh && row.count===stone.count);
    for(const flag of [...flags,row]){
      assert.equal(flag.material.uniforms.skyWind.value,breeze);
      assert.equal(flag.material.uniforms.time,clock);
    }
    const mast=new T.Matrix4();
    for(let i=0;i<row.count;i++){
      row.getMatrixAt(i,mast);
      stone.getMatrixAt(i,v);
      v.scale(new T.Vector3(.8,.8,.8));
      assert(mast.elements.every((x,k)=>Math.abs(x-v.elements[k])<1e-6),'flag follows its palace');
    }
    const seam=row.geometry.attributes;
    for(let i=0;i<seam.uv.count;i++){
      if(seam.uv.getX(i)!==0)continue;
      assert.equal(seam.position.getX(i),0);
      assert(seam.position.getY(i)>=3.01 && seam.position.getY(i)<=3.55);
    }
    for(const effect of ['Flight','Spray','Cascades','Cumulus']){
      assert.equal(scene.getObjectByName('Sky Kingdom / '+effect).material.uniforms.time,clock);
    }
    const falls=sky.getObjectByName('Sky Kingdom / Cascades');
    const spray=sky.getObjectByName('Sky Kingdom / Spray');
    const per=low?24:48;
    assert.equal(falls.count,8);
    assert.equal(spray.count,8*per);
    const sun=sky.getObjectByName('Sky Kingdom / Clouds').material.uniforms.sun;
    assert.equal(banks.material.uniforms.sun,sun);
    assert.equal(banks.material.uniforms.skyWind.value,breeze);
    assert.equal(banks.material.uniforms.detail,terrain);
    assert.equal(falls.material.uniforms.sun,sun);
    assert(Math.abs(sun.value.x-(low?.164:.488))<.001);
    assert.equal(falls.material.uniforms.detail,terrain);
    for(const layer of [falls,spray]){
      assert.equal(layer.material.uniforms.skyWind.value,breeze);
      assert(layer.material.transparent && !layer.material.depthWrite && layer.material.depthTest);
    }
    const {position:water,uv}=falls.geometry.attributes;
    for(let i=0;i<water.count;i++){
      const t=Math.max(0,uv.getY(i));
      assert(Math.abs(water.getY(i)+t*t)<1e-6,'ballistic fall after the fixed lip');
    }
    const outlet=new T.Matrix4(),drop=new T.Matrix4(),sources=new Set();
    const particles=spray.geometry.attributes.particle;
    for(let i=0;i<falls.count;i++){
      falls.getMatrixAt(i,outlet);
      const [x,y,z]=outlet.elements.slice(12);
      sources.add([x,y,z].join(','));
      assert(y<0 && Math.abs(x)>1.5 && Math.abs(z)>7,'outlets outside the playing surface');
      const types=new Set();
      for(let j=0;j<per;j++){
        const index=i*per+j;
        spray.getMatrixAt(index,drop);
        assert(drop.equals(outlet),'particle and curtain must share the same source');
        types.add(particles.getW(index));
      }
      assert.deepEqual(types,new Set([0,1,2]),'foam, droplets and mist at every source');
    }
    assert.equal(sources.size,8);
    const pos=turf.geometry.attributes.position,bend=turf.geometry.attributes.bend;
    assert.equal(pos.count,bend.count);
    for(let i=0;i<pos.count;i++){
      const x=Math.abs(pos.getX(i)),z=Math.abs(pos.getZ(i)),y=pos.getY(i);
      const r=Math.hypot(x-4.5,z-4.5);
      const wind=bend.getX(i);
      assert(Math.min(x,z)-1.1*wind>1.48,'terrain must stay outside the legal paths');
      if(y>.03)assert(r-wind>=2.05,'keep swaying foliage away from the horse stands');
      if(r<2.05)assert(y<.03,'keep the horse stands clear');
      if(y>0)assert(y<.36,'flowers must stay below the riders');
    }
    let meshes=0,triangles=0;
    scene.traverseVisible(m=>{
      if(!m.isMesh)return;
      meshes++;
      triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);
    });
    console.log('Royal scenery budget', {low,meshes,triangles});
    assert(meshes<=60 && triangles<=205000,'scenery budget excludes riders and UI');
  }else{
    assert(!scene.getObjectByName('Sky Kingdom / Gardens'));
    assert.equal(world.sunPosition,null);
  }
  // Check generated vertices too. A bad sail or cliff can have a finite
  // transform but still poison bounds and ray intersections with NaN.
  scene.traverse(o=>{
    if(!o.isMesh)return;
    if(!resources.has(o.geometry)){
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      assert.ok(o.geometry.attributes.normal.array.every(Number.isFinite));
      if(o.geometry.index)assert.ok(o.geometry.index.array.every(i=>i<o.geometry.attributes.position.count));
      for(const attr of Object.values(o.geometry.attributes))assert(attr.array.every(Number.isFinite));
    }
    resources.add(o.geometry);resources.add(o.material);
    if(o.isInstancedMesh){
      assert.ok(o.instanceMatrix.array.every(Number.isFinite));
      resources.add(o);
    }
  });
  for(const obj of resources)obj.addEventListener('dispose',()=>resources.delete(obj));
  const ground=sky.children.find(o=>o.material?.isShaderMaterial);
  assert.equal(ground.material.uniforms.strike.value.z,-100);
  handler({button:0,clientX:200,clientY:400});
  assert.ok(ground.material.uniforms.strike.value.z>=0);
  assert.equal(tokens.red0.pos,-1);
  world.frame(true);assert.ok(!board.visible&&!sky.visible);
  tokens.red0.pos=Ludo.FINISH;
  world.frame(false);assert.ok(board.visible&&sky.visible);
  motion.matches=true;world.frame(false);
  assert.equal(ground.material.uniforms.time.value,0);
  if(id==='royal'){
    const wind=board.getObjectByName('Sky Kingdom / Gardens').material.userData.wind.value;
    assert.equal(wind.length(),0,'reduced motion disables all gusts');
    assert.equal(ground.material.uniforms.sunDrift.value,0,'reduced motion freezes the sunlight');
  }
  motion.matches=false;
  world.dispose();
  if(id==='royal')assert(requested.aborted,'cancel unfinished volume downloads on map change');
  for(const layer of [tokenGroup,fxGroup]) assert.ok(layer.scale.distanceTo(new T.Vector3(1,1,1))<1e-6);
  assert.equal(resources.size,0,'all GPU allocations released on map change');
  assert.equal(handler,null);assert.equal(root.children.length,0);assert.deepEqual(scene.children,[root]);
  if(id==='royal'){
    // An older offline cache may lack the volume. It can also finish a
    // request after leaving the map, even if the fetch has been aborted.
    let deliver;
    window.fetch=()=>new Promise(resolve=>{deliver=resolve});
    const fallback=createWorld(boardState,id);
    delete window.fetch;
    const layer=scene.getObjectByName('Sky Kingdom / Cumulus');
    const background=scene.getObjectByName('Sky Kingdom / Clouds');
    fallback.frame(false);
    if(low)fallback.dispose();
    boardState.dirty=false;
    deliver(new Response(low?cumulus:'unavailable'));
    await new Promise(resolve=>setImmediate(resolve));
    assert(!layer.visible && !boardState.dirty);
    assert.equal(layer.material.uniforms.cloudField.value.image.data,null);
    if(!low){
      assert(background.visible && background.parent.visible,'retain the sky without local clouds');
      fallback.dispose();
    }
    assert.equal(handler,null);
    assert.deepEqual(scene.children,[root]);
  }
  console.log(id,'72 cells, four orientations, input, duel and disposal passed');
}
