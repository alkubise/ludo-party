// Four Kingdoms Island — local presentation only. Ludo rules remain authoritative.
import * as T from '/vendor/three.module.js';
import {GLTFLoader} from '/vendor/GLTFLoader-187.js';
export const ID='four-kingdoms';
export const FILE='/assets/models/royal-island-mobile-v2.glb';
export const PREF='crownix.map.fourKingdoms';
const C={red:0xe34b41,green:0x60a85b,blue:0x368ed2,yellow:0xf4c64f};
const STONE={neutral:[470,900,550,980],red:[985,473,1064,551],green:[470,986,550,1064],blue:[1412,986,1490,1064],yellow:[985,1412,1064,1490]};
const xyKey=(x,z)=>x+','+z;
const fail=(condition,message)=>{if(!condition)throw new Error('Four Kingdoms: '+message);};
const choose=(values,v)=>{let i=0;while(i<values.length-2&&v>values[i+1])i++;return i;};
function mapper(values,v){
  const i=choose(values,v), span=values[i+1]-values[i];
  return [i-7+(v-values[i])/span,1/span];
}
function yy(y){return y<.60?[y-.5465,1]:y<=.74?[.0535+(y-.60)*(.0215/.14),.0215/.14]:[.075+y-.74,1];}
function metadata(model,L){
  fail(L&&L.TRACK?.length===52&&L.COLORS?.length===4&&L.coord&&L.SAFE?.has,'incompatible Ludo API');
  const map=new Map();model.traverse(n=>map.set(n.name,n));
  const nodes=[...map.values()].filter(n=>/^(cell_\d+|lane_(red|green|blue|yellow)_\d+)$/.test(n.name));
  fail(nodes.length===72,'expected 72 path anchors');
  const axis=k=>[...new Set(nodes.map(n=>+n.position[k].toFixed(4)))].sort((a,b)=>a-b);
  const xs=axis('x'),zs=axis('z');fail(xs.length===15&&zs.length===15,'not a 15×15 grid');
  const yard={};for(const c of L.COLORS){
    const n=map.get('yard_'+c+'_2');fail(n,'missing yard '+c);
    yard[c]=[Math.sign(mapper(xs,n.position.x)[0]),Math.sign(mapper(zs,n.position.z)[0])];
  }
  const candidates=[];
  for(const sw of [false,true])for(const a of [-1,1])for(const b of [-1,1]){
    const orient=(x,z)=>sw?[a*z,b*x]:[a*x,b*z];
    if(L.COLORS.every(c=>{const p=orient(...yard[c]),o=L.BASE_ORIGIN[c];return p[0]===Math.sign(o[0]+3-7.5)&&p[1]===Math.sign(o[1]+3-7.5);}))candidates.push({sw,a,b,orient});
  }
  fail(candidates.length===1,'cannot align kingdom colors');
  const o=candidates[0], source=new Set(), lanes=new Set();
  for(const n of nodes){
    const p=o.orient(mapper(xs,n.position.x)[0],mapper(zs,n.position.z)[0]).map(Math.round);
    (n.name.startsWith('cell_')?source:lanes).add(xyKey(...p));
  }
  const key=c=>xyKey(c[0]-7,c[1]-7);
  fail(source.size===52&&L.TRACK.every(c=>source.has(key(c))),'route coordinates do not match');
  fail(lanes.size===20&&L.COLORS.flatMap(c=>L.LANES[c]).length===20&&L.COLORS.every(c=>L.LANES[c].every(p=>lanes.has(key(p)))),'home lanes do not match');
  return {map,xs,zs,o};
}
function warp(model,xs,zs){
  const seen=new Set(),v=new T.Vector3(), w=new T.Vector3();
  model.traverse(n=>{
    if(!n.isMesh)return;
    const g=n.geometry;if(seen.has(g))return;seen.add(g);
    const p=g.attributes.position, nor=g.attributes.normal, tan=g.attributes.tangent;
    const pm=g.morphAttributes.position||[],nm=g.morphAttributes.normal||[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=mapper(xs,x),b=yy(y),c=mapper(zs,z);
      for(const m of pm){
        if(g.morphTargetsRelative)m.setXYZ(i,mapper(xs,x+m.getX(i))[0]-a[0],yy(y+m.getY(i))[0]-b[0],mapper(zs,z+m.getZ(i))[0]-c[0]);
        else m.setXYZ(i,mapper(xs,m.getX(i))[0],yy(m.getY(i))[0],mapper(zs,m.getZ(i))[0]);
      }
      if(nor){
        const nx=nor.getX(i),ny=nor.getY(i),nz=nor.getZ(i);
        v.set(nx/a[1],ny/b[1],nz/c[1]).normalize();
        for(const m of nm){
          if(g.morphTargetsRelative)w.set((nx+m.getX(i))/a[1],(ny+m.getY(i))/b[1],(nz+m.getZ(i))/c[1]).normalize().sub(v);
          else w.set(m.getX(i)/a[1],m.getY(i)/b[1],m.getZ(i)/c[1]).normalize();
          m.setXYZ(i,w.x,w.y,w.z);
        }
        nor.setXYZ(i,v.x,v.y,v.z);
        if(tan){w.set(tan.getX(i)*a[1],tan.getY(i)*b[1],tan.getZ(i)*c[1]);w.addScaledVector(v,-w.dot(v)).normalize();tan.setXYZW(i,w.x,w.y,w.z,tan.getW(i));}
      }
      p.setXYZ(i,a[0],b[0],c[0]);
    }
    [p,nor,tan,...pm,...nm].filter(Boolean).forEach(a=>a.needsUpdate=true);
    g.computeBoundingBox();g.computeBoundingSphere();
    n.castShadow=false;n.receiveShadow=n.name!=='water';
  });
}
/* CX_ISLAND_SCALE_V1 */
const ISLAND_SCALE = 1.202971392; /* CX_SCALE_REDUCTION_8_PERCENT */

