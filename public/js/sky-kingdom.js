// World-space scenery for Sky Kingdom. No game-state or token dependencies.
// Static triangles for all four camps are combined, as are the six outer isles.
// The same motion clock drives wind, cloth, wildlife and spray.
const {sin,cos,PI}=Math, TAU=2*PI;
const polar=(x,y,z,r,a)=>[x+r*sin(a),y,z+r*cos(a)];
function randomStream(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// Sample the same upper cloud layer over every receiver. Project in world
// space so rotating the board does not drag the cloud shadows along with it.
const sunlightGLSL=`
  uniform sampler2D sunMap;
  uniform float sunReady, sunDrift;
  uniform vec3 sunKey;
  float lightThrough(vec3 site){
    vec2 upper=site.xz+(5.2-site.y)*sunKey.xz/sunKey.y;
    float u=.43+dot(upper,vec2(.032,.009))-sunDrift;
    float v=.32+.144*sin(.22*upper.y-.074*upper.x-sunDrift*3.);
    float flux=texture2D(sunMap,vec2(u,v),1.45).r;
    return mix(.75,smoothstep(.46,.91,flux),sunReady);
  }
`;

// Only the two architectural assemblies get a polished finish. Keep the
// marble and the pre-existing Phong shadow lookup. No cube camera or bloom.
function polishFacade(mat,base,light){
  mat.name='Sky Kingdom / Glazed domes';
  mat.customProgramCacheKey=()=> 'sky-palace-2';
  mat.userData.daylight=light;
  mat.onBeforeCompile=shader=>{
    base(shader);
    Object.assign(shader.uniforms,light);
    // Classify the original linear paint once per vertex, before lighting,
    // marble grain and selection effects. Windows keep their unlit material.
    shader.vertexShader='attribute vec3 detailUV; varying vec3 carved; varying vec2 enamel;\n'+shader.vertexShader.replace(
      '#include <color_vertex>',`
        #include <color_vertex>
        float blue=step(.26,color.b)*step(color.r*3.,color.b);
        float gold=step(.18,color.r)*step(color.b*2.1,color.g)*step(color.g*1.16,color.r);
        enamel=vec2(blue,gold);
        carved=detailUV;`);
    shader.fragmentShader=sunlightGLSL+'varying vec3 carved; varying vec2 enamel;\n'+shader.fragmentShader
      .replace('#include <specularmap_fragment>',`
        // Carving coordinates belong to the individual drum or shaft,
        // independent of its world position and the rotation of the board.
        vec2 st=carved.xy;
        float course=st.x*16.;
        float fine=1.-smoothstep(.39,1.1,fwidth(course));
        float wave=sin(6.283185*course+1.46*sin(12.56637*st.x+4.*st.y));
        float grain=1.-smoothstep(.04,.27+fwidth(wave),abs(wave));
        float side=abs(st.y-.5);
        float knot=abs(fract(course)-.5)+.78*side;
        float cut=max(.006,min(.16,.66*fwidth(knot)));
        float etch=1.-smoothstep(.033,.033+cut,abs(knot-.355));
        float jewel=1.-smoothstep(.119,.119+cut,knot);
        float bevel=1.-smoothstep(.018,.058+cut,abs(side-.36));
        float flute=.5+.5*cos(course*3.141593);
        float shaft=step(1.5,carved.z);
        float frieze=step(.5,carved.z)-shaft;
        vec3 stone=diffuseColor.rgb*(1.-.18*grain*fine);
        stone*=mix(1.,.74+.32*flute,shaft*fine);
        stone*=1.-.21*smoothstep(.34,.51,side);
        vec3 inlay=mix(vec3(.049,.102,.26),vec3(.94,.49,.09),max(etch,bevel));
        float ornament=frieze*max(jewel,max(etch,bevel));
        stone=mix(stone,inlay,ornament*fine);
        diffuseColor.rgb=mix(diffuseColor.rgb,stone,shaft+frieze);
        #include <specularmap_fragment>`)
      .replace('#include <opaque_fragment>',`
        float lightGap=lightThrough(worldPt);
        outgoingLight*=mix(vec3(.69,.74,.85),vec3(1.09,1.028,.95),lightGap);
        vec3 eye=normalize(vViewPosition);
        vec3 reflection=normalize(reflect(-eye,normal)*mat3(viewMatrix));
        float grazing=1.-clamp(dot(normal,eye),0.,1.);
        float fresnel=.10+.90*grazing*grazing*grazing;
        // Reflect a moving band of bright clouds below the blue vault.
        vec2 skyUV=vec2(.42+.31*reflection.x-.17*reflection.z-sunDrift,.57+.33*reflection.y);
        vec2 skyLight=texture2D(sunMap,skyUV,1.4).rg*sunReady;
        vec3 vault=mix(vec3(.056,.135,.31),vec3(.24,.55,1.),clamp(reflection.y,0.,1.));
        vault=mix(vault,vec3(1.,.87,.64)*(.2+.8*skyLight.r),skyLight.g);
        float horizon=1.-smoothstep(.015,.28,abs(reflection.y-.17));
        float alignment=clamp(dot(reflection,normalize(sunKey)),0.,1.);
        // Broaden a subpixel highlight instead of flashing a white pixel.
        float spread=.049+min(.19,.45*fwidth(alignment));
        float glint=(1.-smoothstep(0.,spread,1.-alignment))*(.049/spread);
        vec3 sunColour=vec3(1.,.709,.316)*(.24+.76*lightGap);
        // Filter the broad sky reflection through the cobalt glaze. Only
        // the direct solar glint stays neutral enough to read as polished.
        vec3 glaze=vault*vec3(.28,.58,1.)*(.052+.42*fresnel)+vec3(.009,.038,.117)*horizon;
        vec3 metal=vec3(1.,.63,.16)*(.055+.33*horizon+.32*fresnel+.21*skyLight.r);
        outgoingLight+=enamel.x*(glaze+1.34*glint*sunColour)
                      +enamel.y*(metal+2.04*glint*sunColour);
        #include <opaque_fragment>`);
  };
}

// Recessed lancets use one unlit material for all twenty-two towers.
// The highlights follow each arch in its own UVs. No per-window lights.
function lanternGlass(mat,time){
  mat.name='Sky Kingdom / Amber glass';
  mat.userData.clock=time;
  mat.customProgramCacheKey=()=> 'sky-lancet-1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lanternTime=time;
    shader.vertexShader='attribute vec3 detailUV; varying vec3 pane;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        pane=detailUV;
        #ifdef USE_INSTANCING
          pane.z+=instanceMatrix[3].x*.83;
        #endif`);
    shader.fragmentShader='varying vec3 pane; uniform float lanternTime;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 p=pane.xy-vec2(.5,.444);
        float phase=2.37*pane.z;
        float flame=.87+.105*sin(1.83*lanternTime+phase)+.045*sin(3.42*lanternTime-phase);
        float hot=1.-smoothstep(.0,.68,length(p*vec2(1.23,1.)));
        float width=max(.012,fwidth(p.x)*.6);
        float crossbar=1.-smoothstep(.018,.018+width,abs(p.y-.106)*2.5);
        float centre=1.-smoothstep(.028,.028+width,abs(p.x));
        float lead=abs(p.x)+abs(p.y-.22)*2.18;
        float tracery=1.-smoothstep(.027,.027+width,abs(lead-.31));
        float grid=max(centre,max(crossbar,tracery))*(1.-smoothstep(.11,.32,width));
        vec3 lantern=mix(vec3(.72,.166,.026),vec3(1.22,.934,.415),hot)*flame;
        lantern+=vec3(.21,.091,.012)*hot*outgoingLight;
        outgoingLight=mix(lantern,vec3(.182,.055,.012),.86*grid);
        #include <opaque_fragment>`);
  };
}

