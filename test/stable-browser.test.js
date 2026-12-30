'use strict';
// Run directly with node test/stable-browser.test.js. The normal matrix
// exercises Chrome once, on the Node 24 runner. Use a fresh, local game only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright-core');

async function observe(page) {
  // Require visible fragments of both meshes in the board's depth buffer.
  await page.evaluate(async () => {
    const T = await import('/vendor/three.module.js');
    const before = T.Mesh.prototype.onBeforeRender;
    const after = T.Mesh.prototype.onAfterRender;
    const frames = window.mountFrames = {};
    const pending = new WeakMap();
    window.bites = 0;
    T.Mesh.prototype.onBeforeRender = function(...args) {
      before?.apply(this,args);
      if (this.name !== 'Pony_Body' && this.name !== 'Knight_Body_1') return;
      let id = 'preview', seat;
      for (let node = this; node; node = node.parent) {
        if (node.name.startsWith('Crownix_')) id = node.name.slice(8);
        if (node.userData?.ludo?.cavalry) seat = node.userData.ludo;
      }
      const prefix = seat ? seat.c + seat.i : 'stable';
      if(!seat && this.morphTargetInfluences?.[0]>.7)window.bites++;
      const seen = frames[prefix] ||= {};
      if (seen[this.name] === id || pending.has(this)) return;
      const gl = args[0].getContext();
      const query = gl.createQuery();
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,query);
      pending.set(this,{gl,query,seen,id});
    };
    T.Mesh.prototype.onAfterRender = function(...args) {
      const entry = pending.get(this);
      if (entry && !entry.ended) {
        entry.ended = true;
        const {gl,query,seen,id} = entry;
        gl.endQuery(gl.ANY_SAMPLES_PASSED);
        const check = () => {
          if (gl.isContextLost()) return;
          if (!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)) return requestAnimationFrame(check);
          if (gl.getQueryParameter(query,gl.QUERY_RESULT)) seen[this.name] = id;
          gl.deleteQuery(query);
          pending.delete(this);
        };
        requestAnimationFrame(check);
      }
      after?.apply(this,args);
    };
  });
}
async function report(page) {
  const state = await page.evaluate(() => {
    return {
      screen: document.body.dataset.screen, page:document.querySelector('#king')?.dataset.page,
      stable: window.CrownixStable?.trial(),
      frames:window.mountFrames
    };
  });
  console.log('Stable render', JSON.stringify(state));
}
async function interact(page) {
  const center=async selector=>{
    const r=await page.locator('#cx-stable '+selector).boundingBox();
    return [r.x+r.width/2,r.y+r.height/2];
  };
  const state=()=>page.locator('#cx-stable .st-care').getAttribute('data-reaction');
  const done=()=>page.waitForSelector('#cx-stable .st-care[data-reaction]',{state:'detached'});
  const stage=await page.locator('#cx-stable canvas').boundingBox();
  const start=Date.now();
  await page.touchscreen.tap(stage.x+stage.width*.323,stage.y+stage.height*.75-stage.width*.44);
  assert(['pet','nose'].includes(await state()),'the skinned head responds to touch');
  await done();
  assert(Date.now()-start>4800,'touch response lasts through the full gesture');
  await page.click('#cx-stable .st-feed');
  await page.waitForSelector('#cx-stable.st-feeding .st-treats');
  for(const item of ['.st-panel','.st-header','.st-label','.st-nav','.st-view']){
    assert(!await page.isVisible('#cx-stable '+item));
  }
  const carrot=await center('.st-carrot');
  await page.mouse.move(...carrot);
  await page.mouse.down();
  await page.mouse.move(340,carrot[1]-100,{steps:3});
  await page.mouse.up();
  await page.waitForSelector('.st-care[data-reaction=throw]');
  await page.waitForSelector('.st-care[data-reaction=eat]');
  await done();
  assert(await page.evaluate(()=>window.bites>0),'the lip moves after catching an off-target toss');
  await page.touchscreen.tap(...await center('.st-apple'));
  await page.waitForSelector('.st-care[data-reaction=eat]');
  await done();
  await page.touchscreen.tap(...await center('.st-pear'));
  await page.waitForSelector('.st-care[data-reaction=eat]');
  await page.click('#cx-stable .st-return');
  await page.waitForSelector('#cx-stable .st-panel');
  assert.equal(await state(),null);
  console.log('Stable care PASS long pet, first toss catch, lip movement, all three foods, exit mid-meal');
}
// Isolate terrain, water, architecture and clouds without card or token
// animation contaminating the comparison. Never replace the gameplay camera.
async function checkSkyMotion(page) {
  const results=await page.evaluate(async ()=>{
    const T=await import('/vendor/three.module.js');
    const {renderer,scene}=window.__ludo.S.board;
    const {time,sunDrift}=scene.getObjectByName('Sky Kingdom / Clouds').material.uniforms;
    const wind=scene.getObjectByName('Sky Kingdom / Gardens').material.userData.wind.value;
    const saved={time:time.value,drift:sunDrift.value,wind:wind.clone(),target:renderer.getRenderTarget()};
    const frame=new T.WebGLRenderTarget(240,160);
    const sample=new T.Scene();
    sample.add(new T.HemisphereLight(0xffffff,0x7792aa,2));
    const results=[];
    try{
      renderer.setRenderTarget(frame);
      for(const [name,x,y,z,w,flows,lit] of [
        ['Gardens',-4.5,-.3,4.5,3.3,false,true],['Palace cliffs',5.06,.44,-8.74,1.85,false,true],
        ['Cascades',4.6,-1.54,7.48,3.15,true],['Spray',4.6,-1.54,7.48,3.15,true],
        ['Cumulus',-8,-2.6,-3.55,4.6,true],
        ['Standard',0,0,0,1.06],['Pennants',5.44,2.47,-8.74,1.14],
        ['Windows',5.06,.65,-8.74,1.59],
        ['Clouds',0,0,0,4,false,true],['Palaces',5.06,.85,-8.74,2.46,false,true]
      ]){
        const glazing=name==='Windows';
        const src=scene.getObjectsByProperty('name','Sky Kingdom / '+(glazing?'Palaces':name))
          .find(o=>glazing?o.material.name==='Sky Kingdom / Amber glass':
            name!=='Palaces'||o.material.isMeshPhongMaterial);
        const mesh=src.isInstancedMesh?src.clone():new T.Mesh(src.geometry,src.material);
        mesh.frustumCulled=false;
        sample.add(mesh);
        const cam=new T.OrthographicCamera(-w,w,w*2/3,-w*2/3,.01,30);
        cam.position.set(x,y+2,z+6);
        cam.lookAt(x,y,z);
        const pixels=t=>{
          time.value=t;
          renderer.clear();
          renderer.render(sample,cam);
          const rgba=new Uint8Array(frame.width*frame.height*4);
          renderer.readRenderTargetPixels(frame,0,0,frame.width,frame.height,rgba);
          return rgba;
        };
        function changed(a,b){
          let count=0;
          for(let i=0;i<a.length;i+=4){
            if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>6)count++;
          }
          return count;
        }
        if(glazing){
          const a=pixels(.1),b=pixels(1.64);
          results.push({name,lanterns:changed(a,b),still:changed(a,pixels(.1))});
        }else if(name!=='Clouds'&&name!=='Palaces'){
          wind.set(.96,.28,.96);
          const windy=pixels(.85);
          const moving=changed(windy,pixels(2.4));
          wind.set(0,0,0);
          const calm=pixels(.85);
          results.push({name,flows,moving,drift:changed(windy,calm),
            noWind:changed(calm,pixels(2.4)),still:changed(pixels(0),pixels(0))});
        }
        if(lit){
          // Keep the camera, wind, main sky, foliage and water clocks fixed.
          wind.set(0,0,0);
          sunDrift.value=.008;
          const start=pixels(0);
          sunDrift.value=.096;
          const end=pixels(0);
          const sunlight=changed(start,end);
          if(name==='Palaces'){
            // Check the two finishes on the lit assembly. A white sheen can
            // change thousands of pixels yet wash out the cobalt entirely.
            for(const frame of [start,end]){
              let blue=0,gold=0;
              for(let i=0;i<frame.length;i+=4){
                const r=frame[i],g=frame[i+1],b=frame[i+2];
                if(b>30 && b>1.45*g && b>2*r)blue++;
                if(r>30 && r>1.16*g && g>1.45*b)gold++;
              }
              if(blue<100||gold<100)throw new Error('Palace finishes lost: '+blue+' blue, '+gold+' gold');
            }
          }
          sunDrift.value=.008;
          results.push({name,sunlight,still:changed(start,pixels(0))});
          sunDrift.value=saved.drift;
        }
        sample.remove(mesh);
        if(mesh.isInstancedMesh)mesh.dispose();
      }
    }finally{
      renderer.setRenderTarget(saved.target);
      time.value=saved.time;
      sunDrift.value=saved.drift;
      wind.copy(saved.wind);
      frame.dispose();
    }
    return results;
  });
  for(const row of results){
    if(row.lanterns!==undefined){
      console.log('Sky lantern pixels',row.lanterns,row.still);
      assert(row.lanterns>30 && row.still===0,'lanterns flicker and return to rest');
      continue;
    }
    if(row.sunlight!==undefined){
      console.log('Sky lighting pixels',row.name,row.sunlight,row.still);
      assert(row.sunlight>30 && row.still===0,row.name+' responds to passing sunlight and returns to rest');
      continue;
    }
    console.log('Sky motion pixels',row.name,row.moving,row.drift,row.noWind,row.still);
    assert(row.moving>30 && row.drift>30 && row.still===0,row.name+' responds to wind and freezes at a fixed time');
    assert(row.flows?row.noWind>30:row.noWind===0,row.name+' behaves correctly in still air');
  }
}
async function skyKingdom(page) {
  const previous=await page.evaluate(()=>{
    const b=window.__ludo.S.board;
    const id=b.theme;
    b.setTheme('royal');
    return id;
  });
  await page.waitForFunction(()=>{
    const scene=window.__ludo.S.board.scene;
    return scene.getObjectByName('Sky Kingdom / Clouds')?.material.uniforms.ready.value===1 &&
      scene.getObjectByName('Sky Kingdom / Cumulus')?.visible &&
      scene.getObjectByName('Sky Kingdom / Gardens')?.material.userData.terrainReady.value===1;
  });
  for(const [width,height] of [[390,844],[1040,524],[768,1024]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(([w,h])=>{
      const b=window.__ludo.S.board;
      const sky=b.scene.getObjectByName('Sky Kingdom / Clouds');
      return sky?.visible && Math.abs(sky.material.uniforms.aspect.value-w/h)<.005;
    },[width,height]);
    const rect=await page.locator('#keep-scene[data-realm=royal] canvas.board-canvas').boundingBox();
    assert(Math.abs(rect.x)<1 && Math.abs(rect.y)<1 && Math.abs(rect.width-width)<1 &&
      Math.abs(rect.height-height)<1,'royal sky must reach the four viewport edges');
    // A correctly sized WebGL surface can still be clipped by the app shell.
    const visible=await page.evaluate(()=>new Promise(resolve=>{
      const observer=new IntersectionObserver(([entry])=>{
        observer.disconnect();
        resolve([entry.intersectionRect.width,entry.intersectionRect.height]);
      });
      observer.observe(window.__ludo.S.board.canvas);
    }));
    assert(Math.abs(visible[0]-width)<1 && Math.abs(visible[1]-height)<1,
      'an ancestor is clipping the royal sky');
    // Inspect the actual WebGL framebuffer just after a render. The old floor
    // left the clear colour visible above or beside its projected edges.
    const {corners,capture}=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const b=window.__ludo.S.board;
      const scene=b.scene,previous=scene.onAfterRender;
      const timeout=setTimeout(()=>{
        scene.onAfterRender=previous;
        reject(new Error("Sky Kingdom did not draw a gameplay frame"));
      },15000);
      scene.onAfterRender=function(...args){
        previous.apply(this,args);
        if(args[2]!==b.camera)return;
        clearTimeout(timeout);
        scene.onAfterRender=previous;
        const gl=b.renderer.getContext();
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        const pixels=[];
        for(const x of [2,w-3])for(const y of [2,h-3]){
          const pixel=new Uint8Array(4);
          gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          pixels.push(Array.from(pixel));
        }
        resolve({corners:pixels,capture:b.renderer.domElement.toDataURL('image/jpeg',.93).split(',')[1]});
      };
      b.dirty=true;
    }));
    for(const line of capture.match(/.{1,3800}/g))console.log('Island-'+width+' '+line);
    assert(corners.every(([r,g,b,a])=>a>245 && r+g+b>270),
      'expected lit sky in all four corners, got '+JSON.stringify(corners));
    const stats=await page.evaluate(async ()=>{
      const T=await import('/vendor/three.module.js');
      const board=window.__ludo.S.board;
      const gl=board.renderer.getContext();
      const programs=board.renderer.info.programs;
      // A mesh can be outside a path and still hide it at a shallow angle.
      // Check the sight lines from the live camera with no changes to play.
      const props=[],blocked=[];
      const garden=board.scene.getObjectByName('Sky Kingdom / Gardens');
      const map=garden.material.userData.terrain.value;
      const relief=map.image.width===320 && map.image.height===320 &&
        map.wrapS===T.RepeatWrapping && map.wrapT===T.RepeatWrapping &&
        map.colorSpace===T.NoColorSpace && map.generateMipmaps &&
        programs.some(({program})=>{
          const ready=gl.getUniformLocation(program,'terrainReady');
          const wind=gl.getUniformLocation(program,'skyWind');
          return ready!==null && wind!==null && gl.getUniform(program,wind)[2]>0 &&
            gl.getUniform(program,ready)===1 &&
            gl.getUniformLocation(program,'terrainMap')!==null;
        });
      board.scene.traverseVisible(o=>{
        if(o.isMesh&&/^Sky Kingdom \/ (Colonnade|Diadem|Pavilion|Flagpole|Standard)$/.test(o.name))props.push(o);
      });
      const cells=[...window.Ludo.TRACK,...Object.values(window.Ludo.LANES).flat()];
      const eye=board.camera.getWorldPosition(new T.Vector3());
      const ray=new T.Raycaster();
      const samples=[[0,0],[-.36,-.36],[.36,-.36],[-.36,.36],[.36,.36]];
      for(const [x,z] of cells)for(const [dx,dz] of samples){
        const tile=garden.localToWorld(new T.Vector3(x-7+dx,.078,z-7+dz));
        ray.far=eye.distanceTo(tile);
        ray.set(eye,tile.sub(eye).normalize());
        const hits=[];
        // Decorative cloth opts out of normal game picking.
        for(const m of props)T.Mesh.prototype.raycast.call(m,ray,hits);
        if(hits.length)blocked.push([x,z,dx,dz,hits[0].object.name]);
      }
      return {cells:cells.length,props:props.length,blocked,relief,
        triangles:board.renderer.info.render.triangles,draws:board.renderer.info.render.calls,
        failed:programs.filter(p=>!gl.getProgramParameter(p.program,gl.LINK_STATUS)).length,
        palaces:board.scene.getObjectByName('Sky Kingdom / Palaces')?.count};
    });
    console.log('Sky scenery',width,stats);
    assert.equal(stats.failed,0,'all royal materials linked');
    assert(stats.relief,'expected active gusts and a repeating linear terrain texture on the GPU');
    assert.equal(stats.palaces,6);
    assert(stats.cells===72&&stats.props>=16,'expected the entire board and all four camps');
    assert.deepEqual(stats.blocked,[],'no pavilion, standard or crown obscures the five tile samples');
    if(width===1040)await checkSkyMotion(page);
    console.log('Sky Kingdom PASS',width,height,'four corners',JSON.stringify(corners));
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(id=>window.__ludo.S.board.setTheme(id),previous);
  await page.waitForFunction(id=>document.querySelector('#keep-scene').dataset.realm===id,previous);
}
async function play(browser,origin) {
  const page = await browser.newPage({ viewport: {width:390,height:844}, isMobile:true, hasTouch:true });
  page.setDefaultTimeout(30000);
  page.on('pageerror', e=>console.log('Game error',String(e).slice(0,240)));
  page.on('console', msg=>{
    if ((msg.type()==='error'||msg.type()==='warning') && !/fonts\.gstatic|GL Driver/.test(msg.text())) {
      console.log('Game console',msg.text().slice(0,235));
    }
  });
  try {
    await page.goto(origin+'/?debug=1',{waitUntil:'domcontentloaded'});
    await page.click('#k-guest');
    await page.click('#cx-stable-entry');
    await page.waitForSelector('#cx-stable .st-list button');
    await observe(page);
    const trial = () => page.evaluate(()=>window.CrownixStable.trial());
    assert.equal(await trial(),null,'opening the stable does not equip a horse');
    const portraits = page.locator('#cx-stable .st-list button');
    await portraits.nth(16).click();
    assert.equal(await trial(),'rose-dawn');
    await page.click('#cx-stable .st-next');
    assert.equal(await trial(),'azure-storm','a tap is saved before the preview finishes');
    await page.click('#cx-stable .st-remove');
    assert.equal(await trial(),null);
    await portraits.nth(17).click();
    await page.waitForSelector('#cx-stable .st-load',{state:'hidden'});
    await page.waitForFunction(()=>window.mountFrames.stable?.Pony_Body === 'preview');
    assert.equal(await trial(),'azure-storm');
    await interact(page);
    assert.equal(await trial(),'azure-storm');
    assert.equal(await page.evaluate(()=>window.mountFrames.stable.Knight_Body_1),undefined);
    await page.click('#cx-stable .st-close');
    await page.waitForSelector('#cx-stable',{state:'detached'});
    assert.equal(await trial(),'azure-storm','back must preserve the last selection');
    await page.click('#cx-stable-entry');
    await page.waitForSelector('#cx-stable .st-list button:nth-child(18)[data-used]');
    await page.click('#cx-stable .st-equip');
    await page.waitForSelector('#cx-stable',{state:'detached'});
    assert.equal(await trial(),'azure-storm','confirming again must never unequip');
    for (const mode of ['Classic','Battle']) {
      if (mode === 'Classic') {
        await page.click('#cx-hit-btn_classic');
        await page.click('#mode-local');
        await page.click('#btn-local-go');
      } else {
        // The isolated guest now selects the same realm via the saved
        // profile, exercising Battle's startup path as well as Classic's swap.
        await page.evaluate(()=>{
          const profile=JSON.parse(localStorage.getItem('ludo.profile')||'{}');
          profile.style={...profile.style,theme:'royal'};
          localStorage.setItem('ludo.profile',JSON.stringify(profile));
        });
        await page.goto(origin+'/battle.html',{waitUntil:'domcontentloaded'});
        assert.equal(await trial(),'azure-storm','persist across pages');
        await observe(page);
        await page.click('#ab-local');
        await page.click('#local-start');
      }
      console.log('Entering',mode);
      await page.waitForFunction(()=>[0,1,2,3].every(i=>{
        const frame=window.mountFrames['red'+i];
        return frame?.Pony_Body==='azure-storm' && frame.Knight_Body_1==='azure-storm';
      }),null,{timeout:45000});
      const seats=await page.evaluate(()=>Object.keys(window.mountFrames).filter(k=>k!=='stable').sort());
      assert.deepEqual(seats,['red0','red1','red2','red3'],'other seats retain their own cosmetics');
      const canvas=page.locator('canvas.board-canvas').first();
      const bounds=await canvas.boundingBox();
      assert(bounds?.width>200 && bounds.height>200,'visible mobile map');
      if (await page.isVisible('#btn-pass-go')) await page.click('#btn-pass-go');
      await page.waitForSelector('#pass-gate',{state:'hidden'});
      console.log('Stable WebGL PASS',mode,await trial(),seats.join(','));
      if(mode==='Classic')await skyKingdom(page);
      else await page.waitForSelector('#keep-scene[data-realm=royal] canvas.board-canvas');
    }
  } catch (err) {
    await report(page).catch(()=>{});
    throw err;
  } finally {
    await page.close();
  }
}
async function run() {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'crownix-stable-'));
  const portProbe=net.createServer().listen(0,'127.0.0.1');
  await once(portProbe,'listening');
  const {port}=portProbe.address();
  await new Promise(resolve=>portProbe.close(resolve));
  let browser;
  const child=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),
    env:{PATH:process.env.PATH,PORT:String(port),LUDO_SHOP_DIR:dir,ROYAL_MEMORY:'1'},
    stdio:['ignore','pipe','inherit']});
  try {
    await once(child.stdout,'data');
    const executablePath=process.env.CHROME_PATH || ['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
    browser=await chromium.launch({executablePath,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    await play(browser,'http://127.0.0.1:'+port);
  } finally {
    await browser?.close();
    child.kill();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
if (!process.argv.includes('--matrix') || (process.env.GITHUB_ACTIONS && process.versions.node.startsWith('24.'))) {
  run().catch(err=>{console.error(err);process.exitCode=1;});
}