/* CX_GEOMETRY_V3 */
function validateIslandGeometry(model) {
  const allowed = new Set([
    'rocks', 'island', 'track',
    'walls', 'towers', 'houses',
    'temples', 'huts', 'trees', 'palms'
  ]);

  const protectedGeometry = new Set();
  const processed = new Set();

  const report = {
    meshes: 0,
    vertices: 0,
    invalidPositions: 0,
    repairedNormals: 0,
    normalizedNormals: 0,
    skipped: 0
  };

  model.traverse(n => {
    if (n.isMesh && !allowed.has(n.name)) {
      protectedGeometry.add(n.geometry);
    }
  });

  model.traverse(n => {
    if (!n.isMesh || !allowed.has(n.name)) return;

    const g = n.geometry;

    if (processed.has(g)) return;
    processed.add(g);

    if (protectedGeometry.has(g) ||
        n.isSkinnedMesh ||
        Object.values(g.morphAttributes)
          .some(a => a.length > 0)) {
      report.skipped++;
      return;
    }

    const p = g.attributes.position;
    if (!p) return;

    report.meshes++;
    report.vertices += p.count;

    for (let i = 0; i < p.count; i++) {
      if (![p.getX(i), p.getY(i), p.getZ(i)]
          .every(Number.isFinite)) {
        report.invalidPositions++;
      }
    }

    if (report.invalidPositions) return;

    let normal = g.attributes.normal;

    if (!normal) {
      g.computeVertexNormals();
      report.repairedNormals += p.count;
      return;
    }

    const invalid = [];
    const v = new T.Vector3();

    for (let i = 0; i < normal.count; i++) {
      v.fromBufferAttribute(normal, i);

      const length = v.length();

      if (!Number.isFinite(length) ||
          length < 0.000001) {
        invalid.push(i);
        continue;
      }

      if (Math.abs(length - 1) > 0.001) {
        v.normalize();
        normal.setXYZ(i, v.x, v.y, v.z);
        report.normalizedNormals++;
      }
    }

    if (invalid.length) {
      const reference = g.clone();

      try {
        reference.deleteAttribute('normal');
        reference.computeVertexNormals();

        const repaired = reference.attributes.normal;

        for (const i of invalid) {
          v.fromBufferAttribute(repaired, i);

          if (Number.isFinite(v.length()) &&
              v.lengthSq() > 0.000001) {
            v.normalize();
            normal.setXYZ(i, v.x, v.y, v.z);
            report.repairedNormals++;
          }
        }
      } finally {
        reference.dispose();
      }
    }

    normal.needsUpdate = true;
    g.computeBoundingBox();
    g.computeBoundingSphere();
  });

  console.info('[CROWNIX] Geometry V3', report);
  return report;
}
function scaleIslandArtwork(model, map) {
  const allowed = [
    'rocks', 'island', 'track',
    'walls', 'towers', 'houses',
    'temples', 'huts', 'trees', 'palms'
  ];

  const protectedNodes = [
    map.get('water'),
    map.get('foam')
  ].filter(Boolean);

  const protectedMatrices = protectedNodes.map(n => {
    n.updateMatrix();
    return n.matrix.elements.slice();
  });

  for (const name of allowed) {
    const node = map.get(name);
    fail(node, 'missing island object: ' + name);

    node.position.multiplyScalar(ISLAND_SCALE);
    node.scale.multiplyScalar(ISLAND_SCALE);
    node.updateMatrix();
  }

  protectedNodes.forEach((n, i) => {
    n.updateMatrix();
    fail(
      n.matrix.elements.every(
        (v, j) => v === protectedMatrices[i][j]
      ),
      'marine geometry changed'
    );
  });

  model.updateMatrixWorld(true);
}
/* CX_ISLAND_QUALITY_V1 */
function improveIslandTextures(model, renderer) {
  const protectedTextures = new Set();
  const processed = new Set();

  model.traverse(n => {
    if (!n.isMesh || !/^(water|foam)/i.test(n.name)) return;

    for (const m of [].concat(n.material || [])) {
      for (const value of Object.values(m)) {
        if (value?.isTexture) protectedTextures.add(value);
      }
    }
  });

  const limit = Math.min(
    16,
    renderer.capabilities.getMaxAnisotropy()
  );

  model.traverse(n => {
    if (!n.isMesh || /^(water|foam)/i.test(n.name)) return;

    for (const m of [].concat(n.material || [])) {
      for (const key of [
        'map', 'normalMap', 'roughnessMap',
        'metalnessMap', 'aoMap'
      ]) {
        const tex = m[key];

        if (!tex?.isTexture ||
            tex.isCompressedTexture ||
            protectedTextures.has(tex) ||
            processed.has(tex)) continue;

        processed.add(tex);

        tex.anisotropy = limit;
        tex.minFilter = T.LinearMipmapLinearFilter;
        tex.magFilter = T.LinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
      }
    }
  });

  console.info('[CROWNIX] Island quality V1', {
    anisotropy: limit,
    textures: processed.size,
    protectedTextures: protectedTextures.size
  });
}
function renderGrid(root,L,atlas){
  const geometry=new Map(),mats=new Map(),tileSlots=new Map(),slabSlots=[];
  // Native-resolution atlas regions, not re-encoded or rasterized.
  const tile=new T.MeshStandardMaterial({
    map:atlas,
    roughness:.84,
    metalness:.01,
    side:T.DoubleSide,
    polygonOffset:true,
    polygonOffsetFactor:-1,
    polygonOffsetUnits:-1
  });
  const edge=new T.MeshStandardMaterial({color:0x665745,roughness:.91});
  const gold=new T.MeshStandardMaterial({color:0xffe4a0,roughness:.54,metalness:.22});
  const dark=new T.MeshStandardMaterial({color:0x5a4630,roughness:.91});
  const slab=new T.BoxGeometry(.994,.075,.994);
  function ground(x,z,key){
    let geo=geometry.get(key);
    if(!geo){
      const [u0,v0,u1,v1]=STONE[key].map(x=>x/2048);
      geo=new T.PlaneGeometry(.994,.994);geo.rotateX(-Math.PI/2);
      const uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,u0+uv.getX(i)*(u1-u0),v1-uv.getY(i)*(v1-v0));
      geometry.set(key,geo);
    }
    if(!tileSlots.has(key))tileSlots.set(key,[]);
    tileSlots.get(key).push([x,.079,z]);slabSlots.push([x,.026,z]);
  }
  function shape(points){
    const s=new T.Shape();points.forEach(([x,z],i)=>i?s.lineTo(x,z):s.moveTo(x,z));s.closePath();
    const g=new T.ShapeGeometry(s);g.rotateX(-Math.PI/2);return g;
  }
  const arrow=shape([[-.25,-.16],[.02,-.16],[.02,-.28],[.32,0],[.02,.28],[.02,.16],[-.25,.16]]);
  const star=shape(Array.from({length:10},(_,i)=>{const a=i*Math.PI/5+Math.PI/2,r=i%2?.14:.30;return [r*Math.cos(a),r*Math.sin(a)];}));
  const starBack=star.clone();starBack.scale(1.12,1,1.12);
  function marker(geo,mat,x,z,y,angle=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=angle;root.add(m);return m;}
  L.TRACK.forEach((p,i)=>{
    const c=L.COLORS.find(c=>L.START[c]===i),x=p[0]-7,z=p[1]-7;
    ground(x,z,c||'neutral');
    if(c){
      const next=L.TRACK[(i+1)%L.TRACK.length],ang=Math.atan2(-(next[1]-p[1]),next[0]-p[0]);
      marker(arrow,gold,x,z,.086,ang);
    }
    if(L.SAFE.has(i)&&!c){marker(starBack,dark,x,z,.082);marker(star,gold,x,z,.086);}
  });
  for(const c of L.COLORS){
    const lane=L.LANES[c];
    lane.forEach(p=>ground(p[0]-7,p[1]-7,c));
    const col=new T.MeshStandardMaterial({color:C[c],roughness:.76,metalness:.06});mats.set(c,col);
    const body=new T.CylinderGeometry(.48,.52,.095,40);
    const rim=new T.TorusGeometry(.46,.028,6,40);rim.rotateX(-Math.PI/2);
    for(let i=0;i<4;i++){
      const p=L.coord(c,-1,i);fail(p?.length===2&&p.every(Number.isFinite),'bad yard position');
      const m=new T.Mesh(body,col);m.position.set(p[0]-7.5,.006,p[1]-7.5);m.receiveShadow=true;root.add(m);
      const r=new T.Mesh(rim,gold);r.position.set(m.position.x,.051,m.position.z);root.add(r);
    }
    // Finish positions come from the rules, not from the artwork.
    const f=L.coord(c,L.FINISH,0);fail(f?.length===2&&f.every(Number.isFinite),'bad finish position');
    const fRing=new T.TorusGeometry(.32,.022,6,32);fRing.rotateX(-Math.PI/2);
    marker(fRing,col,f[0]-7.5,f[1]-7.5,.082);
  }
  // One set of instanced stone tiles, not 144 separate draw calls.
  function instances(geo,mat,slots){
    const m=new T.InstancedMesh(geo,mat,slots.length),mx=new T.Matrix4();
    slots.forEach(([x,y,z],i)=>m.setMatrixAt(i,mx.makeTranslation(x,y,z)));
    m.instanceMatrix.needsUpdate=true;m.receiveShadow=true;m.computeBoundingSphere();root.add(m);
  }
  for(const [key,slots] of tileSlots)instances(geometry.get(key),tile,slots);
  instances(slab,edge,slabSlots);
  // Four flat finish inlays in the actual direction of each home lane.
  // The decorative fountain remains a shallow, non-blocking center accent.
  const center=new T.Mesh(new T.BoxGeometry(2.98,.10,2.98),edge);
  center.position.y=.011;root.add(center);
  for(const c of L.COLORS){
    const last=L.LANES[c][L.LANES[c].length-1],dx=Math.sign(last[0]-7),dz=Math.sign(last[1]-7);
    const points=[[-1.47,-1.47],[1.47,-1.47],[0,0]].map(([x,z])=>[-dz*x-dx*z,dx*x-dz*z]);
    const [u0,v0,u1,v1]=STONE[c].map(x=>x/2048);
    const g=new T.BufferGeometry();
    // Three vertices ordered so the upward face is front-facing.
    g.setAttribute('position',new T.Float32BufferAttribute(points.slice().reverse().flatMap(([x,z])=>[x,0,z]),3));
    g.setAttribute('uv',new T.Float32BufferAttribute([(u0+u1)/2,v1,u1,v0,u0,v0],2));
    g.computeVertexNormals();const m=new T.Mesh(g,tile);m.position.y=.079;m.receiveShadow=true;root.add(m);
  }
  const waterInlay=new T.Mesh(new T.CircleGeometry(.24,32),new T.MeshStandardMaterial({color:0x49cbd9,metalness:.08,roughness:.23,side:T.DoubleSide}));
  waterInlay.rotation.x=-Math.PI/2;waterInlay.position.y=.084;root.add(waterInlay);
  const centerRim=new T.TorusGeometry(.265,.018,8,40);centerRim.rotateX(-Math.PI/2);marker(centerRim,gold,0,0,.088);
  // Exact 52 + 20 visible, engine-aligned cells. Original art remains below.
  return 72;
}
function disposeTree(root){
  const geo=new Set(),mat=new Set(),tex=new Set(),img=new Set();
  root.traverse(n=>{
    if(n.geometry)geo.add(n.geometry);
    for(const m of [].concat(n.material||[])){mat.add(m);for(const v of Object.values(m))if(v?.isTexture)tex.add(v);}
  });
  root.removeFromParent();geo.forEach(g=>g.dispose());mat.forEach(m=>m.dispose());
  tex.forEach(t=>{if(t.image?.close)img.add(t.image);t.dispose();});img.forEach(b=>b.close());
}
/* CX_ISLAND_AA_V2 */
function createIslandAA(b) {
  const r = b.renderer;
  let target = null;
  let disabled = false;

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(
    -1, 1, 1, -1, 0, 1
  );

  const material = new T.ShaderMaterial({
    uniforms: {
      image: { value: null }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D image;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(image, vUv);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false
  });

  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    material
  );

  quad.frustumCulled = false;
  scene.add(quad);

  return {
    render(cam) {
      if (disabled) return r.render(b.scene, cam);

      const previous = r.getRenderTarget();

      try {
        const gl = r.getContext();

        const samples = Math.min(
          b.low ? 2 : 4,
          gl.getParameter(gl.MAX_SAMPLES) || 0
        );

        if (true || samples < 2 ||
            !gl.getExtension('EXT_color_buffer_float')) {
          disabled = true;
          return r.render(b.scene, cam);
        }

        const size = r.getDrawingBufferSize(
          new T.Vector2()
        );

        if (!target) {
          target = new T.WebGLRenderTarget(
            size.x, size.y, {
              type: T.HalfFloatType,
              samples,
              depthBuffer: true,
              stencilBuffer: false
            }
          );

          console.info('[CROWNIX] Island AA V2', {
            samples,
            width: size.x,
            height: size.y
          });
        }

        if (target.width !== size.x ||
            target.height !== size.y) {
          target.setSize(size.x, size.y);
        }

        r.setRenderTarget(target);
        r.render(b.scene, cam);

        material.uniforms.image.value = target.texture;

        r.setRenderTarget(previous);
        r.render(scene, camera);

      } catch (error) {
        disabled = true;
        console.warn('[CROWNIX] AA fallback', error);
        r.setRenderTarget(previous);
        r.render(b.scene, cam);
      } finally {
        r.setRenderTarget(previous);
      }
    },

    dispose() {
      target?.dispose();
      target = null;
      quad.geometry.dispose();
      material.dispose();
    }
  };
}
/* CX_SHADOW_V4 */
function createIslandShadowQuality(b) {
  const saved = new Map();

  function update(light, width, height, radius) {
    const s = light.shadow;

    s.map?.dispose();
    s.mapPass?.dispose();

    s.map = null;
    s.mapPass = null;

    s.mapSize.set(width, height);
    s.radius = radius;
    s.needsUpdate = true;

    b.renderer.shadowMap.needsUpdate = true;
    b.dirty = true;
  }

  return {
    activate() {
                document.body.classList.add('cx-landscape-map');
                if (!document.getElementById('cx-landscape-style')) {
                    const st = document.createElement('style');
                    st.id = 'cx-landscape-style';
                    st.textContent = `
                        body.cx-landscape-map #keep-scene,
                        body.cx-landscape-map #keep-scene[data-realm],
                        body.cx-landscape-map #keep-frame,
                        body.cx-landscape-map #screen-game .arena {
                            width: 100vw !important;
                            max-width: 100vw !important;
                            height: 100dvh !important;
                            max-height: 100dvh !important;
                            aspect-ratio: auto !important;
                        }
                        body.cx-landscape-map #keep-scene > canvas {
                            width: 100vw !important;
                            height: 100dvh !important;
                        }
                    `;
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.camera) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 150);
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.renderer?.domElement) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 120);
                    document.head.appendChild(st);
                }
                try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
                if (!window._cxMapCtrlAttached && b?.renderer?.domElement) {
                    window._cxMapCtrlAttached = true;
                    const el = b.renderer.domElement;
                    let dragging = false, lx = 0, ly = 0;
                    el.addEventListener('pointerdown', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        dragging = true; lx = e.clientX; ly = e.clientY;
                    });
                    window.addEventListener('pointermove', e => {
                        if (!dragging || !document.body.classList.contains('cx-landscape-map')) return;
                        const dx = e.clientX - lx, dy = e.clientY - ly;
                        lx = e.clientX; ly = e.clientY;
                        _cxCam.yaw -= dx * 0.006;
                        _cxCam.pitch = Math.max(0.45, Math.min(1.42, _cxCam.pitch + dy * 0.006));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    });
                    window.addEventListener('pointerup', () => { dragging = false; });
                    el.addEventListener('wheel', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        _cxCam.zoom = Math.max(0.72, Math.min(1.55, _cxCam.zoom + (e.deltaY > 0 ? 0.08 : -0.08)));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    }, { passive: true });
                }
      if (saved.size || b.low ||
          !b.renderer.shadowMap.enabled) return;

      if (b.renderer.capabilities.maxTextureSize < 2048)
        return;

      b.scene.traverse(light => {
        if (!light.isDirectionalLight ||
            !light.castShadow ||
            !light.shadow) return;

        const s = light.shadow;

        if (s.mapSize.x !== 1024 ||
            s.mapSize.y !== 1024) return;

        saved.set(light, {
          width: s.mapSize.x,
          height: s.mapSize.y,
          radius: s.radius
        });

        update(light, 2048, 2048, s.radius * 2);
      });

      console.info('[CROWNIX] Shadow V4', {
        upgradedLights: saved.size,
        resolution: saved.size ? 2048 : 'original'
      });
    },

    deactivate() {
                document.body.classList.add('cx-landscape-map');
                if (!document.getElementById('cx-landscape-style')) {
                    const st = document.createElement('style');
                    st.id = 'cx-landscape-style';
                    st.textContent = `
                        body.cx-landscape-map #keep-scene,
                        body.cx-landscape-map #keep-scene[data-realm],
                        body.cx-landscape-map #keep-frame,
                        body.cx-landscape-map #screen-game .arena {
                            width: 100vw !important;
                            max-width: 100vw !important;
                            height: 100dvh !important;
                            max-height: 100dvh !important;
                            aspect-ratio: auto !important;
                        }
                        body.cx-landscape-map #keep-scene > canvas {
                            width: 100vw !important;
                            height: 100dvh !important;
                        }
                    `;
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.camera) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 150);
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.renderer?.domElement) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 120);
                    document.head.appendChild(st);
                }
                try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
                if (!window._cxMapCtrlAttached && b?.renderer?.domElement) {
                    window._cxMapCtrlAttached = true;
                    const el = b.renderer.domElement;
                    let dragging = false, lx = 0, ly = 0;
                    el.addEventListener('pointerdown', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        dragging = true; lx = e.clientX; ly = e.clientY;
                    });
                    window.addEventListener('pointermove', e => {
                        if (!dragging || !document.body.classList.contains('cx-landscape-map')) return;
                        const dx = e.clientX - lx, dy = e.clientY - ly;
                        lx = e.clientX; ly = e.clientY;
                        _cxCam.yaw -= dx * 0.006;
                        _cxCam.pitch = Math.max(0.45, Math.min(1.42, _cxCam.pitch + dy * 0.006));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    });
                    window.addEventListener('pointerup', () => { dragging = false; });
                    el.addEventListener('wheel', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        _cxCam.zoom = Math.max(0.72, Math.min(1.55, _cxCam.zoom + (e.deltaY > 0 ? 0.08 : -0.08)));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    }, { passive: true });
                }
      for (const [light, old] of saved) {
        update(
          light,
          old.width,
          old.height,
          old.radius
        );
      }

      saved.clear();
    }
  };
}
/* CX_CINEMATIC_V5 */
function createRoyalCinematicLighting(b) {
  const saved = new Map();
  let active = false;

  const palette = {
    sun: 0xffe1ac,
    sky: 0xc3dceb,
    ground: 0x526785,
    fill: 0xfff3dd,
    rim: 0xffbc65,
    cool: 0xa7d5ff
  };

  function remember(light) {
    if (saved.has(light)) return;

    saved.set(light, {
      color: light.color.clone(),
      intensity: light.intensity,
      groundColor: light.groundColor?.clone()
    });
  }

  return {
    activate() {
                document.body.classList.add('cx-landscape-map');
                if (!document.getElementById('cx-landscape-style')) {
                    const st = document.createElement('style');
                    st.id = 'cx-landscape-style';
                    st.textContent = `
                        body.cx-landscape-map #keep-scene,
                        body.cx-landscape-map #keep-scene[data-realm],
                        body.cx-landscape-map #keep-frame,
                        body.cx-landscape-map #screen-game .arena {
                            width: 100vw !important;
                            max-width: 100vw !important;
                            height: 100dvh !important;
                            max-height: 100dvh !important;
                            aspect-ratio: auto !important;
                        }
                        body.cx-landscape-map #keep-scene > canvas {
                            width: 100vw !important;
                            height: 100dvh !important;
                        }
                    `;
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.camera) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 150);
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.renderer?.domElement) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 120);
                    document.head.appendChild(st);
                }
                try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
                if (!window._cxMapCtrlAttached && b?.renderer?.domElement) {
                    window._cxMapCtrlAttached = true;
                    const el = b.renderer.domElement;
                    let dragging = false, lx = 0, ly = 0;
                    el.addEventListener('pointerdown', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        dragging = true; lx = e.clientX; ly = e.clientY;
                    });
                    window.addEventListener('pointermove', e => {
                        if (!dragging || !document.body.classList.contains('cx-landscape-map')) return;
                        const dx = e.clientX - lx, dy = e.clientY - ly;
                        lx = e.clientX; ly = e.clientY;
                        _cxCam.yaw -= dx * 0.006;
                        _cxCam.pitch = Math.max(0.45, Math.min(1.42, _cxCam.pitch + dy * 0.006));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    });
                    window.addEventListener('pointerup', () => { dragging = false; });
                    el.addEventListener('wheel', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        _cxCam.zoom = Math.max(0.72, Math.min(1.55, _cxCam.zoom + (e.deltaY > 0 ? 0.08 : -0.08)));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    }, { passive: true });
                }
      if (active) return;
      active = true;

      let count = 0;

      b.scene.traverse(light => {
        if (!light.isLight) return;

        if (light.isHemisphereLight) {
          remember(light);

          light.color.setHex(palette.sky);
          light.groundColor.setHex(palette.ground);
          light.intensity = 0.72;

          count++;
          return;
        }

        if (light.isDirectionalLight) {
          remember(light);

          const isKey =
            light.position.y > 15 &&
            light.intensity > 2;

          if (isKey) {
            light.color.setHex(palette.sun);
            light.intensity = 2.85;
          } else {
            light.color.setHex(palette.fill);
            light.intensity = 0.95;
          }

          count++;
          return;
        }

        if (light.isPointLight) {
          if (light === b.rim) {
            remember(light);
            light.color.setHex(palette.rim);
            light.intensity = 28;
            count++;
          } else if (
            light.position.x === 11 &&
            light.position.y === 9 &&
            light.position.z === -10
          ) {
            remember(light);
            light.color.setHex(palette.cool);
            light.intensity = 16;
            count++;
          }
        }
      });

      b.dirty = true;

      console.info('[CROWNIX] Cinematic V5', {
        profile: 'Royal Golden Fantasy',
        adjustedLights: count,
        addedLights: 0,
        lowQuality: b.low
      });
    },

    deactivate() {
                document.body.classList.add('cx-landscape-map');
                if (!document.getElementById('cx-landscape-style')) {
                    const st = document.createElement('style');
                    st.id = 'cx-landscape-style';
                    st.textContent = `
                        body.cx-landscape-map #keep-scene,
                        body.cx-landscape-map #keep-scene[data-realm],
                        body.cx-landscape-map #keep-frame,
                        body.cx-landscape-map #screen-game .arena {
                            width: 100vw !important;
                            max-width: 100vw !important;
                            height: 100dvh !important;
                            max-height: 100dvh !important;
                            aspect-ratio: auto !important;
                        }
                        body.cx-landscape-map #keep-scene > canvas {
                            width: 100vw !important;
                            height: 100dvh !important;
                        }
                    `;
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.camera) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 150);
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.renderer?.domElement) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 120);
                    document.head.appendChild(st);
                }
                try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
                if (!window._cxMapCtrlAttached && b?.renderer?.domElement) {
                    window._cxMapCtrlAttached = true;
                    const el = b.renderer.domElement;
                    let dragging = false, lx = 0, ly = 0;
                    el.addEventListener('pointerdown', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        dragging = true; lx = e.clientX; ly = e.clientY;
                    });
                    window.addEventListener('pointermove', e => {
                        if (!dragging || !document.body.classList.contains('cx-landscape-map')) return;
                        const dx = e.clientX - lx, dy = e.clientY - ly;
                        lx = e.clientX; ly = e.clientY;
                        _cxCam.yaw -= dx * 0.006;
                        _cxCam.pitch = Math.max(0.45, Math.min(1.42, _cxCam.pitch + dy * 0.006));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    });
                    window.addEventListener('pointerup', () => { dragging = false; });
                    el.addEventListener('wheel', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        _cxCam.zoom = Math.max(0.72, Math.min(1.55, _cxCam.zoom + (e.deltaY > 0 ? 0.08 : -0.08)));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    }, { passive: true });
                }
      if (!active) return;

      for (const [light, old] of saved) {
        light.color.copy(old.color);
        light.intensity = old.intensity;

        if (old.groundColor && light.groundColor) {
          light.groundColor.copy(old.groundColor);
        }
      }

      saved.clear();
      active = false;
      b.dirty = true;
    }
  };
}