// One linear, mipmapped data texture for all ten islands. The terrain still
// renders with its vertex colours while the request is pending or offline.
function terrainMaterial(T,own,time,wind,low,invalidate,light,sites){
  const mat=own(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    emissive:0x080b15,specular:0x0a0f17,shininess:6}));
  const relief={value:null},ready={value:0};
  if(typeof document.createElementNS==='function'){
    const tex=own(new T.TextureLoader().load('/assets/realms/sky-terrain-v1.webp',map=>{
      relief.value=map;
      ready.value=1;
      invalidate();
    }));
    tex.name='Sky Kingdom / Stone and grass';
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.colorSpace=T.NoColorSpace;
    tex.anisotropy=low?2:4;
  }
  mat.userData.terrain=relief;
  mat.userData.terrainReady=ready;
  mat.userData.wind=wind;
  mat.userData.daylight=light;
  mat.userData.sites=sites;
  mat.customProgramCacheKey=()=>low?'sky-turf-soft':'sky-turf-shadow';
  const varying='varying vec3 terrainP, terrainN, cover, gardenWorld; varying vec2 fromTower; varying vec2 windLight; uniform vec3 skyWind;\n';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,light);
    shader.uniforms.palaceSite={value:sites};
    shader.uniforms.gardenTime=time;
    shader.uniforms.skyWind=wind;
    shader.uniforms.terrainMap=relief;
    shader.uniforms.terrainReady=ready;
    shader.vertexShader=varying+'uniform vec3 palaceSite[10]; attribute float siteID; uniform float gardenTime; attribute float bend; attribute vec4 habitat;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        terrainP=position;
        terrainN=normal;
        cover=habitat.xyz;
        // Camps rotate with the board, the outer islands stay in world space.
        // Evaluate the wave in world space, then rotate the offset back.
        gardenWorld=(modelMatrix*vec4(position,1.)).xyz;
        vec2 site=gardenWorld.xz;
        vec3 tower=palaceSite[int(siteID)];
        fromTower=(site-tower.xy)/max(.01,tower.z);
        float wave=1.86*gardenTime-dot(site,vec2(1.09,.47));
        windLight=vec2(wave,0.);
        if(bend>0. && skyWind.z>0.){
          float lag=habitat.w;
          float surge=.5+.5*sin(wave-1.22*lag);
          float flutter=sin(6.3*gardenTime-dot(site,vec2(4.4,2.3))-lag);
          float side=sin(wave*.67+site.y*.87-lag);
          float pressure=.12+.72*surge+.13*flutter*(1.-lag);
          vec2 push=(skyWind.xy*pressure+vec2(-skyWind.y,skyWind.x)*side*.21)*skyWind.z;
          vec3 local=vec3(push.x,0.,push.y)*mat3(modelMatrix);
          transformed.xz+=local.xz*bend;
          // Grass tips dip under load, suspended ivy rises in the same gust.
          float hanging=step(.49,lag)*(1.-step(.91,lag));
          transformed.y+=(hanging-.55)*.31*bend*dot(push,push);
          windLight.y=(surge-.4)*skyWind.z*min(1.,bend*20.);
        }`);
    shader.fragmentShader=sunlightGLSL+varying+'uniform sampler2D terrainMap; uniform float terrainReady;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        // Project in resting island space so rotation never moves the grain.
        // Three planes avoid stretched cliffs and seams at the moss line.
        vec3 p=terrainP;
        vec3 w=terrainN*terrainN;
        w*=w;
        w/=max(.0001,dot(w,vec3(1.)));
        vec3 top=texture2D(terrainMap,p.xz*.316).rgb;
        vec3 relief=texture2D(terrainMap,p.zy*.371).rgb*w.x
                   +top*w.y+texture2D(terrainMap,p.xy*.371).rgb*w.z;
        vec2 broad=texture2D(terrainMap,mat2(.116,.071,-.071,.116)*p.xz+.31).gb;
        float wet=.49*relief.b+.51*broad.y;
        float grass=cover.x*terrainReady;
        float rock=cover.y*terrainReady;
        float tuft=top.g-.53;
        vec3 blades=mix(vec3(1.07,1.22,1.05),vec3(.34,.69,.78),smoothstep(.24,.74,wet));
        blades*=max(.33,1.+1.36*tuft+.39*(broad.x-.53));
        // Moving glints connect the short grass between the visible tufts.
        float sweep=sin(windLight.x+1.65*(wet-.5));
        blades*=1.+skyWind.z*(sweep*.091+.074*max(0.,sweep));
        diffuseColor.rgb*=mix(vec3(1.),blades,grass)*(1.+windLight.y*.23);
        float fissure=1.-smoothstep(.13,.45,relief.r);
        float minerals=clamp(.29+1.41*relief.r-.17*fissure,.19,1.54);
        vec3 stone=diffuseColor.rgb*minerals*mix(vec3(1.18,1.03,.92),vec3(.72,.87,1.09),wet);
        float moss=cover.z*smoothstep(.38,.66,wet+.1*fissure);
        vec3 lichen=mix(vec3(.054,.112,.034),vec3(.26,.41,.051),relief.g);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(stone,lichen*minerals,moss),rock);
        float height=rock*.045*relief.r+grass*.009*tuft;`)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Surface gradient in view space. Strength fades as the mip level
        // increases. Neither the mesh nor the picking surface is displaced.
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 across=cross(dy,normal),along=cross(normal,dx);
        float det=dot(dx,across);
        vec3 slope=(dFdx(height)*across+dFdy(height)*along)*sign(det)/max(.00001,abs(det));
        normal=normalize(normal-slope*inversesqrt(1.+3.*dot(slope,slope)));`)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=(vec3(.018,.021,.04)+.21*diffuseColor.rgb)
          *(1.-smoothstep(-1.35,-.16,terrainP.y))*(1.-.69*rock*fissure);`)
      .replace('#include <opaque_fragment>',`
        // The wider penumbra belongs to the raised dome. The small contact
        // shadow pins its foot to the grass, including without a shadow map.
        vec2 away=-sunKey.xz/sunKey.y;
        float shadowReach=clamp(dot(fromTower,away)/max(.01,dot(away,away)),0.,2.25);
        float separation=length(fromTower-away*shadowReach);
        float penumbra=1.-smoothstep(.48,1.09+.24*shadowReach,separation);
        float contact=1.-smoothstep(.79,1.39,length(fromTower));
        float towerShade=max(contact*.42,penumbra*${low?'.41':'.17'});
        float openness=lightThrough(gardenWorld);
        outgoingLight*=mix(vec3(.61,.72,.86),vec3(1.13,1.053,.94),openness);
        outgoingLight*=1.-vec3(1.,.97,.72)*towerShade*cover.x;
        #include <opaque_fragment>`);
  };
  return mat;
}

// RGB weights select grass, bedrock and moss. Alpha encodes response delay
// from quick blades to slower boughs. Bend is maximum travel in game units.
const meadow=[255,0,0],ledge=[0,255,255],stone=[0,255,0],other=[0,0,0];
const bladeMask=[0,0,0,22],bloomMask=[0,0,0,79],ivyMask=[0,0,0,174],treeMask=[0,0,0,255];