/* CX_AO_V66 */
async function installIslandAO(model, renderer) {
    const base = '/assets/maps/four-kingdoms-ao-20261226-210946';

    const strengths = {
        rocks: 0.85,
        island: 0.75,
        walls: 0.65,
        towers: 0.65,
        houses: 0.70,
        temples: 0.80,
        huts: 0.80
    };

    const prepared = [];
    const resources = [];

    const key = (p, u) =>
        [...p, ...u].map(v => Math.round(v * 10000)).join(',');

    try {
        const response = await fetch(base + '/uv.json');

        if (!response.ok) {
            throw new Error('AO UV data unavailable');
        }

        const records = await response.json();
        const meshes = new Map();

        model.updateMatrixWorld(true);

        model.traverse(n => {
            if (n.isMesh) meshes.set(n.name, n);
        });

        for (const record of records) {
            const mesh = meshes.get(record.name);

            if (!mesh || !mesh.geometry) {
                throw new Error('Missing AO mesh: ' + record.name);
            }

            const g = mesh.geometry;
            const position = g.attributes.position;
            const uv = g.attributes.uv;

            if (!position || !uv || g.attributes.uv1) {
                throw new Error('Unexpected AO geometry: ' + record.name);
            }

            if (Array.isArray(mesh.material)) {
                throw new Error('Multiple materials: ' + record.name);
            }

            const lookup = new Map();

            for (const triangle of record.triangles) {
                const keys = triangle.map(c =>
                    key(c.position, c.uv0)
                );

                const signature = keys.slice().sort().join('|');

                if (!lookup.has(signature)) {
                    lookup.set(signature, []);
                }

                lookup.get(signature).push(triangle);
            }

            const count = g.index ? g.index.count : position.count;

            if (count !== record.triangles.length * 3) {
                throw new Error('Triangle count mismatch: ' + record.name);
            }

            const values = new Float32Array(position.count * 2);
            const assigned = new Uint8Array(position.count);

            const vector = new T.Vector3();

            for (let i = 0; i < count; i += 3) {
                const indices = [];
                const keys = [];

                for (let j = 0; j < 3; j++) {
                    const index = g.index ?
                        g.index.getX(i + j) : i + j;

                    indices.push(index);

                    vector.fromBufferAttribute(position, index);
                    vector.applyMatrix4(mesh.matrixWorld);

                    keys.push(key(
                        [vector.x, vector.y, vector.z],
                        [uv.getX(index), uv.getY(index)]
                    ));
                }

                const signature = keys.slice().sort().join('|');
                const candidates = lookup.get(signature);

                if (!candidates || candidates.length !== 1) {
                    throw new Error(
                        'Ambiguous or missing triangle: ' + record.name
                    );
                }

                const triangle = candidates.pop();

                for (let j = 0; j < 3; j++) {
                    const index = indices[j];

                    const matches = triangle.filter(c =>
                        key(c.position, c.uv0) === keys[j]
                    );

                    if (matches.length !== 1) {
                        throw new Error('Ambiguous corner: ' + record.name);
                    }

                    const [u, v] = matches[0].uv1;

                    if (!Number.isFinite(u) || !Number.isFinite(v)) {
                        throw new Error('Invalid AO UV');
                    }

                    if (assigned[index] &&
                        (Math.abs(values[index * 2] - u) > 0.0001 ||
                         Math.abs(values[index * 2 + 1] - v) > 0.0001)) {
                        throw new Error('UV seam conflict: ' + record.name);
                    }

                    values[index * 2] = u;
                    values[index * 2 + 1] = v;
                    assigned[index] = 1;
                }
            }

            if (assigned.some(v => v === 0)) {
                throw new Error('Unmatched vertices: ' + record.name);
            }

            prepared.push({
                mesh,
                values,
                name: record.name
            });

            console.info('[CROWNIX] AO UV matched', {
                mesh: record.name,
                vertices: position.count,
                triangles: count / 3
            });
        }

        if (prepared.length !== 7) {
            throw new Error('Incomplete AO matching');
        }

        const loader = new T.TextureLoader();

        for (const item of prepared) {
            const texture = await loader.loadAsync(
                base + '/AO_' + item.name + '.png'
            );

            resources.push(texture);

            texture.flipY = false;
            texture.colorSpace = T.NoColorSpace;
            texture.channel = 1;
            texture.generateMipmaps = true;
            texture.minFilter = T.LinearMipmapLinearFilter;
            texture.magFilter = T.LinearFilter;
            texture.anisotropy = Math.min(
                8,
                renderer.capabilities.getMaxAnisotropy()
            );

            texture.needsUpdate = true;

            item.texture = texture;
            item.material = item.mesh.material.clone();

            resources.push(item.material);

            item.material.aoMap = texture;
            item.material.aoMapIntensity = strengths[item.name];
            item.material.needsUpdate = true;
        }

        for (const item of prepared) {
            item.mesh.geometry.setAttribute(
                'uv1',
                new T.BufferAttribute(item.values, 2)
            );

            item.mesh.material = item.material;
        }

        console.info('[CROWNIX] AO V6.6 ACTIVE', {
            meshes: prepared.length,
            textures: resources.length / 2
        });

        return true;

    } catch (error) {
        for (const resource of resources) {
            resource.dispose();
        }

        console.warn('[CROWNIX] AO SAFE FALLBACK', error);
        return false;
    }
}

/* CX_ROYAL_ISLAND_V2 */
export async function createIslandWorld(b) {
    const L = window.Ludo;

    fail(
        L && L.TRACK?.length === 52 &&
        L.COLORS?.length === 4 &&
        L.coord && L.SAFE?.has,
        'Incompatible Ludo API'
    );

    const gltf = await new GLTFLoader().loadAsync(FILE);
    const root = new T.Group();
    root.name = 'FourKingdomsWorld';

    const artwork = new T.Group();
    artwork.add(gltf.scene);
    root.add(artwork);

    let active = false;
    let dead = false;
    let last = 0;
    let priorBackground;
    let priorFog;
    let previousScales = null;

/* CX_ROTATION_90_V1 */
const rotationAngle = -Math.PI / 2;
let previousRotations = null;

    const reduced = matchMedia(
        '(prefers-reduced-motion: reduce)'
    );

    const mixer = new T.AnimationMixer(gltf.scene);
    const shadows = createIslandShadowQuality(b);
    const cinematic = createRoyalCinematicLighting(b);
    const aa = createIslandAA(b);

    try {
        const yards = {
            red: [-1, -1],
            green: [1, -1],
            blue: [-1, 1],
            yellow: [1, 1]
        };

        const orientations = [];

        for (const sw of [false, true]) {
            for (const a of [-1, 1]) {
                for (const c of [-1, 1]) {
                    const orient = (x, z) =>
                        sw ? [a*z, c*x] : [a*x, c*z];

                    if (L.COLORS.every(color => {
                        const p = orient(...yards[color]);
                        const o = L.BASE_ORIGIN[color];

                        return p[0] === Math.sign(o[0]+3-7.5)
                            && p[1] === Math.sign(o[1]+3-7.5);
                    })) {
                        orientations.push(orient);
                    }
                }
            }
        }

        fail(
            orientations.length === 1,
            'Cannot align kingdom colors'
        );

        const orient = orientations[0];
        const ox = orient(0, -1);
        const oz = orient(1, 0);
        const _box = new T.Box3().setFromObject(gltf.scene);
        const _size = _box.getSize(new T.Vector3());
        const _center = _box.getCenter(new T.Vector3());
        const _maxXZ = Math.max(_size.x, _size.z) || 1;
        const TARGET_SIZE = 16.2; // حجم الخريطة لتغطية اللوحة والفرسان
        const TOP_Y = 0.42;      // ارتفاع سطح الخريطة أسفل أرجل الفرسان
        const s = TARGET_SIZE / _maxXZ;
        const yOff = TOP_Y - (_box.max.y * s);
        const xOff = -(_center.x * ox[0] + _center.z * oz[0]) * s;
        const zOff = -(_center.x * ox[1] + _center.z * oz[1]) * s;

        artwork.matrix.set(
            ox[0]*s, 0, oz[0]*s, xOff,
            0, s, 0, yOff,
            ox[1]*s, 0, oz[1]*s, zOff,
            0, 0, 0, 1
        );

        artwork.matrixAutoUpdate = false;

        gltf.scene.traverse(n => {
            if (!n.isMesh) return;

            const water = /^Lagoon\./i.test(n.name);

            n.castShadow = false;
            n.receiveShadow = !water;

            for (const m of [].concat(n.material || [])) {
                if (m.map) {
                    m.map.anisotropy = Math.min(
                        8,
                        b.renderer.capabilities.getMaxAnisotropy()
                    );
                    m.map.needsUpdate = true;
                }
            }
        });

        // Allow static maps without V2 animation
        if (gltf.animations.length === 0) console.info('[CROWNIX] Static map loaded (no V2 animation)');

        for (const clip of gltf.animations) {
            mixer.clipAction(clip).play();
        }

        return {
            kind: ID,
            root,

            diagnostics() {
                return {
                    model: FILE,
                    version: 'Royal-Island-V2',
                    track: L.TRACK.length,
                    lanes: 20,
                    kingdoms: 4,
                    animations: gltf.animations.map(a => a.name),
                    time: mixer.time,
                    active,
                    disposed: dead
                };
            },

            render(cam) {
                aa.render(cam);
            },

            activate() {
                document.body.classList.add('cx-landscape-map');
                if (!document.getElementById('cx-landscape-style')) {
                    const st = document.createElement('style');
                    st.id = 'cx-landscape-style';
                    st.textContent = `
                        body.cx-landscape-map #keep-scene,
                        body.cx-landscape-map #keep-scene[data-realm],
                        body.cx-landscape-map #keep-frame,
                        body.cx-landscape-map #screen-game .arena {
                            width: 100vw !important;
                            max-width: 100vw !important;
                            height: 100dvh !important;
                            max-height: 100dvh !important;
                            aspect-ratio: auto !important;
                        }
                        body.cx-landscape-map #keep-scene > canvas {
                            width: 100vw !important;
                            height: 100dvh !important;
                        }
                    `;
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.camera) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 150);
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.renderer?.domElement) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 120);
                    document.head.appendChild(st);
                }
                try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
                if (!window._cxMapCtrlAttached && b?.renderer?.domElement) {
                    window._cxMapCtrlAttached = true;
                    const el = b.renderer.domElement;
                    let dragging = false, lx = 0, ly = 0;
                    el.addEventListener('pointerdown', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        dragging = true; lx = e.clientX; ly = e.clientY;
                    });
                    window.addEventListener('pointermove', e => {
                        if (!dragging || !document.body.classList.contains('cx-landscape-map')) return;
                        const dx = e.clientX - lx, dy = e.clientY - ly;
                        lx = e.clientX; ly = e.clientY;
                        _cxCam.yaw -= dx * 0.006;
                        _cxCam.pitch = Math.max(0.45, Math.min(1.42, _cxCam.pitch + dy * 0.006));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    });
                    window.addEventListener('pointerup', () => { dragging = false; });
                    el.addEventListener('wheel', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        _cxCam.zoom = Math.max(0.72, Math.min(1.55, _cxCam.zoom + (e.deltaY > 0 ? 0.08 : -0.08)));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    }, { passive: true });
                }
                if (dead) throw new Error('Island disposed');
                if (active) return;

                active = true;
                last = 0;

                priorBackground = b.scene.background;
                priorFog = b.scene.fog;

                b.scene.background = new T.Color(0x1a7295);
                b.scene.fog = null;

                previousScales = [
                    [b.tokenGroup, b.tokenGroup.scale.clone()],
                    [b.fxGroup, b.fxGroup.scale.clone()]
                ];

                for (const [group, original] of previousScales) {
                    group.scale.copy(original)
                        .multiplyScalar(ISLAND_SCALE);

                    group.updateMatrixWorld(true);
                }

                shadows.activate();
                cinematic.activate();

                previousRotations = [
    [root, root.quaternion.clone()],
    [b.tokenGroup, b.tokenGroup.quaternion.clone()],
    [b.fxGroup, b.fxGroup.quaternion.clone()]
];