function terrainBatch(T,own,parent,mat,label){
  const coords=[],rgb=[],wind=[],habitat=[],indices=[],siteIDs=[];
  let siteIndex=0;
  const color=new T.Color();
  function vertex([x,y,z],tint,gain=1,bend=0,mask=other){
    coords.push(x,y,z);
    siteIDs.push(siteIndex);
    color.setHex(tint);
    rgb.push(color.r*gain,color.g*gain,color.b*gain);
    habitat.push(mask[0],mask[1],mask[2],mask[3]||0);
    wind.push(bend);
    return wind.length-1;
  }
  function triangle(a,b,c){indices.push(a,b,c);}
  function quad(a,b,c,d){indices.push(a,b,c,c,d,a);}
  function finish(){
    const g=own(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('siteID',new T.Uint8BufferAttribute(siteIDs,1));
    g.setAttribute('bend',new T.Float32BufferAttribute(wind,1));
    g.setAttribute('habitat',new T.Uint8BufferAttribute(habitat,4,true));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.boundingSphere.radius+=.24; // includes the longest hanging shoots
    const mesh=new T.Mesh(g,mat);
    mesh.name='Sky Kingdom / '+label;
    mesh.receiveShadow=true;
    mesh.raycast=()=>{};
    parent.add(mesh);
    coords.length=rgb.length=wind.length=habitat.length=indices.length=siteIDs.length=0;
  }
  return {vertex,triangle,quad,finish,site(index){siteIndex=index;}};
}

// A tapered trunk and overlapping fans of foliage. Root and lower trunk
// remain fixed. The upper canopy has the longest lever arm.
function cypress(batch,rng,x,y,z,scale,low){
  const {vertex,quad,triangle}=batch;
  const height=(.84+.54*rng())*scale;
  const width=(.175+.056*rng())*scale;
  const count=low?6:9,angle=rng()*TAU;
  const lean=.043*(rng()-.5)*height;
  function point(a,r,t,color,light){
    const flex=Math.max(0,(t-.17)/.83);
    const xyz=polar(x+lean*t,y+height*t,z,width*r,a);
    return vertex(xyz,color,light,.142*height*flex*flex,treeMask);
  }
  const roots=[],trunk=[];
  for(let k=0;k<count;k++){
    const a=k*TAU/count;
    roots.push(point(a,.24,-.042,0x563823,.86));
    trunk.push(point(a,.15,.28,0xad7645,1));
  }
  for(let k=0;k<count;k++){
    const j=(k+1)%count;
    quad(roots[k],roots[j],trunk[j],trunk[k]);
  }
  const tiers=low?2:3;
  for(let layer=0;layer<tiers;layer++){
    const f=layer/(tiers-1);
    const base=.15+.39*f,r=1-.36*f;
    const inner=point(0,0,base+.06,0x133f2a,.82);
    const tip=point(0,0,.59+.41*f,0x93bf47,.98+.23*f);
    const ring=[],ridge=[];
    for(let k=0;k<count;k++){
      const a=k*TAU/count+angle+layer*.76;
      const size=r*(.83+.23*rng());
      ring.push(point(a,size,base+.072*rng(),0x185637,.78+.45*f));
      ridge.push(point(a+.12,size*.83,base+.135+.034*rng(),
        k%2?0x378338:0x548e32,.77+.31*f+.16*rng()));
    }
    for(let k=0;k<count;k++){
      const j=(k+1)%count;
      triangle(inner,ring[j],ring[k]);
      quad(ring[k],ring[j],ridge[j],ridge[k]);
      triangle(ridge[k],ridge[j],tip);
    }
  }
}

function garden(T,batch,rng,X,Y,Z,radius,accent,low){
  const near=accent!==null, unit=radius/2.57;
  const {vertex:v,quad,triangle:tri}=batch;
  const n=near?64:32, seed=rng()*TAU;
  const pos=(r,y,a)=>polar(X,Y+y*unit,Z,r*unit,a);
  const tint=[0x665864,0x947d74,0x776775,0x928079,0xb69376,0x746276];
  const pick=a=>a[Math.floor(rng()*a.length)];
  const band=(a)=>.52*sin(3*a+seed)+.27*sin(7*a+seed)+.21*cos(13*a-seed);
  // Leave the four possible front spillways clear during each quarter turn.
  const clear=a=>near?Math.abs(sin(a*2))<.39:cos(a+.32)>.945;
  const moss=[0x385833,0x597f2b,0x729538,0x4e8033];
  const edge=Array.from({length:n},(_,i)=>{
    const a=i*TAU/n;
    return {a,d:band(a),j:rng()-.5,lip:clear(a)?-.08:.07+.09*band(a)};
  });
  // A continuous irregular core with deep load-bearing shelves. The highest
  // surface sits below the existing feet, selection discs and tile shoulders.
  const hub=v([X,Y,Z],0x80a83d,1,0,meadow);
  let previous;
  const sections=[
    [1.54,0,0,0x85af40],[2.31,0,0,0x709a2f],[2.56,-.014,0,0x568628],
    [2.56,-.14,.09,0x455e2c],[2.49,-.26,.17,0x635042],
    [2.47,-.54,.25,0x91796e],[2.15,-.81,.34,0x695963],
    [2.04,-1.04,.34,0x836c70],[1.48,-1.44,.54,0x594958],
    [.95,-1.86,.5,0x504358],[.42,-2.34,.29,0x3e354d]
  ];
  for(let k=0;k<sections.length;k++){
    const [r,y,rough,base]=sections[k];
    const ring=edge.map(({a,d,j,lip})=>{
      const radial=k<2?r:r+lip+rough*(d+.46*j);
      const h=y+rough*(.44*d+.3*j+.3*sin(5*a+seed+k));
      const p=pos(radial,h,a+.02*k);
      const c=k===3?pick(moss):base;
      return v(p,c,.94+.19*j+.16*d,0,k<3?meadow:k<=5?ledge:stone);
    });
    ring.forEach((p,i)=>{
      const j=(i+1)%n;
      if(!previous)tri(hub,p,ring[j]);
      else quad(previous[i],ring[i],ring[j],previous[j]);
    });
    previous=ring;
  }
  const keel=v(pos(.2,-2.84,seed),0x4a3b50,1,0,stone);
  previous.forEach((p,i)=>tri(p,keel,previous[(i+1)%n]));

  // Bevelled individual rock faces, with a different fracture line per block.
  function spur(a,r,top,width,length,depth,base){
    const curve=.08+rng()*.32;
    let last;
    const sides=5;
    for(const [k,f,shade] of [[0,.65,1.24],[.16,1,1],[.61,.85,.76],[1,.18,.45]]){
      const line=[];
      for(let j=0;j<sides;j++){
        const t=j*TAU/sides;
        const p=pos(r+depth*f*cos(t)-curve*k,top-length*(k+.045*sin(t+a)),a+width*f*sin(t)/r);
        const mask=base===0x51bad6?other:top>-.46&&k<.61?ledge:stone;
        line.push(v(p,base,shade*(.82+.31*rng()),0,mask));
      }
      if(last){
        for(let j=0;j<sides;j++){
          const next=(j+1)%sides;
          quad(last[j],line[j],line[next],last[next]);
        }
      }else for(let j=1;j<sides-1;j++)tri(line[0],line[j],line[j+1]);
      last=line;
    }
    for(let j=1;j<sides-1;j++)tri(last[0],last[j+1],last[j]);
  }
  for(let i=0;i<(near?30:17);i++){
    const a=TAU*i/(near?30:17)+.08*seed;
    if(!clear(a))spur(a,2.37+.095*band(a),-.12-rng()*.3,.19+.27*rng(),.49+1.03*rng(),.19+.21*rng(),pick(tint));
    if(i%2===0)spur(a,1.57+.28*band(a),-.69,.28+.32*rng(),.95+1.12*rng(),.31+.18*rng(),pick(tint));
    if(near&&i%3===0&&!clear(a))spur(a,2.48,.135*rng(),.09+.105*rng(),.25,.155,pick(tint));
    if(i%7===0)spur(a,1.03,-1.34,.125,.87+rng()*.36,.24,0x51bad6);
  }

  // Keep the clipping margin for the full swing of a leaf in any direction,
  // including at quarter turns. Short grass still fits below the hooves.
  function plant(p,color,light,travel,kind){
    if(near){
      const edge=Math.min(Math.abs(p[0]),Math.abs(p[2]))-1.50;
      const stand=Math.hypot(p[0]-X,p[2]-Z)-2.05;
      const clearance=p[1]>.03?Math.min(edge,stand):edge;
      travel=Math.min(travel,.89*Math.max(0,clearance));
    }
    return v(p,color,light,travel,kind);
  }
  const tufts=near?(low?320:670):(low?45:99);
  for(let i=0;i<tufts;i++){
    const a=rng()*TAU;
    const fringe=!near||i%3!==0;
    const r=fringe?2.23+.29*rng():2.21*Math.sqrt(rng());
    const h=fringe?.10+.157*rng():.014+.013*rng();
    const grass=pick([0x709b29,0xa1bb38,0x87a731,0x608f28,0x88b644]);
    const root=pos(r,-.014,a);
    for(let j=0;j<(fringe?3:2);j++){
      const t=a+2.39*j;
      const left=v(polar(...root,.026*unit,t),0x375b1d,1,0,bladeMask);
      const right=v(polar(...root,-.026*unit,t),0x456625,1,0,bladeMask);
      const height=h*(.62+.38*rng());
      const end=pos(r+.053*sin(t),height,a+.034*cos(t));
      const travel=height*.39*unit;
      const tip=plant(end,grass,1.43,travel,bladeMask);
      if(near&&fringe&&!low){
        // The middle follows only part of the tip displacement, producing
        // a curved blade without changing the short underfoot grass.
        const mid=pos(r+.015*sin(t),height*.56,a+.011*cos(t));
        const ml=plant(polar(...mid,.016,t),grass,.91,travel*.28,bladeMask);
        const mr=plant(polar(...mid,-.016,t),grass,.73,travel*.28,bladeMask);
        quad(left,right,mr,ml);
        tri(ml,mr,tip);
      }else tri(left,right,tip);
    }
    if(near&&fringe&&i%9===1&&!clear(a)){
      const flower=pick([accent,0xffce51,0xfff7d8,0xff839f]);
      const [x,y,z]=pos(r,h+.038,a);
      const travel=Math.min(.073,h*.31);
      const centre=plant([x,y,z],0xffc53b,1.3,travel,bloomMask);
      const stalk=plant([x+.015,y,z],0x82a438,.94,travel,bloomMask);
      quad(v(root,0x425a28,1,0,bloomMask),
        v(polar(...root,.016,PI*.5),0x617c2a,1,0,bloomMask),stalk,centre);
      for(let j=0;j<5;j++){
        const t=a+TAU*j/5;
        const petal=(da,rise,radius,light)=>plant(polar(x,y+rise,z,radius,t+da),
          flower,light,travel,bloomMask);
        const l=petal(-.55,.014,.074,1.08),m=petal(0,.039,.112,1.48);
        const r=petal(.55,.019,.074,1.19);
        tri(centre,l,m);tri(centre,m,r);
      }
    }
  }

  // Fans of lance-shaped leaves break up the gold rim. Keep the random
  // stream local so the location of rocks, ivy and flowers stays stable.
  if(near){
    const leaves=randomStream(Math.floor(seed*1e6));
    const clusters=low?12:20;
    for(let i=0;i<clusters;i++){
      const a=(i+.28+.37*leaves())*TAU/clusters;
      if(clear(a))continue;
      const root=pos(2.438,-.048,a);
      const base=v(root,0x224e21,1,0,bloomMask);
      for(let j=0;j<(low?5:8);j++){
        const u=a+(leaves()-.5)*3.37,h=.113+.174*leaves();
        const out=.118+.226*leaves();
        const green=j%3===0?0x99bd42:j%3===1?0x368441:0x5caa3c;
        const mid=polar(root[0],Y+h*.71,root[2],out*.45,u);
        const l=plant(polar(...mid,.069,u+PI/2),green,.82,.021,bloomMask);
        const r=plant(polar(...mid,-.069,u+PI/2),green,.61,.021,bloomMask);
        const ridge=plant([mid[0],mid[1]+.041,mid[2]],green,1.21,.021,bloomMask);
        const end=plant(polar(root[0],Y+h,root[2],out,u),green,1.43,h*.29,bloomMask);
        tri(base,ridge,l);tri(base,r,ridge);
        tri(ridge,end,l);tri(ridge,r,end);
      }
    }
  }

  // Ivy grows in irregular curtains from the moss line. Each pair of leaves
  // shares its stem joint, and the unsupported tips sway more than the roots.
  const groups=near?22:11;
  for(let i=0;i<groups;i++){
    const a=TAU*(i+rng()*.65)/groups;
    if(clear(a))continue;
    const size=.6+.83*rng();
    if(near&&i%2===0){
      // Exposed, tapering roots curve back into the overhang.
      let last;
      for(let j=0;j<=8;j++){
        const t=j/8,angle=a+.066*sin(7*t+i),r=2.45+.295*sin(PI*t);
        const y=.015-1.17*t*size,w=.024*(1-.89*t);
        const l=v(pos(r,y,angle-w),0x72502f),h=v(pos(r+.071,y,angle),0xbb8e59);
        const k=v(pos(r,y,angle+w),0x573822);
        if(last){quad(last[0],l,h,last[1]);quad(last[1],h,k,last[2]);}
        last=[l,h,k];
      }
    }
    for(let l=0;l<(near?3:2);l++){
      const b=a+.057*(l-1),len=size*(l===1?1:.57+.25*rng());
      const count=(low?4:6)+Math.floor(len*3);
      const inward=Math.max(-Math.sign(X)*sin(b),-Math.sign(Z)*cos(b));
      const trim=near?.17*T.MathUtils.smoothstep(inward,.82,.98):0;
      let last;
      for(let k=0;k<=count;k++){
        const f=k/count, y=.034-len*f;
        const angle=b+.027*sin(f*6+i)*f;
        // Shorten the inward-facing branches near the tracks. Keep the full
        // drape on open edges, including its maximum wind displacement.
        const dist=2.48+Math.min(1,5*f)*(.32+.12*sin(3*f+b)-trim)-.052*f;
        const anchor=pos(dist,y,angle),flex=f*f*(.068+.078*len)*unit;
        const leaf=(p,c,gain,travel=flex)=>plant(p,c,gain,travel,ivyMask);
        const a0=leaf(anchor,0x3f6529,1),a1=leaf(pos(dist,y,angle+.012),0x819638,1);
        if(last)quad(last[0],a0,a1,last[1]);
        last=[a0,a1];
        const side=k%2?-1:1,span=(.134+.075*rng())*(1-.39*f);
        const blade=pick([0x419246,0x74ad32,0x3d7832,0x6c9d28,0x8cad35]);
        const lo=leaf(pos(dist+.07,y-span,angle+.013*side),blade,.74);
        const hi=leaf(pos(dist+.121,y-span*.28,angle+.054*side),blade,1.23);
        const end=leaf(pos(dist+.16,y-1.3*span,angle+side*span*.46),blade,1.4,flex+.028*unit);
        tri(a0,lo,hi);tri(hi,lo,end);
      }
    }
  }
}

// Small world-space volumes between the islands, drawn behind the spray.
// The screen-filling sky still owns the horizon and the distant cloud sea.
function cloudBanks(T,own,vista,{time,skyWind,sun,detail,textureReady},low,invalidate){
  // Back to front: centre, half-extents and initial position along the wind.
  const lanes=[
    [-6.4,-2.68,-11.1,4.9,1.53,2.42,.64],[3.4,-2.72,-10.7,5.8,1.44,2.08,.36],
    [10.4,-2.22,-8.3,4.1,1.22,1.9,.55],[-10.4,-2.11,-7.8,4.5,1.36,2.35,.29],
    [-3.7,-2.51,-7.3,3.44,.98,1.83,.8],[6.1,-2.58,-6.9,3.81,1.33,1.84,.49],
    [-8.22,-2.1,-3.6,3.38,1.28,1.93,.51],[9.9,-2.4,-2.4,4.4,1.61,2.7,.67],
    [-11.7,-2.34,.42,4.74,1.6,2.23,.22],[6.7,-1.77,.75,3.05,.94,1.42,.41],
    [-6.3,-1.85,1.04,3.14,.86,1.76,.74],[11,-2.43,2.5,4.57,1.52,2.64,.12],
    [8.9,-2.27,4.65,3.41,1.34,1.64,.58],[-9.6,-2.36,5.1,3.99,1.31,2.3,.46],
    [-4.8,-3.03,7.02,3.53,1.04,1.38,.54],[4.85,-3.05,7.13,3.79,1.16,1.74,.46]
  ];
  // The two density fields are baked offline. Nothing blocks the first frame.
  const volume=own(new T.Data3DTexture(null,64,32,32));
  volume.name='Sky Kingdom / Cumulus density and sunlight';
  volume.format=T.RGFormat;
  volume.minFilter=volume.magFilter=T.LinearFilter;
  const g=own(new T.BoxGeometry(2,2,2));
  const material=own(new T.ShaderMaterial({
    uniforms:{time,skyWind,sun,detail,textureReady,cloudField:{value:volume}},
    defines:{CLOUD_STEPS:low?6:10},transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      uniform float time;
      uniform vec3 skyWind;
      uniform vec2 sun;
      attribute vec3 weather;
      varying vec3 entry,ray;
      varying vec4 weathering;
      varying vec3 erosion;
      void main(){
        vec3 radius=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        float phase=weather.x+time*weather.y;
        float life=fract(phase);
        float billow=sin(time*.19+weather.z);
        vec3 centre=instanceMatrix[3].xyz;
        // Steady advection with small gusts, never a wind * elapsedTime jump.
        centre.xz+=(life-.5)*vec2(5.2,1.38)+skyWind.xy*skyWind.z*.29;
        centre.y+=.13*billow;
        vec3 world=centre+position*radius;
        vec4 clip=projectionMatrix*viewMatrix*vec4(world,1.);
        vec2 uv=clip.xy/clip.w*.5+.5;
        float glow=clamp(1.-length(uv-sun),0.,1.);
        weathering=vec4(smoothstep(0.,.16,min(life,1.-life)),glow,
                         .083*billow,.13*cos(weather.z+time*.14));
        vec2 windUV=(viewMatrix*vec4(position*radius,0.)).xy*.19;
        erosion=vec3(windUV+weather.z+vec2(-.009,.002)*time,mod(float(gl_InstanceID),2.));
        vec3 dir=isOrthographic?-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):world-cameraPosition;
        ray=dir/radius;
        entry=position;
        gl_Position=clip;
      }`,
    fragmentShader:`
      uniform highp sampler3D cloudField;
      uniform float textureReady;
      uniform sampler2D detail;
      varying vec3 entry,ray;
      varying vec4 weathering;
      varying vec3 erosion;
      void main(){
        // Rasterization supplies the near face. Stop exactly on the far face.
        vec3 dir=normalize(ray);
        vec3 span=(1.-entry*sign(dir))/max(abs(dir),vec3(.00001));
        float ds=min(span.x,min(span.y,span.z))/float(CLOUD_STEPS);
        vec3 stepRay=dir*ds;
        vec3 p=entry+.5*stepRay;
        // Disturb the soft contour with the seamless noise in the island map.
        vec2 curl=(texture2D(detail,erosion.xy,.85).bg-vec2(.5))*textureReady;
        vec3 warp=vec3(.1*curl.y,.19*curl.x,.16*curl.y);
        vec2 sum=vec2(0.);
        for(int i=0;i<CLOUD_STEPS;i++){
          vec3 q=p;
          q.x+=p.y*weathering.w;
          q.y+=weathering.z*(1.-p.y*p.y)+.09*p.x;
          q.z+=weathering.w*p.x;
          q+=warp*(1.-p*p);
          // The empty border isolates the two shapes under linear filtering.
          vec3 uv=.5+.5*clamp(q,-1.,1.);
          uv.z=.5*(erosion.z+clamp(uv.z,.03125,.96875));
          vec2 field=texture(cloudField,uv).rg;
          float absorb=(1.-sum.x)*min(.95,field.r*ds*1.54);
          sum+=absorb*vec2(1.,field.g);
          p+=stepRay;
        }
        float lit=sum.y/max(.001,sum.x);
        float heat=weathering.y;
        vec3 shade=mix(vec3(.33,.455,.72),vec3(.68,.53,.63),heat);
        vec3 rim=mix(vec3(1.,1.015,1.04),vec3(1.14,1.01,.8),heat);
        vec3 col=mix(shade,rim,smoothstep(.075,.915,lit+.12*curl.x));
        col+=vec3(.16,.096,.045)*heat*lit*(1.-sum.x);
        gl_FragColor=vec4(col,sum.x*weathering.x*.84);
      }`
  }));
  const banks=own(new T.InstancedMesh(g,material,lanes.length));
  const m=new T.Matrix4(),weather=[];
  lanes.forEach(([x,y,z,w,h,d,phase],i)=>{
    banks.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z));
    weather.push(phase,.014+(i*7%11)*.0011,i*2.4);
  });
  g.setAttribute('weather',new T.InstancedBufferAttribute(new Float32Array(weather),3));
  banks.name='Sky Kingdom / Cumulus';
  banks.frustumCulled=false;
  banks.renderOrder=1;
  banks.raycast=()=>{};
  banks.visible=false;
  vista.add(banks);
  const controller=new AbortController();
  volume.addEventListener('dispose',()=>controller.abort());
  const {signal}=controller;
  window.fetch('/assets/realms/sky-cumulus-v1.bin',{signal}).then(response=>{
    if(response.ok)return response.arrayBuffer();
  }).then(bytes=>{
    if(signal.aborted||bytes?.byteLength!==64*32*32*2)return;
    volume.image.data=new Uint8Array(bytes);
    volume.needsUpdate=true;
    banks.visible=true;
    invalidate();
  }).catch(()=>{
    // Offline or switched realms. The distant clouds still fill the sky.
  });
}

// One curved surface per spring. Flight is measured in fractions of the
// fall time, so constant scrolling speed produces accelerating water.
// Negative flight spans the feeder just upstream from the lip.
function cascadeGeometry(T,low){
  const nx=low?13:22,ny=low?14:21,feed=3;
  const g=new T.PlaneGeometry(1,1,nx,ny+feed);
  const {position,uv}=g.attributes;
  for(let row=0;row<=ny+feed;row++){
    const flight=(row-feed)/ny;
    const t=Math.max(0,flight);
    const width=.88-.11*sin(PI*t)+.34*t*t;
    for(let i=0;i<=nx;i++){
      const k=row*(nx+1)+i,u=i/nx;
      // The narrow crest opens into a wider, scalloped veil downstream.
      const ridge=.037*sin(5*TAU*u)+.019*sin(9*TAU*u+.7);
      const z=row<feed?.24*(row/feed-1):.73*t+ridge*Math.min(1,5*t);
      position.setXYZ(k,(u-.5)*width,-t*t,z);
      uv.setXY(k,u,flight);
    }
  }
  g.computeVertexNormals();
  return g;
}

function cascades(T,own,parent,uniforms,falls,low){
  const geometry=own(cascadeGeometry(T,low));
  const mat=own(new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,toneMapped:false,
    vertexShader:`
      uniform float time;
      uniform vec3 skyWind;
      uniform vec2 sun;
      varying vec2 sheet;
      varying vec3 lighting;
      varying float phase;
      void main(){
        sheet=uv;
        float f=max(0.,uv.y);
        float h=instanceMatrix[1][1];
        vec3 origin=instanceMatrix[3].xyz;
        phase=origin.x*2.31+origin.z*.73;
        float flow=f*16.-time*14.+phase;
        vec3 p=position;
        p.x+=f*(.053*sin(flow*.61)+.024*sin(flow+uv.x*9.));
        p.z+=f*(.054*sin(25.*uv.x+flow*.48)+.027*cos(flow*1.27));
        vec3 local=(instanceMatrix*vec4(p,1.)).xyz;
        local.xz+=skyWind.xy*skyWind.z*(.055*h*f*f);
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(local,1.);
        // Aim the highlight at the same sun the player sees in the sky.
        lighting=normalize(vec3(sun-(clip.xy/clip.w*.5+.5),.34));
        gl_Position=clip;
      }`,
    fragmentShader:`
      uniform float time,textureReady;
      uniform sampler2D detail;
      varying vec2 sheet;
      varying vec3 lighting;
      varying float phase;
      void main(){
        float f=sheet.y,t=max(0.,f);
        float u=sheet.x;
        float age=f-time*.89;
        // Two advected scales of the existing, seamless linear data texture.
        vec3 eddy=texture2D(detail,vec2(.74*u,.68*age)+phase*.17).rgb;
        vec3 fine=texture2D(detail,vec2(1.78*u+eddy.b*.062,1.94*age)+phase*.31).rgb;
        eddy=mix(vec3(.5),eddy,textureReady);
        fine=mix(vec3(.5),fine,textureReady);
        float drift=sin(14.*age+phase+2.6*eddy.b);
        float stream=u+.034*drift+.089*(eddy.b-.5);
        float strand=sin(30.*stream+2.2*eddy.r+phase);
        float fineLine=sin(stream*67.+3.7*fine.b+phase);
        float detailWeight=1.-smoothstep(.032,.116,fwidth(u));
        float ridge=.5+.31*strand+.19*fineLine*detailWeight;
        float crest=1.-smoothstep(.005,.115,abs(f-.043+.065*(eddy.r-.5)));
        float edge=smoothstep(0.,.087+.09*t,min(u,1.-u)+t*.058*(fine.b-.62));
        float split=smoothstep(.21,.94,t)*(1.-smoothstep(.13,.39,ridge+.19*(eddy.b-.5)));
        float white=smoothstep(.59,.94,ridge+.46*(fine.g-.46)+.42*(eddy.b-.5));
        float aeration=smoothstep(.37,.91,t);
        float foam=clamp(.68*crest+.21*(1.-edge)+.67*white+.39*aeration,0.,1.);
        vec3 water=mix(vec3(.028,.44,.62),vec3(.30,.86,.90),
                       clamp(.16+.52*eddy.b+.35*ridge,0.,1.));
        water=mix(water,vec3(.90,.99,1.),foam);
        vec3 ripple=normalize(vec3(.95*strand+.45*(fine.b-.5),.7*drift+.37*crest,.90));
        float reflection=pow(max(0.,dot(ripple,lighting)),18.);
        water+=vec3(.54,.36,.125)*reflection*(.42+.58*eddy.r);
        float fade=1.-smoothstep(.63,.985,t+.125*(fine.b-.5)+.064*(1.-ridge));
        float alpha=edge*fade*(1.-.84*split)*(.60+.25*ridge+.13*foam);
        gl_FragColor=vec4(water,alpha);
      }`
  }));
  const sheets=own(new T.InstancedMesh(geometry,mat,falls.length));
  const matrix=new T.Matrix4();
  falls.forEach(({point,k,w,h},i)=>{
    sheets.setMatrixAt(i,matrix.makeScale(k*w,k*h,k).setPosition(point));
  });
  sheets.name='Sky Kingdom / Cascades';
  sheets.frustumCulled=false;
  sheets.raycast=()=>{};
  sheets.renderOrder=2;
  parent.add(sheets);
}

// One additional draw covers the foam at the crest, ballistic droplets and
// mist rolling into the clouds. All offsets start at the same measured lip.
function spray(T,own,parent,uniforms,falls,low){
  const per=low?24:48;
  const g=own(new T.PlaneGeometry(1,1));
  const seeds=[],rng=randomStream(52219);
  const mat=own(new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      uniform float time;
      uniform vec3 skyWind;
      attribute vec4 particle;
      varying vec2 p;
      varying vec3 style;
      void main(){
        vec3 source=instanceMatrix[3].xyz;
        float w=instanceMatrix[0][0],h=instanceMatrix[1][1],k=instanceMatrix[2][2];
        float u=particle.x-.5,seed=particle.y;
        float kind=particle.w;
        float speed=kind<.5?1.48:(kind<1.5?.95:.38);
        float age=fract(particle.z+time*speed*(.76+.53*seed));
        float life=sin(3.141593*age);
        vec2 gust=skyWind.xy*skyWind.z;
        vec3 offset;
        vec2 size;
        float opacity;
        if(kind<.5){
          // Rolling beads follow the top of the sheet before breaking away.
          float t=age*.19;
          offset=vec3(w*u*.88,-h*t*t+k*(.027+.081*life),k*(.027+.75*t));
          size=vec2(w*(.19+.22*seed),k*(.083+.075*seed))*(.58+.68*life);
          opacity=.86*life;
        }else if(kind<1.5){
          float t=age*(.69+.31*seed);
          float lift=(.44+.89*seed)*k;
          offset=vec3(u*w*(.84+1.44*t),lift*t-h*t*t,k*(.048+.89*t));
          offset.xz+=gust*.13*h*t*t;
          size=k*(.031+.038*seed)*vec2(1.,1.+t*2.15);
          opacity=.94*life;
        }else{
          float t=.69+.25*age+.035*seed;
          offset=vec3(w*u*(1.67+age),-h*t*t,k*(.22+.73*t));
          offset.xz+=gust*h*(.075+.145*age);
          size=k*(.61+.63*age+.27*seed)*vec2(1.18,.88);
          opacity=.24*life;
        }
        vec4 view=modelViewMatrix*vec4(source+offset,1.);
        view.xy+=position.xy*size;
        p=uv*2.-1.;
        style=vec3(opacity,kind,seed);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform float time;
      varying vec2 p;
      varying vec3 style;
      void main(){
        float radius=dot(p,p);
        float alpha=style.x*(1.-smoothstep(.016,1.,radius));
        vec3 col=mix(vec3(.75,.93,1.),vec3(1.,.997,.94),1.-smoothstep(.0,.53,radius));
        if(style.y>1.5){
          // A faint, intermittent spectrum in the spray, below the board.
          float arc=length(p+vec2(0.,1.25));
          float bow=(1.-smoothstep(.025,.28,abs(arc-1.19)))*smoothstep(.69,.97,sin(.27*time));
          col=mix(vec3(.84,.957,1.),.77+.23*cos(vec3(.1,2.25,4.4)+arc*15.),bow);
        }else{
          col+=vec3(.11,.072,.015)*style.z;
        }
        gl_FragColor=vec4(col,alpha);
      }`
  }));
  const mist=own(new T.InstancedMesh(g,mat,per*falls.length));
  const m=new T.Matrix4();
  falls.forEach(({point,h,w,k},i)=>{
    m.makeScale(w*k,h*k,k).setPosition(point);
    for(let j=0;j<per;j++){
      // Stratify each type across the entire outlet, even on low settings.
      const lane=j%8;
      const kind=lane<3?0:lane<7?1:2;
      seeds.push((Math.floor(j/8)+rng())*8/per,rng(),rng(),kind);
      mist.setMatrixAt(i*per+j,m);
    }
  });
  g.setAttribute('particle',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
  mist.raycast=()=>{};
  mist.frustumCulled=false;
  mist.name='Sky Kingdom / Spray';
  mist.renderOrder=3;
  parent.add(mist);
}

// One articulated flock, including the two sets of butterflies above the
// remote gardens. Geometry always remains behind the back row of the board.
function wildlife(T,own,parent,time,low){
  const pos=[],colors=[],hinges=[],origins=[];
  const rand=randomStream(9912);
  for(let i=0;i<(low?10:19);i++){
    const bird=i<7;
    const side=i%2?1:-1;
    const x=bird?(i-3)*.53:side*(3.4+rand()*4.9);
    const y=bird?1.23+.15*Math.abs(i-3):.4+rand()*.74;
    const z=bird?-11-.23*i:-8-rand();
    const r=bird?.34+.08*rand():.061+.031*rand();
    const c=new T.Color(bird?0xfff7de:i%3?0xffbf3e:0x64edff);
    const vert=(a,b,d,tint)=>{
      pos.push(a*r,b*r,d*r);colors.push(tint*c.r,tint*c.g,tint*c.b);
      origins.push(x,y,z);hinges.push(i,bird?1:0);
    };
    for(const sign of [-1,1]){
      vert(0,0,-.24,.66);vert(.43*sign,.18,-.16,.96);vert(sign,.03,.25,.88);
      vert(0,0,-.24,.72);vert(sign,.03,.25,1);vert(0,0,.25,.96);
    }
    vert(0,0,-.52,.66);vert(.13,0,.33,.93);vert(-.13,0,.33,.96);
  }
  const geo=own(new T.BufferGeometry());
  for(const [name,v,count] of [['position',pos,3],['color',colors,3],['origin',origins,3],['wing',hinges,2]])
    geo.setAttribute(name,new T.Float32BufferAttribute(v,count));
  geo.computeVertexNormals();
  const material=own(new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,uniforms:{time},toneMapped:false,
    vertexShader:`
      uniform float time;
      attribute vec3 origin;
      attribute vec2 wing;
      varying vec3 c;
      void main(){
        float f=time*mix(11.,3.8,wing.y)+wing.x;
        float angle=sin(f)*mix(1.27,.69,wing.y);
        vec3 p=position;
        p.y+=abs(position.x)*sin(angle);
        p.x*=cos(angle);
        vec3 centre=origin;
        centre.x+=mix(.34*sin(f*.18),6.8*sin(time*.115),wing.y);
        centre.y+=mix(.19*cos(f*.35),.31*sin(time*.47+wing.x*.18),wing.y);
        centre.z+=mix(.18*cos(f*.23),.86*cos(time*.115),wing.y);
        c=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(centre+p,1.);
      }`,
    fragmentShader:`varying vec3 c; void main(){gl_FragColor=vec4(c,1.);}`
  }));
  const flock=new T.Mesh(geo,material);
  flock.name='Sky Kingdom / Flight';
  flock.frustumCulled=false;
  flock.raycast=()=>{};
  parent.add(flock);
}