const turn = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(0, 1, 0),
    rotationAngle
);

for (const [group, original] of previousRotations) {
    group.quaternion.copy(original).premultiply(turn);
    group.updateMatrixWorld(true);
}

b.root.add(root);
                b.root.updateMatrixWorld(true);
                b.dirty = true;

                console.info(
                    '[CROWNIX] ROYAL ISLAND V2 ACTIVE',
                    this.diagnostics()
                );
            },

            frame() {
                if (!active || dead) return;

                const now = performance.now();

                if (last && !reduced.matches && !document.hidden) {
                    mixer.update(
                        Math.min(.10, (now-last)/1000)
                    );
                    b.dirty = true;
                }

                last = now;
            },

            deactivate() {
                document.body.classList.add('cx-landscape-map');
                if (!document.getElementById('cx-landscape-style')) {
                    const st = document.createElement('style');
                    st.id = 'cx-landscape-style';
                    st.textContent = `
                        body.cx-landscape-map #keep-scene,
                        body.cx-landscape-map #keep-scene[data-realm],
                        body.cx-landscape-map #keep-frame,
                        body.cx-landscape-map #screen-game .arena {
                            width: 100vw !important;
                            max-width: 100vw !important;
                            height: 100dvh !important;
                            max-height: 100dvh !important;
                            aspect-ratio: auto !important;
                        }
                        body.cx-landscape-map #keep-scene > canvas {
                            width: 100vw !important;
                            height: 100dvh !important;
                        }
                    `;
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.camera) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 150);
                    setTimeout(() => {
                        window.dispatchEvent(new Event('resize'));
                        b?._resize?.();
                        if (b?.renderer?.domElement) {
                            frameCamera(b.camera, window.innerWidth, window.innerHeight);
                            b.dirty = true;
                        }
                    }, 120);
                    document.head.appendChild(st);
                }
                try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
                if (!window._cxMapCtrlAttached && b?.renderer?.domElement) {
                    window._cxMapCtrlAttached = true;
                    const el = b.renderer.domElement;
                    let dragging = false, lx = 0, ly = 0;
                    el.addEventListener('pointerdown', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        dragging = true; lx = e.clientX; ly = e.clientY;
                    });
                    window.addEventListener('pointermove', e => {
                        if (!dragging || !document.body.classList.contains('cx-landscape-map')) return;
                        const dx = e.clientX - lx, dy = e.clientY - ly;
                        lx = e.clientX; ly = e.clientY;
                        _cxCam.yaw -= dx * 0.006;
                        _cxCam.pitch = Math.max(0.45, Math.min(1.42, _cxCam.pitch + dy * 0.006));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    });
                    window.addEventListener('pointerup', () => { dragging = false; });
                    el.addEventListener('wheel', e => {
                        if (!document.body.classList.contains('cx-landscape-map')) return;
                        _cxCam.zoom = Math.max(0.72, Math.min(1.55, _cxCam.zoom + (e.deltaY > 0 ? 0.08 : -0.08)));
                        frameCamera(b.camera, el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
                        b.dirty = true;
                    }, { passive: true });
                }
                if (!active) return;

                active = false;
                cinematic.deactivate();
                shadows.deactivate();

                for (const [group, original] of previousRotations || []) {
    group.quaternion.copy(original);
    group.updateMatrixWorld(true);
}