// Vertical team standards and horizontal roof streamers share the wind,
// but hang from different seams. Deform only the free part of the fabric.
function royalSilk(T,own,time,wind,colour,phase,pennant){
  return own(new T.ShaderMaterial({
    side:T.DoubleSide,toneMapped:false,
    defines:{ROOF_PENNANT:pennant?1:0},
    uniforms:{time,skyWind:wind,ink:{value:new T.Color(colour).convertLinearToSRGB()},
      phase:{value:phase},response:{value:0}},
    vertexShader:`
      uniform vec3 skyWind;
      uniform float time,phase,response;
      varying vec2 clothUV;
      varying float fold;
      void main(){
        vec3 p=position;
        vec3 origin=modelMatrix[3].xyz;
        #if ROOF_PENNANT
          origin=instanceMatrix[3].xyz;
          float freeEdge=uv.x;
          float across=uv.y;
        #else
          float freeEdge=1.-uv.y;
          float across=uv.x;
        #endif
        float gust=skyWind.z;
        float wave=dot(origin.xz,vec2(1.09,.47))+phase;
        float crest=wave+6.7*freeEdge-3.32*time+1.6*across;
        float roll=sin(crest)+.31*sin(1.94*crest+2.4*across);
        float tension=freeEdge*freeEdge;
        #if ROOF_PENNANT
          p.x-=.059*tension*gust*(1.+cos(crest));
          p.y+=freeEdge*(.056*roll*gust-.125*(1.-gust));
          p.z+=freeEdge*gust*(.18*roll+.36*skyWind.y);
          vec4 local=instanceMatrix*vec4(p,1.);
        #else
          float flute=7.5*across+phase+freeEdge*1.84;
          float side=dot(normalize(modelMatrix[0].xz),skyWind.xy);
          p.x+=freeEdge*(.105*gust*side+.028*gust*cos(crest)+.075*response);
          p.y+=tension*(.036*gust*(1.+sin(crest))+.205*(1.-abs(2.*across-1.)));
          p.z+=freeEdge*(.062*sin(flute)+.123*roll*gust+.104*response);
          vec4 local=vec4(p,1.);
        #endif
        fold=.89+.15*gust*cos(crest)+.115*cos(9.2*across+freeEdge*3.+gust*roll);
        clothUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*local;
      }`,
    fragmentShader:`
      varying vec2 clothUV;
      varying float fold;
      uniform vec3 ink;
      void main(){
        vec2 p=abs(clothUV-.5);
        float h=clothUV.y;
        float feather=clamp(fwidth(h)*.64,.002,.069);
        float seam=.5-max(p.x,p.y);
        float rim=1.-smoothstep(.035-feather,.035+feather,seam);
        float stitch=(1.-smoothstep(.004,.009+feather,abs(seam-.076)))
                    *(1.-smoothstep(.012,.043,feather));
        #if ROOF_PENNANT
          float cut=abs(clothUV.x-.36)*1.9+p.y;
          float motif=1.-smoothstep(.20-feather,.20+feather,cut);
        #else
          // Three tips and a separate band keep the crest legible at play size.
          float width=.217+.32*(h-.48);
          float top=.702-.161*sin(10.75*p.x);
          float motif=smoothstep(.449-feather,.449+feather,h)
                     *(1.-smoothstep(top-feather,top+feather,h))
                     *(1.-smoothstep(width-feather,width+feather,p.x));
          float band=(1.-smoothstep(.021,.021+feather,abs(h-.393)))
                    *(1.-smoothstep(.21,.21+feather,p.x));
          float stud=1.-smoothstep(.043,.043+feather,p.x+abs(h-.278)*1.4);
          motif=max(motif,max(band,stud));
        #endif
        float embroidery=max(max(rim,.8*stitch),motif);
        vec3 thread=mix(vec3(.96,.53,.081),vec3(1.,.975,.59),h);
        vec3 silk=ink*(.78+.22*h)*fold;
        vec3 trim=thread*(.98+.27*(fold-.81));
        gl_FragColor=vec4(mix(silk,trim,embroidery),1.);
      }`
  }));
}

function banner(T,own,parent,time,wind,cloth,colour,phase){
  const mat=royalSilk(T,own,time,wind,colour,phase,false);
  const m=new T.Mesh(cloth,mat);
  m.name='Sky Kingdom / Standard';
  m.position.set(.39,-.56,0);
  m.raycast=()=>{};
  parent.add(m);
  return mat.uniforms.response;
}

// Rest coordinates are local to the finial. The swallowtail is geometry,
// not an alpha cutout, and all six flags fit in one additional draw.
function pennants(T,own,vista,time,wind,sites,radius){
  const cloth=own(new T.PlaneGeometry(1,1,12,6));
  const {uv,position}=cloth.attributes;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i);
    position.setXYZ(i,u*(.884-.221*(1.-Math.abs(2*v-1))),3.085+.392*v,.012);
  }
  cloth.computeBoundingSphere();
  cloth.boundingSphere.radius+=.62;
  const mat=royalSilk(T,own,time,wind,0x18459b,.42,true);
  const row=own(new T.InstancedMesh(cloth,mat,sites.length));
  const scale=new T.Vector3().setScalar(radius),m=new T.Matrix4();
  sites.forEach((site,i)=>row.setMatrixAt(i,m.copy(site).scale(scale)));
  row.name='Sky Kingdom / Pennants';
  row.raycast=()=>{};
  vista.add(row);
}