previousRotations = null;
root.removeFromParent();

                for (const [group, original] of previousScales || []) {
                    group.scale.copy(original);
                    group.updateMatrixWorld(true);
                }

                previousScales = null;

                b.scene.background = priorBackground;
                b.scene.fog = priorFog;

                last = 0;
                b.dirty = true;
            },

            dispose() {
                if (dead) return;

                this.deactivate();
                dead = true;

                aa.dispose();
                mixer.stopAllAction();
                mixer.uncacheRoot(gltf.scene);

                disposeTree(root);
            }
        };

    } catch (error) {
        aa.dispose();
        mixer.stopAllAction();
        mixer.uncacheRoot(gltf.scene);
        disposeTree(root);
        throw error;
    }
}

/* CX_3D_LANDSCAPE_CAM_V1 */
const _cxCam = { yaw: 0, pitch: 0.68, zoom: 0.72 };

export function frameCamera(camera, w, h) {
    const aspect = w / Math.max(1, h);
    const fov = 36;
    const baseDist = (aspect >= 1 ? 18.5 : 24.0) * _cxCam.zoom;

    camera.clearViewOffset();
    camera.aspect = aspect;
    camera.fov = fov;
    camera.near = 0.5;
    camera.far = Math.max(camera.far || 60, 160);
    camera.up.set(0, 1, 0);

    const y = Math.sin(_cxCam.pitch) * baseDist;
    const r = Math.cos(_cxCam.pitch) * baseDist;
    camera.position.set(Math.sin(_cxCam.yaw) * r, y, Math.cos(_cxCam.yaw) * r);
    camera.lookAt(0, 0, 0);

    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
}