// Repeat the entire colonnade as a prefab. Its many small columns, roof
// ribs and mullions have fixed transforms in the parent's local space.
// Keep lit and unlit surfaces distinct, and skip articulated descendants.
function rigidShapes(T,own,light,time){
  const cache=new Map(),materials=new Map();
  const matrix=new T.Matrix4(),normal=new T.Matrix3(),p=new T.Vector3(),c=new T.Color();
  function join(parts,inv,architectural){
    const details=[];
    const vertices=[],normals=[],colours=[],indices=[];
    for(const part of parts){
      const g=part.geometry,offset=vertices.length/3;
      const a=g.attributes;
      matrix.multiplyMatrices(inv,part.matrixWorld);
      normal.getNormalMatrix(matrix);
      c.set(part.userData.tint);
      for(let i=0;i<a.position.count;i++){
        p.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
        vertices.push(p.x,p.y,p.z);
        p.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
        normals.push(p.x,p.y,p.z);
        colours.push(c.r,c.g,c.b);
        if(architectural){
          const {carving,bay}=part.userData;
          const surface=carving&&Math.abs(a.normal.getY(i))<.7;
          if(surface||bay)details.push(a.uv.getX(i),a.uv.getY(i),carving||bay);
          else details.push(0,0,0);
        }
      }
      const count=g.index?g.index.count:a.position.count;
      for(let i=0;i<count;i++)indices.push(offset+(g.index?g.index.getX(i):i));
    }
    const g=own(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    if(architectural)g.setAttribute('detailUV',new T.Float32BufferAttribute(details,3));
    g.setIndex(indices);
    return g;
  }
  return (root,parts,inv,shadows)=>{
    const name=root.userData.skyAssembly;
    if(!name)return false;
    if(!cache.has(name)){
      const set=[];
      for(const src of new Set(parts.map(p=>p.material))){
        const architecture=name==='Palace'||name==='Pavilion';
        const key=architecture?(src.isMeshPhongMaterial?'facade':'glass'):src;
        if(!materials.has(key)){
          const mat=own(src.clone());
          mat.vertexColors=true;
          mat.customProgramCacheKey=src.customProgramCacheKey;
          mat.onBeforeCompile=src.onBeforeCompile;
          if(key==='facade')polishFacade(mat,src.onBeforeCompile,light);
          if(key==='glass')lanternGlass(mat,time);
          materials.set(key,mat);
        }
        set.push([join(parts.filter(p=>p.material===src),inv,architecture),materials.get(key)]);
      }
      cache.set(name,set);
    }
    for(const [g,material] of cache.get(name)){
      const m=new T.Mesh(g,material);
      m.name='Sky Kingdom / '+name;
      m.receiveShadow=m.castShadow=shadows&&material.isMeshPhongMaterial;
      root.add(m);
    }
    return true;
  };
}

export function createSkyGardens(T,{own,board,vista,sky,low,invalidate}){
  const {time,sun,sunKey,sunDrift}=sky;
  const light={sunKey,sunDrift,sunReady:sky.ready,sunMap:sky.cloudMap};
  const sites=[];
  const wind={value:new T.Vector3()};
  const material=terrainMaterial(T,own,time,wind,low,invalidate,light,sites);
  const home=terrainBatch(T,own,board,material,'Gardens');
  const distant=terrainBatch(T,own,vista,material,'Palace cliffs');
  const cloth=own(new T.PlaneGeometry(.74,1.12,18,12));
  const falls=[];
  let id=0,lastSlope,crownScale=1;
  return {
    combine:rigidShapes(T,own,light,time),
    updateWind(){
      const t=time.value;
      if(!t){wind.value.set(0,0,0);return;}
      const heading=.41+.19*sin(t*.38)+.066*sin(t*.93);
      const force=.71+.19*sin(t*.82)+.1*cos(t*1.93);
      wind.value.set(cos(heading),sin(heading),force*Math.min(1,t*1.5));
    },
    fitCrown(centre,camera){
      // The rear lane starts at z=-1.5. Keep each rotating vertex below
      // the ray to the inner lip at tile height, even at its furthest yaw.
      const eye=camera.position;
      const horiz=Math.max(0.01,Math.hypot(eye.x,eye.z));
      const slope=Math.max(0,(eye.y-.04)/(horiz+1.48));
      if(!Number.isFinite(slope))return 1;
      if(slope!==lastSlope){
        lastSlope=slope;
        let rise=0;
        for(const mesh of centre.children){
          if(!mesh.isMesh)continue;
          const p=mesh.geometry.attributes.position;
          for(let i=0;i<p.count;i++){
            const radius=Math.hypot(p.getX(i),p.getZ(i));
            rise=Math.max(rise,p.getY(i)+slope*radius);
          }
        }
        const raw=rise>0?(.04+1.48*slope)/rise:1;crownScale=Number.isFinite(raw)?Math.max(0.45,Math.min(1,raw)):1;
      }
      return crownScale;
    },
    camp(x,z,colour){
      const anchor=new T.Vector3(x,z,1);
      home.site(sites.push(anchor)-1);
      garden(T,home,randomStream(1531+id++),x,-.015,z,2.57,colour,low);
      return anchor;
    },
    palace(x,y,z,r,domeRadius){
      distant.site(sites.push(new T.Vector3(x,z,r*domeRadius))-1);
      const ground=y+.11*r;
      garden(T,distant,randomStream(3521+id++),x,ground,z,1.46*r,null,low);
      const trees=randomStream(40319+id);
      for(const side of [-1,1])for(let k=0;k<3;k++){
        cypress(distant,trees,x+side*(1.23-.22*k)*r,ground,z-(.12+.375*k)*r,r,low);
      }
    },
    flag(parent,c){return banner(T,own,parent,time,wind,cloth,c,++id);},
    pennants(matrices,radius){pennants(T,own,vista,time,wind,matrices,radius);},
    waterfall(origin,w,h){
      const point=origin.getWorldPosition(new T.Vector3());
      const k=origin.getWorldScale(new T.Vector3()).y;
      falls.push({point,w,h,k});
    },
    finish(){
      home.finish();distant.finish();
      const weather={time,sun,skyWind:wind,detail:material.userData.terrain,
        textureReady:material.userData.terrainReady};
      cloudBanks(T,own,vista,weather,low,invalidate);
      cascades(T,own,vista,weather,falls,low);
      spray(T,own,vista,weather,falls,low);
      wildlife(T,own,vista,time,low);
    }
  };
}
