// Royal Memory scenery. The match, its projection and all picking of riders
// belong to Board3D. Only the local player sees these cosmetic interactions.
import * as T from '/vendor/three.module.js';
import {createSkyGardens} from './sky-kingdom.js?v=8.17.56';

const PI=Math.PI, TAU=2*PI, {sin,cos}=Math;
const gold=0xf6ad36, bronze=0x804023, brass=0xffda76, ink=0x14172c, cream=0xffeed2;
const teams={red:0xd31932,green:0x009953,blue:0x085dda,yellow:0xffb209};
const palettes={
  'dragon-board':[0xe9c693,0xffb44a,0x231e32],
  classic:[0xfff2d9,0xe5a43a,0x403451],
  ocean:[0xffdfaa,0xa07542,0x396566], neon:[0xe4e3ff,0xe69f5f,0x234265],
  royal:[0xfff3e6,gold,0xa695b8], desert:[0xedd6ac,bronze,0x311825],
  wood:[0xc6a89d,0x56404b,0x332432]
};

// Sky Kingdom uses the far depth of the entire viewport. This leaves the
// board projection, depth buffer and the world-space picking plane independent.
function royalSky(b,own,disposed){
  const uniforms={
    time:{value:0},strike:{value:new T.Vector3(0,0,-100)},
    sun:{value:new T.Vector2(.488,.844)},aspect:{value:1},ready:{value:0},cloudMap:{value:null},
    sunKey:{value:new T.Vector3(-1.2,18,-9)},sunDrift:{value:0}
  };
  if(typeof document.createElementNS==='function'){
    const texture=own(new T.TextureLoader().load('/assets/realms/sky-light-v1.webp',()=>{
      if(disposed()||b.disposed)return;
      uniforms.ready.value=1;
      b.dirty=true;
    }));
    // Raw linear lighting data. The untextured sky is visible while loading.
    texture.wrapS=T.RepeatWrapping;
    uniforms.cloudMap.value=texture;
  }
  return new T.ShaderMaterial({
    uniforms,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 screenUV;
      void main(){
        screenUV=uv;
        gl_Position=vec4(uv*2.-1.,1.,1.);
      }`,
    fragmentShader:`
      varying vec2 screenUV;
      uniform float aspect, time, ready, sunDrift;
      uniform vec2 sun;
      uniform sampler2D cloudMap;

      // The texture stores premultiplied sun and depth through a cloud volume.
      // Tint each depth layer separately to retain warm rims and cool interiors.
      vec3 bank(vec3 sky, vec2 uv, float haze, float warm) {
        vec3 s=texture2D(cloudMap,uv).rgb;
        float opacity=s.g;
        float lit=clamp(s.r/max(.01,opacity),0.,1.);
        float depth=s.b/max(.01,opacity);
        vec3 ambient=mix(vec3(.265,.384,.642),vec3(.68,.54,.64),warm);
        vec3 rim=mix(vec3(1.03,1.01,.99),vec3(1.12,.92,.665),warm);
        vec3 col=mix(ambient,rim,smoothstep(.03,1.,lit));
        col+=vec3(.1,.05,.02)*pow(lit,3.)*warm;
        col=mix(col,sky,clamp(haze+.26*depth,0.,.9));
        return mix(sky,col,opacity*ready);
      }

      void main(){
        vec2 uv=screenUV;
        float wide=smoothstep(.62,1.58,aspect);
        float horizon=mix(.775,.735,wide);
        float y=uv.y-horizon;
        vec2 rel=(uv-sun)*vec2(aspect,1.);
        float radius=mix(.027,.046,wide)*min(aspect,1.);
        float d=length(rel);
        float glowDist=d/max(.54,min(aspect,1.));
        float warmth=exp(-glowDist*1.65);
        float breeze=time*.002;
        vec3 blue=mix(vec3(.55,.794,.937),vec3(.104,.393,.70),
                      smoothstep(.02,.283,y));
        vec3 glow=mix(vec3(1.,.655,.489),vec3(1.,.883,.643),warmth);
        vec3 sky=mix(glow,blue,smoothstep(.0,.147,y));
        sky=mix(sky,vec3(.25,.553,.84),smoothstep(0.,.43,-y));
        // Wind streaks in the upper sky.
        float x=(uv.x-.5)*max(.675,aspect);
        vec3 veil=texture2D(cloudMap,vec2(x*.73+.4-breeze,y*3.+.056*sin(x*8.)+.068)).rgb;
        sky+=vec3(.17,.14,.12)*veil.r*ready*smoothstep(.038,.19,y);
        sky+=vec3(.13,.065,.027)*exp(-glowDist*5.);

        // Different cloud heights, scales and speeds for aerial perspective.
        float tower=abs(uv.x-.5)*mix(1.16,2.,wide);
        sky=bank(sky,vec2(x*.85+.225-breeze*.31,y*3.2+.54),.54,warmth);
        sky=bank(sky,vec2(x*.604+.79-breeze*.6,y*1.84+.782-.235*tower*tower),.27,warmth);
        sky=bank(sky,vec2(x*.4+.105-breeze,y*1.34+.998-.17*tower*tower),.13,warmth);
        sky=bank(sky,vec2(x*.57+.515-breeze*1.65,uv.y*1.54+.055),.07,.72*warmth);
        sky=bank(sky,vec2(x*.33+.23-breeze*2.4,uv.y*.985+.464-.115*tower*tower),.02,.53*warmth);

        // Sample two wind-driven layers along the ray angle. Filtering the
        // light field keeps thin gaps soft as they cross the solar disc.
        vec2 axis=rel/max(d,.0001);
        float az=axis.x*.39;
        float passage=texture2D(cloudMap,vec2(.43+az-sunDrift,.329+.052*axis.y),2.4).r;
        float dust=texture2D(cloudMap,vec2(.151+az*1.67-sunDrift*1.34,.196),1.6).r;
        float shaft=smoothstep(.642,.955,passage*.71+dust*.29);
        float cone=smoothstep(.065,.6,-axis.y)*smoothstep(1.08,3.,d/radius)
                  *(1.-smoothstep(.32,1.05,glowDist))*ready;
        float depth=exp(-glowDist*2.16);
        sky*=1.-vec3(.21,.18,.096)*(1.-shaft)*cone*depth;
        sky+=vec3(1.,.746,.407)*shaft*cone*depth*.248;
        // Preserve the white core and amber rim without washing the horizon.
        sky+=vec3(.36,.126,.028)*exp(-glowDist*6.8);
        float halo=exp(-max(0.,d/radius-1.)*1.92);
        sky=mix(sky,vec3(1.,.82,.462),.83*halo);
        float edge=max(.00025,fwidth(d));
        float disc=1.-smoothstep(radius-edge,radius+edge,d);
        sky=mix(sky,mix(vec3(1.,1.,.951),vec3(1.,.937,.702),smoothstep(.53,1.,d/radius)),disc);
        sky*=1.-.22*(1.-smoothstep(0.,.25,uv.y));
        gl_FragColor=vec4(sky,1.);
      }`
  });
}

// Water, currents, hot basalt and midnight enamel, in world units.
// CX_CALDERA_P112. The cold crust and the cloud field share one tileable LUT.
// No render targets, lights, extra texture loaders or changes to the game camera.
function caldera(b,own,closed){
  const lut=new T.DataTexture(new Uint8Array([22,122,132,117]),1,1,T.RGBAFormat);
  own(lut);
  lut.wrapS=lut.wrapT=T.RepeatWrapping;
  lut.magFilter=T.LinearFilter;
  lut.minFilter=T.LinearMipmapLinearFilter;
  lut.generateMipmaps=true;
  lut.needsUpdate=true;
  const stop=new AbortController();
  const u={
    time:{value:0},strike:{value:new T.Vector3(0,0,-100)},field:{value:lut},
    detail:{value:b.low?0:2},ready:{value:0}
  };
  const crustGLSL=`
    vec3 cooled(vec2 p){
      vec2 uv=mat2(.93,.37,-.37,.93)*p*.046+vec2(.31,.16);
      vec4 bed=texture2D(field,uv);
      // CX_MAGMA_P113. The channel mask stays anchored while two layers of
      // liquid carry cooling crust through it. Reuse the existing packed LUT.
      float ash=bed.g, energy=bed.r;
      float pulse=.5+.5*sin(7.*bed.b-1.08*time);
      float current=bed.a, flecks=bed.g;
      if(detail>.5){
        vec2 drift=vec2(.016,-.026)*time;
        vec4 streams=texture2D(field,uv*1.49-drift+vec2(.073*bed.b,.022*bed.a));
        current=streams.a;
        flecks=streams.g;
      }
      if(detail>1.5){
        vec4 eddy=texture2D(field,uv*3.32+vec2(-.049,.043)*time+.031*current);
        current=mix(current,eddy.a,.34);
        ash+=.19*(eddy.g-.5)*energy;
      }
      if(ready<.5){
        float f=sin(.96*p.x+sin(1.37*p.y))+sin(.83*p.y+.5*sin(p.x*2.));
        energy=.76*(1.-smoothstep(.015,.29,abs(f)));
        ash+=.11*sin(f*4.);
      }
      float slab=smoothstep(.51,.79,.67*current+.33*flecks+.21*bed.a-.05);
      float hot=energy*(.69+.19*pulse+.31*current+.15*(bed.a-.5));
      hot*=1.-.83*slab*smoothstep(.15,.7,energy);
      vec3 cold=mix(vec3(.047,.036,.063),vec3(.275,.188,.215),ash*ash);
      vec3 c=cold+vec3(.32,.041,.004)*smoothstep(.004,.24,energy);
      c=mix(c,vec3(.76,.105,.018),smoothstep(.16,.44,hot));
      c=mix(c,vec3(1.,.391,.047),smoothstep(.36,.76,hot));
      c+=vec3(.045,.405,.205)*smoothstep(.66,1.04,hot);
      return c*(.82+.18*smoothstep(3.,9.,length(p)));

    }
  `;
  const mat=new T.ShaderMaterial({
    uniforms:u,depthWrite:false,toneMapped:false,fog:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        vec2 screen=uv*2.-1.;
        vec2 lens=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        ray=vec3((screen+projectionMatrix[2].xy)/lens,-1.)*mat3(viewMatrix);
        gl_Position=vec4(screen,1.,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D field;
      uniform float time,detail,ready;
      uniform vec3 strike;
      ${crustGLSL}
      vec3 dusk(vec3 d){
        float h=d.y;
        vec2 uv=normalize(d.xz+vec2(.00001))*.46;
        uv=uv*(1.-.92*h)+vec2(.003*time,.001*time);
        float n=texture2D(field,uv).b;
        if(detail>.5)n=mix(n,texture2D(field,uv*2.7-vec2(time*.014,0.)).b,.28);
        float sun=pow(max(0.,dot(d,normalize(vec3(-.61,.12,-1.)))),6.);
        float glow=1.-smoothstep(-.37,.34,h+.27*n-.185);
        vec3 haze=mix(vec3(.16,.101,.205),vec3(1.,.434,.156),glow);
        haze+=vec3(.235,.14,.044)*sun;
        float ash=smoothstep(.24,.7,n+h*.36);
        return haze*(1.-.47*ash)+vec3(.058,.026,.060)*ash;
      }
      void main(){
        vec3 d=normalize(ray);
        vec2 p=cameraPosition.xz+d.xz*((cameraPosition.y+3.4)/max(.002,-d.y));
        float radius=length(p);
        float mist=smoothstep(13.,26.,radius);
        if(d.y>=0.||mist>=1.){gl_FragColor=vec4(dusk(d),1.);return;}
        vec3 c=cooled(p);
        float age=time-strike.z;
        if(age>=0.&&age<1.)c+=vec3(.4,.136,.022)*(1.-age)*(1.-smoothstep(.0,.37,abs(length(p-strike.xy)-age*4.)));
        if(mist>0.)c=mix(c,dusk(d),mist);
        gl_FragColor=vec4(c,1.);
      }`
  });
  mat.userData.crust=crustGLSL;
  mat.addEventListener('dispose',()=>stop.abort());
  if(typeof window.fetch==='function'){
    window.fetch('/assets/realms/caldera-field-v1.bin',{signal:stop.signal})
      .then(r=>{if(!r.ok)throw Error('field unavailable');return r.arrayBuffer();})
      .then(raw=>{
        if(closed()||b.disposed||stop.signal.aborted)return;
        if(raw.byteLength!==512*512*4)throw Error('field size');
        const loaded=own(new T.DataTexture(new Uint8Array(raw),512,512,T.RGBAFormat));
        loaded.wrapS=loaded.wrapT=T.RepeatWrapping;
        loaded.magFilter=T.LinearFilter;loaded.minFilter=T.LinearMipmapLinearFilter;
        loaded.generateMipmaps=true;loaded.needsUpdate=true;
        u.field.value=loaded;u.ready.value=1;b.dirty=true;
      }).catch(()=>{if(!stop.signal.aborted)console.warn('[CROWNIX] Caldera fallback');});
  }
  return mat;
}

// A continuous 360-degree caldera. The lower skirt meets the projected floor
// outside the playable radius. No random draws from the gameplay generator.
function calderaRim(b,own,vista,surface){
  const u=surface.uniforms;
  const N=b.low?140:224,rows=[11.8,12.6,13.4,14,14.8,15.5,16.2,17,17.7,18.4,19.1,19.8,20.5,21.2,22,23.5,25,27,29,31,34,37,41];
  const xyz=[],land=[],indices=[],vents=[],tau=Math.PI*2;
  const {sin,cos,abs,max,min}=Math;
  const peaks=[1,5,8,13,16,20,23,26].map((i,k)=>{
    const a=tau*i/28,r=rows[8+(k*7)%6],h=3.7+.84*cos(k*5.);
    return [sin(a)*r,cos(a)*r,h];
  });
  for(let j=0;j<rows.length;j++)for(let i=0;i<N;i++){
    const a=tau*i/N;
    const shore=.81*sin(11*a)+.45*cos(19*a)+.33*sin(33*a)+.14*sin(73*a);
    const r=rows[j]+shore*(1.-T.MathUtils.smoothstep(rows[j],11.8,17.7)),x=r*sin(a),z=r*cos(a);
    const crags=.55*sin(13*a+r*.84)+.32*cos(31*a-r*.55)+.18*sin(61*a+r)+.14*sin(i*73+j*42);
    const inner=1.5+.7*sin(9*a)+crags;
    const outer=1.36+1.18*cos(a*8+1.8)+crags*1.16+.82*abs(sin(22*a));
    const fade=T.MathUtils.smoothstep(rows[j],11.8,16.2);
    let h=fade*(inner+.18*crags)+T.MathUtils.smoothstep(r,21,34)*outer;
    let ember=0,phase=0;
    for(let k=0;k<peaks.length;k++){
      const [px,pz,top]=peaks[k],dx=x-px,dz=z-pz;
      const dist=Math.hypot(dx,dz),ang=Math.atan2(dx,dz);
      if(dist>6.6)continue;
      const fold=sin(ang*9+.42*dist)+.53*cos(ang*17+.56*dist);
      const cone=top-max(0,dist-.7)*.76+min(1,dist*.5)*(.29*fold+.24*crags);
      if(cone<h)continue;
      phase=k*1.73;
      h=cone;
      ember=max(1-T.MathUtils.smoothstep(dist,.46,1.16),
        T.MathUtils.smoothstep(-fold,.44,1.25)*(1-T.MathUtils.smoothstep(dist,.67,5.6)));
    }
    const y=-3.4+max(0,h)*fade;
    xyz.push(x,y,z);land.push(ember,r,phase);
    if(j){
      const v=j*N+i,w=j*N+(i+1)%N;
      indices.push(v-N,w-N,v,v,w-N,w);
    }
  }
  const geom=own(new T.BufferGeometry());
  geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geom.setAttribute('land',new T.Float32BufferAttribute(land,3));
  geom.setIndex(indices);
  const rock=own(new T.ShaderMaterial({
    uniforms:u,toneMapped:false,side:T.DoubleSide,fog:false,
    vertexShader:`
      attribute vec3 land;
      varying vec3 p,ridge;
      void main(){
        p=position;ridge=land;
        // Keep near slopes below the sightline at the lowest allowed pitch.
        float farSide=smoothstep(-.68,.2,-dot(normalize(cameraPosition.xz+vec2(.0001)),position.xz/land.y));
        p.y=-3.4+(position.y+3.4)*mix(.35,1.,farSide);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p,ridge;
      uniform sampler2D field;
      uniform float time,detail,ready;
      ${surface.userData.crust}
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec4 t=texture2D(field,p.xz*.064+p.y*.025);
        float slope=max(0.,dot(n,normalize(vec3(-.6,.41,-.69))));
        float back=1.-abs(n.y);
        float rough=t.g;
        if(detail>1.5)rough+=.39*(texture2D(field,p.xz*.239+p.y*.094).a-.47);
        vec3 c=vec3(.088,.057,.103)+vec3(.136,.077,.082)*rough*rough;
        c+=vec3(.23,.085,.055)*(slope*.76+back*.27)*(.62+rough*.62);
        float plume=pow(max(0.,sin(time*.69+ridge.z)),12.);
        float veins=ridge.x*(.81+.19*sin(4.*p.y+time*1.7)+.39*t.a+plume*.28);
        veins+=smoothstep(.11,.42,ridge.x)*smoothstep(.42,.72,t.a)*.34;
        c+=vec3(.42,.062,.009)*veins+vec3(.75,.36,.042)*smoothstep(.53,.97,veins);
        c+=vec3(.21,.053,.016)*(1.-smoothstep(-3.4,-2.1,p.y))*(t.b+.12);
        if(p.y<-2.82){
          float edge=smoothstep(.005,.46,p.y+3.4+.19*(rough-.5)*smoothstep(.005,.1,p.y+3.4));
          c=mix(cooled(p.xz),c,edge);
        }
        float haze=smoothstep(15.,39.,ridge.y);
        c=mix(c,vec3(.593,.223,.192)+vec3(.293,.134,.106)*(t.b-.4),haze*.95);
        gl_FragColor=vec4(c,1.);
      }`
  }));
  const rim=new T.Mesh(geom,rock);
  rim.name='Caldera / Ridge';rim.raycast=()=>{};vista.add(rim);
  // One point draw for intermittent bursts. Gravity and wind run on the GPU.
  for(let i=0;i<32;i++)for(let k=0;k<peaks.length;k++){
    const [x,z,h]=peaks[k];
    const a=i*2.39996+k,s=.33+.87*abs(sin(i*77.+k));
    vents.push(x,h-3.4,z,cos(a)*s,sin(a)*s,k*1.73+.22*sin(i*5.));
  }
  const particles=own(new T.BufferGeometry()),data=new T.InterleavedBuffer(new Float32Array(vents),6);
  particles.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0));
  particles.setAttribute('launch',new T.InterleavedBufferAttribute(data,3,3));
  const fire=own(new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`
      attribute vec3 launch;
      uniform float time;
      varying float bright;
      void main(){
        float cycle=mod(.69*time+launch.z-1.29,6.28318);
        float t=cycle*1.449;
        bright=(1.-smoothstep(.66,1.45,t))*step(.001,time);
        vec3 p=position;
        float side=smoothstep(-.68,.2,-dot(normalize(cameraPosition.xz+vec2(.0001)),normalize(p.xz)));
        p.y=-3.4+(p.y+3.4)*mix(.35,1.,side);
        p.xz+=launch.xy*t*1.4;
        p.y+=t*(3.2+2.3*length(launch.xy)-4.05*t);
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=bright>0.?projectionMatrix*v:vec4(2.,2.,2.,1.);
        gl_PointSize=clamp(82./max(1.,-v.z),1.,4.);
      }`,
    fragmentShader:`
      varying float bright;
      void main(){
        vec2 q=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.44,.103,bright*max(0.,1.-4.*dot(q,q)));
      }`
  }));
  const sparks=new T.Points(particles,fire);
  sparks.name='Caldera / Vents';sparks.frustumCulled=false;sparks.raycast=()=>{};vista.add(sparks);
  const panel=b.canvas.closest?.('#keep-scene')||document.getElementById?.('keep-scene');
  let last=null;
  return paused=>{
    const raw=panel?.dataset?.cxWorldQuality;
    if(raw!==last){
      last=raw;
      let quality=4;
      if(raw)try{
        const q=JSON.parse(raw);
        if(q.realm==='wood'&&Number.isFinite(q.level))quality=q.level;
      }catch{}
      u.detail.value=b.low||quality<2?0:quality<4?1:2;
      particles.setDrawRange(0,[64,128,256][u.detail.value]);
    }
    sparks.visible=!paused;
  };
}

// CX_CASCADES_P113. All eight falls share a mesh, a spray pass and one
// translucent surface. The supports remain in the original moving wall.
function magmaFalls(own,cliff,vista,surface,sources){
  const u=surface.uniforms;
  const floor=-3.4,sections=12,sides=8;
  const rock=[],uvs=[],indices=[],mist=[],tags=[],quads=[],droplets=[],launch=[];
  const dat=(a,v)=>a.push(...v);
  const vert=(a,x,y,z)=>a.push(x,y,z);
  const shape=(positions,parameters,index)=>{
    const g=own(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('magma',new T.Float32BufferAttribute(parameters,3));
    if(index)g.setIndex(index);
    return g;
  };
  function patch(x,y,z,w,h,tag,vertical=false){
    const base=mist.length/3;
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      vert(mist,x+a*w,y+(vertical?b*h:0),z+(vertical?0:b*h));
      vert(tags,a,b,tag);
    }
    dat(quads,[base,base+1,base+2,base,base+2,base+3]);
  }
  const outlets=[];
  sources.forEach(({lip,tilt},i)=>{
    const seed=(i*.618034+.132)%1,width=.288+.108*cos(5.*i);
    const lean=i===0 ? .47 : .22*sin(i*4.13),reach=i===0?2.12:1.46+.17*sin(i*2.2);
    // t is elapsed fall time. The vertical displacement is quadratic, so
    // successive hot bands spread out and accelerate as they descend.
    for(let j=0;j<=sections;j++){
      const t=j/sections;
      const s=Math.max(0,(t-.16)/.84);
      const z=lip.z-.1+reach*(.32*T.MathUtils.smoothstep(t,0,.168)+.68*t);
      const x=lip.x+lean*t*t+.046*sin(9.*t+seed*11.)*t;
      const y=lip.y+.089+(floor-.075-lip.y-.089)*(.09*s+.91*s*s);
      const w=width*(1.03-.44*s+.31*s**8)*(.98+.08*sin(14.*t+seed*12.));
      const base=rock.length/3;
      for(let c=0;c<sides;c++){
        const a=c*TAU/sides,b=cos(a),thick=sin(a)*(.076+.043*(1.-s));
        const arc=Math.min(1,s*6);
        vert(rock,x+w*b,y+tilt*b*w*(1.-s)+thick*(1.-arc),z+thick*arc);
        vert(uvs,b,t,seed);
        if(j>0){
          const k=base+c,l=base+(c+1)%sides;
          dat(indices,[k-sides,l-sides,k,k,l-sides,l]);
        }
      }
      if(j===sections){
        outlets.push([x,z,seed]);
        patch(x,floor+.038,z,1.25,1.04,seed);
        patch(x,floor+.53,z+.19,.86,1.16,2+seed,true);
      }
    }
    patch(lip.x,lip.y+.012,lip.z+.42,width*2.65,.72,1+seed,true);
    patch(lip.x+lean*.34,(lip.y+floor)*.5,lip.z+reach*.75,width*2.65,
          (lip.y-floor)*.64,3+seed,true);
  });
  for(let j=0;j<18;j++)for(const [x,z,seed] of outlets){
    const a=j*2.39996+seed*10;
    vert(droplets,x,floor+.04,z);
    vert(launch,cos(a),sin(a),(seed+j*.382)%1);
  }
  function layer(g,name,options,points=false){
    const mat=own(new T.ShaderMaterial({uniforms:u,toneMapped:false,fog:false,side:T.DoubleSide,...options}));
    const o=points?new T.Points(g,mat):new T.Mesh(g,mat);
    o.name='Caldera / '+name;
    o.raycast=()=>{};
    cliff.add(o);
    return o;
  }
  const falling=shape(rock,uvs,indices);
  falling.computeBoundingSphere();falling.boundingSphere.radius+=.2;
  layer(falling,'Cascades',{
    vertexShader:`
      attribute vec3 magma;
      varying vec3 v;
      varying vec3 at;
      uniform float time;
      void main(){
        v=magma;
        vec3 p=position;
        float fall=max(0.,(magma.y-.16)/.84);
        p.y-=modelMatrix[3].y*(.09*fall+.91*fall*fall);
        float a=6.28*(magma.y*1.8-time*.82+magma.z*2.);
        float gain=smoothstep(.15,.47,magma.y)*(.3+.7*magma.y);
        p.x+=gain*(.038*sin(a)+magma.x*.024*sin(2.*a));
        p.z+=gain*.024*sin(1.7*a);
        at=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      }`,
    fragmentShader:`
      varying vec3 v,at;
      uniform float time,detail;
      uniform vec3 strike;
      uniform sampler2D field;
      void main(){
        if(at.y< -3.4)discard;
        float travel=v.y-time*(.65+.17*v.z);
        vec2 uv=vec2(.148*v.x+v.z,.31*travel);
        vec4 m=texture2D(field,uv);
        float core=.91-.41*abs(v.x);
        float ribbons=sin(9.*v.x+5.6*m.b+v.z*25.+1.01*sin(13.*travel));
        float clinker=smoothstep(.52,.79,m.g*.64+.36*m.a+.13*abs(v.x));
        float hot=core+.119*ribbons+.68*(m.a-.5)-.57*clinker+.078*sin(21.*travel+2.8*m.b);
        if(detail>.5)hot+=.34*(texture2D(field,uv*2.1+vec2(.07*m.b,-time*.045)).a-.5);
        float contact=1.-smoothstep(-3.4,-2.95,at.y);
        float pulse=(1.-smoothstep(0.,.98,abs(time-strike.z)))*(1.-smoothstep(.06,2.6,length(at.xz-strike.xy)));
        hot+=contact*.21+.2*pulse;
        vec3 c=mix(vec3(.21,.031,.022),vec3(1.,.228,.022),smoothstep(.12,.68,hot));
        c+=vec3(.19,.441,.077)*smoothstep(.57,.98,hot);
        c+=vec3(0.,.255,.383)*smoothstep(.91,1.31,hot);
        gl_FragColor=vec4(c,1.);
      }`
  });
  const veil=layer(shape(mist,tags,quads),'Thermal haze',{
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 magma;
      varying vec3 v;
      varying float level,alive;
      void main(){
        v=magma;
        vec4 p=modelMatrix*vec4(position,1.);
        float kind=floor(v.z);
        if(kind==0.||kind==2.)p.y-=modelMatrix[3].y;
        if(kind==3.)p.y-=modelMatrix[3].y*(.5-.5*v.y);
        alive=smoothstep(-3.73,-2.66,modelMatrix[3].y);
        level=p.y;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 v;
      varying float level,alive;
      uniform sampler2D field;
      uniform float time,detail;
      void main(){
        if(level< -3.4)discard;
        float seed=fract(v.z);
        float kind=floor(v.z);
        vec2 q=v.xy;
        float r=length(q);
        float beat=.85+.15*sin(4.3*time+seed*43.);
        if(kind<.5){
          vec4 n=texture2D(field,q*.144+seed+vec2(.012,-.013)*time);
          float d=r+.21*(n.b-.5)+.093*(n.a-.5);
          float wave=.5+.5*cos(22.*d-5.8*time+seed*23.);
          float e=(1.-smoothstep(.06,.94,d))*(.78+.18*wave+.57*(n.a-.41));
          vec3 c=mix(vec3(.63,.064,.009),vec3(1.,.53,.05),smoothstep(.14,.81,e));
          c+=vec3(.1,.31,.27)*(1.-smoothstep(0.,.32,d));
          gl_FragColor=vec4(c,1.-smoothstep(.14,.92,d));
        }else if(kind==2.){
          vec4 n=texture2D(field,q*vec2(.117,.19)+vec2(seed,-.094*time));
          q.x+=.27*(n.b-.49)+.14*sin(2.3*time+seed*53.)*q.y;
          float dust=smoothstep(-.58,-.39,q.y)*(1.-smoothstep(-.44,.97,q.y));
          dust*=1.-smoothstep(.07,.82,abs(q.x));
          gl_FragColor=vec4(mix(vec3(1.,.41,.09),vec3(.54,.31,.285),smoothstep(-.42,.1,q.y)),dust*beat*(.17+.51*n.b));
        }else{
          float power=kind==1.?.61:.36;
          gl_FragColor=vec4(1.,.242,.022,power*beat*pow(max(0.,1.-r),2.1));
        }
        gl_FragColor.a*=alive;
      }`
  });
  veil.renderOrder=3;
  const splatter=layer(shape(droplets,launch),'Spatter',{
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 magma;
      uniform float time;
      varying float strength;
      void main(){
        float s=magma.z;
        float age=fract(time*(.72+.33*s)+s*13.74);
        float t=age*1.18;
        vec3 p=position;
        p.y+=t*(2.27+1.78*s-4.55*t);
        p.xz+=magma.xy*(.12+t*(.51+.71*s));
        vec4 at=modelMatrix*vec4(p,1.);
        at.y-=modelMatrix[3].y;
        strength=smoothstep(-3.73,-2.66,modelMatrix[3].y)*smoothstep(-3.4,-3.32,at.y)*(1.-smoothstep(.72,.93,t));
        vec4 v=viewMatrix*at;
        gl_Position=strength>.01?projectionMatrix*v:vec4(2.,2.,2.,1.);
        gl_PointSize=clamp(64.*(1.16-age*.68)/max(1.,-v.z),1.,5.);
      }`,
    fragmentShader:`
      varying float strength;
      void main(){
        vec2 d=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.462,.064,strength*max(0.,1.-4.*dot(d,d)));
      }`
  },true);
  splatter.frustumCulled=false;splatter.renderOrder=4;
  let boil=null;
  return paused=>{
    splatter.visible=!paused;
    splatter.geometry.setDrawRange(0,u.detail.value===2?144:u.detail.value===1?80:32);
    if(!boil&&u.ready.value&&u.detail.value>0&&!paused)boil=magmaBubbles(own,vista,u);
    if(boil){
      boil.visible=!paused&&u.detail.value>0;
      boil.geometry.setDrawRange(0,Math.min(boil.geometry.index.count,u.detail.value>1?384:192));
    }
  };
}

// Probe the same world-to-texture transform as cooled(). Only place bubbles
// inside hot channels. This runs once upon texture arrival, outside gameplay.
function magmaBubbles(own,vista,u){
  const tex=u.field.value.image,xyz=[],masks=[],indices=[],sites=[];
  function energy(x,z){
    const s=Math.floor(((.93*x-.37*z)*.046+.31)*tex.width)&511;
    const t=Math.floor(((.37*x+.93*z)*.046+.16)*tex.height)&511;
    return tex.data[(t*tex.width+s)*4];
  }
  for(let i=1;i<1800&&sites.length<64;i++){
    const x=((i*.754877666)%1-.5)*25,z=((i*.569840291)%1-.5)*25;
    const r=Math.hypot(x,z);
    if(r<7.55||r>12.12||energy(x,z)<187||sites.some(p=>(p[0]-x)**2+(p[1]-z)**2<.63))continue;
    if(energy(x-.09,z)<146||energy(x+.09,z)<146||energy(x,z-.09)<146||energy(x,z+.09)<146)continue;
    sites.push([x,z]);
    const seed=i*.618034%1,width=.24+.25*seed,k=xyz.length/3;
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      xyz.push(x+a*width,-3.37,z+b*width);masks.push(a,b,seed);
    }
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const g=own(new T.BufferGeometry());
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('magma',new T.Float32BufferAttribute(masks,3));
  g.setIndex(indices);
  const mat=own(new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,fog:false,toneMapped:false,
    vertexShader:`
      attribute vec3 magma;
      uniform float time;
      varying vec3 v;
      void main(){
        float age=fract(magma.z*87.+time*(.29+.18*magma.z));
        v=vec3(magma.xy,age);
        gl_Position=age<.61?projectionMatrix*modelViewMatrix*vec4(position,1.):vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec3 v;
      void main(){
        float growth=smoothstep(0.,.32,v.z);
        float pop=smoothstep(.304,.374,v.z);
        float radius=.34*growth+.51*pop;
        float r=length(v.xy*vec2(1.04,.97));
        float soft=max(.036,fwidth(r)*.7);
        float edge=1.-smoothstep(soft,soft+.093,abs(r-radius));
        float cap=(1.-smoothstep(radius-soft,radius+soft,r))*(1.-pop);
        vec3 hue=mix(vec3(.72,.136,.01),vec3(1.,.691,.209),edge);
        hue+=vec3(.43,.398,.133)*(1.-smoothstep(.02,.15,length(v.xy-vec2(-.084,-.123))))*cap;
        float alpha=max(edge*.63,cap*.86)*growth*(1.-smoothstep(.344,.605,v.z));
        gl_FragColor=vec4(hue,alpha);
      }`
  }));
  const mesh=new T.Mesh(g,mat);
  mesh.name='Caldera / Bubbles';mesh.renderOrder=2;mesh.raycast=()=>{};vista.add(mesh);
  return mesh;
}

function horizon(mode) {
  return new T.ShaderMaterial({
    uniforms:{time:{value:0},strike:{value:new T.Vector3(0,0,-100)},cxShipPose:{value:new T.Vector3(.09,-14.5,.13)}},
    defines:{REALM:mode},toneMapped:false,transparent:(mode===0),transparent:(mode===0),
    vertexShader:`
      varying vec2 plane;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        plane=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 plane;
      uniform float time;
      uniform vec3 strike;
      uniform vec3 cxShipPose;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float t=time, age=t-strike.z;
        vec2 p=plane;
        float rip=exp(-abs(length(p-strike.xy)-age*3.)*5.)*max(0.,1.-age*.72);
        float n=noise(p*.61+t*.12), m=noise(p*1.64-n+t*.19);
        float fine=noise(p*4.+m-t*.3);
        vec3 c;
        #if REALM == 0
          // Separate bathymetry, refracted light, crest foam and sun glitter.
          vec2 q=abs(p-vec2(0.,.25));
          vec2 local=q-vec2(4.5);
          float phi=atan(local.y,local.x);
          float shore=length(local)-2.56-.087*sin(phi*5.)-.043*sin(phi*13.);
          float channel=max(min(q.x,q.y)-1.5,max(q.x,q.y)-7.5);
          float sand=clamp(1.-max(shore,.0)*.58+.15*n,0.,1.);
          float shelf=1.-smoothstep(5.,13.,length(p*vec2(.75,1.))+.87*m);
          /* CX_OCEAN_LIVING_101 */ vec2 flow=vec2(.06*t+.075*sin(t*.31),-.12*t+.055*cos(t*.27));
          float folds=noise(p*.79+flow)+.5*noise(p*1.72-flow);
          vec2 drift=p*vec2(1.45,3.25)+vec2(folds,m*.56)+flow+vec2(.14*sin(p.y*.38+t*.42),.11*cos(p.x*.46-t*.36));
          float caustic=abs(noise(drift)-.5);
          float wave=noise(drift*2.+vec2(.08*sin(t*.41),t*.65));
          float glint=noise(p*vec2(5.1,11.2)+vec2(wave,t*1.07)+folds);
          /* CX_OCEAN_WATER_93 */ c=mix(vec3(.008,.125,.335),vec3(.012,.49,.63),clamp(.72*shelf+.22*folds,0.,1.));
          c=mix(c,vec3(.045,.735,.655),clamp(.58*sand+.25*shelf,0.,1.));
          c*=.77+.28*m+.16*wave;
          c+=vec3(.055,.18,.145)*shelf*exp(-caustic*23.)*(.3+fine);
          c+=vec3(.025,.07,.105)*smoothstep(.34,.83,glint);
          // Occlusion along the stone causeway, including the inside corners.
          float sdf=max(channel,1.5-max(q.x,q.y));
          c*=1.-.54*exp(-max(sdf,0.)*3.15);
          float breakLine=shore-.21-.23*(m-.5)+.136*sin(2.13*t+phi*4.+n*4.);
          float wash=exp(-abs(breakLine)*4.)*(.14+.38*glint);
          wash+=exp(-abs(breakLine+(fine-.5)*.33)*24.)*.76;
          float lateral=abs(q.x-2.84);
          float rocks=length(vec2(lateral*1.13,p.y-8.54))-.76;
          wash+=exp(-abs(rocks+.24*(fine-.5))*5.)*glint;
          float islet=length(vec2(abs(p.x)-2.91,p.y-8.51));
          float cove=length(vec2(abs(p.x)-7.17,p.y+10.62));
          wash+=exp(-abs(cove-2.36+.83*(m-.5)+.39*(fine-.5))*9.)*.69;
          wash+=exp(-abs(islet-.88+.49*(fine-.5))*12.)*.78;
          float pool=length((p-vec2(-5.75,-9.03))*vec2(.68,1.));
          wash+=exp(-pool*pool*1.6)*(.74+sin(19.*pool-t*4.+fine)*.19);
          /* CX_OCEAN_SHIP_102 */
          vec2 cxShipDelta=p-cxShipPose.xy;
          float cxShipC=cos(cxShipPose.z);
          float cxShipS=sin(cxShipPose.z);
          vec2 ship=vec2(
            cxShipC*cxShipDelta.x-cxShipS*cxShipDelta.y,
            cxShipS*cxShipDelta.x+cxShipC*cxShipDelta.y
          );
          float hull=length(vec2(ship.x*.43,ship.y)*.45);
          c*=1.-.65*exp(-hull*hull*1.6);
          wash+=exp(-abs(hull-.92+.09*m)*13.)*smoothstep(.16,.79,glint);
          c=mix(c,vec3(.94,.985,1.),clamp(wash,0.,.92));
          c+=vec3(.92,.84,.65)*smoothstep(.81,.97,glint)*smoothstep(.28,.66,wave)*(.30+.55*smoothstep(-3.,9.,p.x));
        #elif REALM == 1
          float light=clamp(.49-.039*p.y,0.,1.);
          float shaft=p.x/(1.35+.036*p.y)+.1*m+sin(t*.32)*.31;
          float ray=pow(.5+.5*sin(shaft*3.7+.41*n),6.);
          c=mix(vec3(.008,.048,.136),vec3(.014,.498,.67),light*(.48*n+.6));
          c+=vec3(.095,.45,.53)*ray*light*(.6+.35*m);
          c+=vec3(.21,.63,.67)*pow(light,8.)*smoothstep(.54,.83,fine);
          c+=vec3(.013,.169,.24)*exp(-abs(length(abs(p)-4.5)-2.85)*2.);
        #elif REALM == 3
          c=vec3(.056,.102,.21)*(.52+n+.44*m)+vec3(.12,.19,.32)*pow(n,3.);
          c+=vec3(.56,.29,.08)*exp(-abs(length(p)-12.)*25.);
          c+=vec3(.33,.16,.05)*exp(-abs(length(abs(p)-4.5)-3.)*2.);
        #elif REALM == 6
          float smoke=noise(p*.49+vec2(.07*t,m*.62));
          float seam=abs(noise(p*.73+vec2(n,smoke)*.6)-.51);
          float sparks=exp(-seam*46.)*(.44+.31*sin(t*.78+4.*m)+.25*n);
          float halo=exp(-abs(length(abs(p)-4.5)-2.86)*3.8);
          c=mix(vec3(.034,.021,.08),vec3(.29,.046,.095),smoke*.66+n*.34);
          c+=vec3(.85,.23,.04)*(sparks*.54+halo*.43);
          c+=vec3(.69,.12,.03)*smoothstep(7.,12.,abs(p.y))*smoke;
        #elif REALM == 5
          // The sun sets behind the battlements. Mist drifts in the ravine.
          float horizon=smoothstep(-15.,-9.,p.y);
          float clouds=noise(vec2(.38,.83)*p+vec2(t*.038,m*.45));
          float mist=clouds*.54+n*.31+m*.15;
          float sun=length(p-vec2(2.6,-13.2));
          c=mix(vec3(.42,.19,.45),vec3(1.22,.55,.24),horizon);
          c+=vec3(.44,.42,.22)*mist*mist+.65*exp(-sun*.46)+.73*(1.-smoothstep(.68,.77,sun));
          c=mix(c,mix(vec3(.039,.041,.099),vec3(.68,.24,.151),mist*mist),
            smoothstep(-11.5,-7.,p.y+mist*2.));
          c+=vec3(.7,.27,.066)*exp(-abs(length(abs(p)-4.5)-2.8)*2.)*(.6+.4*n);
          c+=vec3(.28,.14,.088)*pow(max(0.,m),4.);
        #else
          float vein=abs(noise(p*.57+vec2(m,n)*.64+vec2(0.,-t*.12))-.5);
          float pulse=exp(-vein*11.)+.39*exp(-abs(fine-.5)*23.);
          float lava=smoothstep(.15,.92,pulse+.23*n);
          c=mix(vec3(.16,.047,.089),vec3(1.24,.291,.019),lava);
          c+=vec3(.72,.58,.14)*pow(pulse*.87,3.);
          c+=vec3(.63,.17,.02)*exp(-abs(length(abs(p)-4.5)-2.8)*1.6);
        #endif

        /* CX_PRO_HORIZON_V3 */
        #if REALM == 0
          float distR  = length(p);
          float hBlend = smoothstep(12., 34., distR);
          float aFade  = 1. - smoothstep(22., 44., distR);
          vec3 hzCol   = vec3(.14, .37, .55);
          vec2 sunDir  = normalize(vec2(.22, -1.));
          float sAlign = max(0., dot(normalize(p + vec2(.0001)), sunDir));
          float sunPath = pow(sAlign, 12.) * smoothstep(10., 30., distR) * (1. - smoothstep(28., 44., distR));
          hzCol += vec3(.18, .15, .10) * pow(sAlign, 6.) * smoothstep(16., 40., distR);
          c *= 1. - .05 * smoothstep(14., 30., distR);
          c += vec3(.32, .26, .16) * sunPath * (.25 + .45 * smoothstep(.2, .85, wave));
          c = mix(c, hzCol, hBlend);
          gl_FragColor = vec4(c + rip * .5 * (1. - hBlend), aFade);
        #else
          c*=1.-.34*smoothstep(7.,17.,length(p));
          gl_FragColor=vec4(c+rip*.5,1.);
        #endif
      }`
  });
}

export function createWorld(b,id) {
  const L=window.Ludo, [stone,trim,rock]=palettes[id];
  const dragon=id==='dragon-board';
  const throne=dragon||id==='classic', pirate=id==='ocean', sea=id==='neon', sky=id==='royal', clock=id==='desert', lava=id==='wood';
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const steps=[], resources=new Set(), movable=new Set(), shapes=new Map();
  /* CX_OCEAN_MEMORY_11132 */
  let cxOceanDisposed=false;
  const own=o=>{resources.add(o);return o};
  let seed=734, start=performance.now(), hit=-100, time=0;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const add=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o};
  const group=(p,...xyz)=>add(p,new T.Group(),...xyz);
  const board=group(b.root), vista=group(b.scene);
  const cxTouchPoint=new T.Vector3();
  const cxTouchPivot=new T.Vector3();
  board.name='Royal Memory / '+id;vista.name='Horizon / '+id;
  const move=(o,f)=>{
    movable.add(o);
    steps.push((t,p,age)=>f(t,p*(o.userData.response||0),age));
    return o;
  };
  const form=(key,make)=>{
    if(!shapes.has(key)) shapes.set(key,own(make()));
    return shapes.get(key);
  };
  const satin=own(new T.MeshPhongMaterial({color:0xffffff,shininess:31,specular:0x393342}));
  // Mineral grain and baked contact shading. Use the same shader for all
  // opaque instances, including on phones without a shadow map.
  const focus={value:new T.Vector4(0,0,0,0)};

  /* CX_TILE_COORD_P42 */
  const cxBoardInverse=new T.Matrix4();
  const cxTileScale={value:1};
  const cxTileInverse={value:cxBoardInverse};
  satin.onBeforeCompile=shader=>{
    shader.uniforms.focusPoint=focus;
    shader.uniforms.cxTileScale=cxTileScale;
    shader.uniforms.cxTileInverse=cxTileInverse;
    shader.vertexShader='varying vec3 worldPt;\n'+shader.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>
      #ifdef USE_INSTANCING
        worldPt=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        worldPt=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif`);
    shader.fragmentShader='uniform vec4 focusPoint; uniform float cxTileScale; uniform mat4 cxTileInverse; varying vec3 worldPt;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec3 tilePt=worldPt;',
      'if(cxTileScale>1.0)tilePt=(cxTileInverse*vec4(worldPt,1.0)).xyz;',
      'vec2 rp=tilePt.xz;',
      'vec2 delta=abs(rp)-4.5;',
      'float grit=fract(sin(dot(floor((rp+tilePt.y*.3)*74.),vec2(41.2,18.4)))*43758.545);',
      'float marble=sin(7.*rp.x+3.*rp.y+sin(rp.x*2.1)*2.+sin(rp.y*3.+grit*.46)*2.);',
      'float edge=length(delta);',
      'float occlusion=1.-.43*smoothstep(1.74,2.64,edge);',
      'if(edge<2.84&&abs(tilePt.y)<.027)diffuseColor.rgb*=occlusion*(.94+.045*marble);',
      'float rim=max(abs(fract(rp.x+.5)-.5),abs(fract(rp.y+.5)-.5));',
      'if(edge>2.84&&abs(tilePt.y-.04)<.023)diffuseColor.rgb*=1.-.61*smoothstep(.38,.486,rim);',
      'diffuseColor.rgb*=.85+.23*grit+.045*marble;',
      'if(tilePt.y<-.03)diffuseColor.rgb*=mix(.47,.9,smoothstep(-.77,0.,tilePt.y));',
      'if(edge>2.9&&abs(tilePt.y-.044)<.008){',
      '  float groove=abs(rim-.368);',
      '  diffuseColor.rgb+=vec3(.072,.044,.018)*exp(-groove*73.);',
      '}',
      'float halo=1.-smoothstep(.05,1.45,distance(worldPt,focusPoint.xyz));',
      'diffuseColor.rgb+=vec3(.82,.47,.095)*halo*focusPoint.w;'
    ].join('\n'));
  };
  if(sky){
    const baseShader=satin.onBeforeCompile;
    satin.customProgramCacheKey=()=> 'sky-marble-1';
    satin.onBeforeCompile=shader=>{
      baseShader(shader);
      shader.fragmentShader=shader.fragmentShader.replace('float marble=sin(',`
        // Filter the original high-frequency grain on the ivory stone.
        grit=mix(.5,grit,.48*(1.-smoothstep(.3,1.4,length(fwidth(rp*74.)))));
        float marble=sin(`).replace('float halo=1.-smoothstep(',`
        float pale=step(.58,diffuseColor.g)*step(.43,diffuseColor.b);
        float trace=rp.x*2.2+rp.y*1.9+.8*sin(3.2*rp.y)+.48*sin(5.*rp.x-2.*rp.y)+.05*grit;
        float vein=1.-smoothstep(.01,.075+fwidth(trace),abs(sin(trace)));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.77,.71,.67),pale*vein*.63);
        float halo=1.-smoothstep(`);
    };
  }
  /* CX_OCEAN_GRAIN_3 20261226-215303-743 */
  const cxOceanSatin=pirate?own(satin.clone()):null;
  /* CX_OCEAN_LIGHT_7 20261226-220535-863 */
  /* CX_OCEAN_QUALITY_8 */
  /* CX_OCEAN_BALANCED_83 */ const cxOceanQuality = pirate && (
    false ||
    new URLSearchParams(location.search).get('oceanQuality') !== 'low'
  );
  const cxP7=pirate&&cxOceanQuality;
  if(pirate) console.info('[CROWNIX] Ocean P8', {
    enabled:cxOceanQuality,
    originalLow:b.low,
    mode:new URLSearchParams(location.search).get('oceanQuality')||'auto'
  });
  const cxSun={value:cxP7&&new URLSearchParams(location.search).get('light7')!=='off'?1:0};
  function cxToggleSun(){
    cxSun.value=1-cxSun.value;
    b.dirty=true;
    console.info('[CROWNIX] Ocean P7',cxSun.value?'ON':'OFF');
  }
  if(pirate){
    const filtered=new URLSearchParams(location.search).get('grain')!=='raw';
    cxOceanSatin.customProgramCacheKey=()=> 'ocean-local-grain-3-'+filtered+'-sun7-'+cxP7;
    cxOceanSatin.onBeforeCompile=shader=>{
      satin.onBeforeCompile(shader);
      shader.vertexShader='varying vec3 cxLocal;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\ncxLocal=(instanceMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 cxLocal;\n'+shader.fragmentShader.replace(
        'vec2 rp=tilePt.xz;', 'tilePt=cxLocal; vec2 rp=tilePt.xz;');
      if(filtered) shader.fragmentShader=shader.fragmentShader.replace(
        'float marble=sin(',
        'vec2 cxFoot=fwidth((rp+tilePt.y*.3)*74.);\n'+
        'float cxWeight=1.-smoothstep(.35,1.2,max(cxFoot.x,cxFoot.y));\n'+
        'grit=mix(.5,grit,.78*cxWeight);\nfloat marble=sin(');
      if(cxP7){
        const mark='#include <lights_fragment_end>';
        if(shader.fragmentShader.includes(mark)){
          /* CX_OCEAN_CINEMATIC_94 */
          shader.uniforms.cxOceanSun=cxSun;

          const cxCinema94 =
            new URLSearchParams(location.search)
              .get('cinema94') !== 'off';

          if(cxCinema94){
            const cxOutputMark =
              '#include <tonemapping_fragment>';

            if(shader.fragmentShader.includes(cxOutputMark)){
              shader.fragmentShader =
                shader.fragmentShader.replace(
                  cxOutputMark,
                  [
                    cxOutputMark,
                    'vec3 cx94 = max(gl_FragColor.rgb,vec3(0.0));',
                    'vec3 cx94Safe = clamp(cx94,0.0,1.0);',
                    'vec3 cx94Curve = cx94Safe*cx94Safe*(3.0-2.0*cx94Safe);',
                    'float cx94Lum = dot(cx94Safe,vec3(0.2126,0.7152,0.0722));',
                    'float cx94Mask = smoothstep(0.04,0.20,cx94Lum)*(1.0-smoothstep(0.65,0.95,cx94Lum));',
                    'vec3 cx94Final = cx94 + (cx94Curve-cx94Safe)*0.18*cx94Mask;',
                    'gl_FragColor.rgb = mix(cx94,max(cx94Final,vec3(0.0)),cxOceanSun);'
                  ].join('\n')
                );
            }
          }
          shader.fragmentShader='uniform float cxOceanSun;\n'+shader.fragmentShader.replace(mark,[
            mark,
            '/* CX_OCEAN_COLOR_92 */ reflectedLight.directDiffuse *= mix(vec3(1.0),vec3(1.18,1.075,0.96),cxOceanSun);',
            'reflectedLight.indirectDiffuse *= mix(vec3(1.0),vec3(0.82,0.88,0.98),cxOceanSun);',
            'reflectedLight.directSpecular *= mix(vec3(1.0),vec3(1.03,0.99,0.95),cxOceanSun); reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, max(vec3(0.0),mix(vec3(dot(reflectedLight.directDiffuse,vec3(0.2126,0.7152,0.0722))),reflectedLight.directDiffuse,1.12)),cxOceanSun); reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse,max(vec3(0.0),mix(vec3(dot(reflectedLight.indirectDiffuse,vec3(0.2126,0.7152,0.0722))),reflectedLight.indirectDiffuse,1.08)),cxOceanSun);'
          ].join('\n'));
          console.info('[CROWNIX] Ocean P7 shader prepared',cxSun.value);
        }else console.warn('[CROWNIX] P7 lighting hook unavailable, P6 retained');
      }
    };
    const r=b.renderer,gl=r.getContext();
    console.info('[CROWNIX] Ocean P3',JSON.stringify({
      filtered,antialias:gl.getContextAttributes()?.antialias,
      samples:r.getRenderTarget()?null:gl.getParameter(gl.SAMPLES),
      dpr:r.getPixelRatio(),low:b.low,shadows:r.shadowMap.enabled,
      shadowType:r.shadowMap.type
    }));
  }
  const shine=own(new T.MeshBasicMaterial({toneMapped:false}));
  if(lava){satin.fog=false;shine.fog=false;}
  function part(p,g,c,x,y,z,w=1,h=1,d=1,lit=false){
    const o=add(p,new T.Mesh(g,lit?shine:satin),x,y,z);
    o.scale.set(w,h,d);o.userData.tint=c;
    return o;
  }
  const box=(p,c,x,y,z,w,h,d,l)=>part(p,form('box',()=>new T.BoxGeometry()),c,x,y,z,w,h,d,l);
  const ball=(p,c,x,y,z,r,h=r,d=r,l)=>part(p,form('orb',()=>new T.SphereGeometry(1,14,10)),c,x,y,z,r,h,d,l);
  const gem=(p,c,x,y,z,r,h=r,d=r,l)=>part(p,form('gem',()=>new T.IcosahedronGeometry(1)),c,x,y,z,r,h,d,l);
  const drum=(p,c,x,y,z,r,h,k=1,n=28,l)=>part(p,form('c'+n+'/'+k,()=>new T.CylinderGeometry(k,1,1,n)),c,x,y,z,r,h,r,l);
  function ring(p,c,x,y,z,r,t,l){
    const o=part(p,form('r'+r+'/'+t,()=>new T.TorusGeometry(r,t,6,44)),c,x,y,z,1,1,1,l);
    o.rotation.x=-PI/2;return o;
  }
  function bar(p,c,a,b,r,l){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const o=drum(p,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,v.length(),1,7,l);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;
  }
  function curve(p,c,points,r,l){
    const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    return part(p,own(new T.TubeGeometry(path,16,r,7,false)),c,0,0,0,1,1,1,l);
  }
  function orbit(n,r,f){
    for(let i=0;i<n;i++){const a=TAU*i/n;f(sin(a)*r,cos(a)*r,a,i)}
  }
  // CX_SKY_P107_MARBLE. This material is used only by the instanced slabs.
  // Preserve the depth, shape, instance order, picking and focus animation.
  function inlaidStone(){
    const mat=own(satin.clone());
    mat.name='Sky Kingdom / Ivory and enamel';
    mat.customProgramCacheKey=()=> 'cx-sky-inlay-107';
    mat.onBeforeCompile=shader=>{
      satin.onBeforeCompile(shader);
      shader.uniforms.inlayClock=surface.uniforms.time;
      shader.vertexShader='varying vec4 stoneFace;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 site=instanceMatrix[3].xyz;
        stoneFace=vec4(position.xz,step(-.25,site.y)*smoothstep(.193,.228,position.y),
          dot(site.xz,vec2(2.73,4.97)));`);
      shader.fragmentShader='varying vec4 stoneFace; uniform float inlayClock;\n'+
        shader.fragmentShader.replace('float halo=1.-smoothstep(',`
        // Follow the rounded bevel in tile space, even as the board turns.
        vec2 uv=stoneFace.xy;
        vec2 a=abs(uv), corner=a-vec2(.302);
        float contour=length(max(corner,vec2(0.)))+min(0.,max(corner.x,corner.y));
        float aa=clamp(.62*fwidth(contour),.003,.044);
        float frame=1.-smoothstep(.011,.012+aa,abs(contour-.099));
        float rebate=1.-smoothstep(.025,.027+aa,abs(contour-.099));
        float lozenge=abs(a.x-.315)+abs(a.y-.315);
        float leaf=1.-smoothstep(.043,.045+aa,lozenge);
        float eye=1.-smoothstep(.018,.019+aa,lozenge);
        // Sinuous inclusions with a subtler secondary vein in pale marble.
        float seed=stoneFace.w;
        vec2 flow=vec2(cos(seed*.91),sin(seed*.91));
        float mineral=dot(uv,flow)*3.7+seed;
        float bend=dot(uv,vec2(-flow.y,flow.x))*4.1+seed;
        mineral+=.63*sin(bend)+.182*sin(2.4*bend+mineral)+.062*sin(7.9*bend-seed)+.026*sin(13.5*bend);
        float cut=abs(sin(mineral));
        float hair=abs(sin(mineral+.58*sin(bend*.94)));
        float seam=(1.-smoothstep(.004,.049+.57*fwidth(cut),cut))
                   +.37*(1.-smoothstep(.004,.035+.51*fwidth(hair),hair));
        float mist=1.-smoothstep(.14,.67,cut);
        float ivory=step(.58,vColor.g)*step(.54,vColor.b);
        vec3 mineralTint=mix(vec3(.972,.949,.908),vec3(.826,.826,.86),mist);
        vec3 ivoryBase=mix(diffuseColor.rgb,vColor.rgb*mineralTint,.63);
        vec3 glaze=diffuseColor.rgb*(1.11-.24*dot(uv,uv)+.064*sin(mineral));
        vec3 face=mix(glaze,ivoryBase*(1.-.174*seam),ivory);
        float flare=max(0.,cos(5.3*uv.x+uv.y*2.1+seed*.48-inlayClock*.72));
        flare*=flare; flare*=flare;
        vec3 gilt=mix(vec3(.56,.236,.038),vec3(1.16,.746,.218),.41+.34*uv.y+.34*flare);
        face=mix(face,vec3(.22,.11,.039),.47*rebate);
        face=mix(face,gilt,max(frame,leaf)*.89);
        face=mix(face,mix(vec3(1.,.78,.32),vec3(.037,.168,.31),ivory),eye*.83);
        diffuseColor.rgb=mix(diffuseColor.rgb,face,stoneFace.z);
        float halo=1.-smoothstep(`);
    };
    return mat;
  }
  // Bake stationary descendants by shape. One upload per batch, independent
  // transforms only for articulated parts and the two coordinate systems.
  // CX_CALDERA_P111. Bake different shapes sharing one rigid transform.
  // Repeated shapes, the 144 playable slabs and shader billboards stay instanced.
  const forgeMaterials=lava?new Map():null;
  function forgeBatch(root,sets,inv){
    const relative=new T.Matrix4(),normal=new T.Matrix3(),point=new T.Vector3(),tint=new T.Color();
    for(const material of [satin,shine]){
      const parts=[];
      let count=0;
      for(const [key,list] of sets){
        const g=list[0].geometry;
        if(list[0].material!==material||g===slab||list.length>16||!g.attributes.normal)continue;
        count+=list.length*g.attributes.position.count;
        parts.push(key);
      }
      if(parts.length<2||count>65534)continue;
      const pos=new Float32Array(count*3),norm=new Float32Array(count*3);
      const colors=new Float32Array(count*3),idx=[];
      let base=0;
      for(const key of parts){
        for(const m of sets.get(key)){
          relative.multiplyMatrices(inv,m.matrixWorld);
          normal.getNormalMatrix(relative);
          tint.set(m.userData.tint);
          const g=m.geometry,{position,normal:ns}=g.attributes;
          for(let i=0;i<position.count;i++){
            const j=3*(i+base);
            point.fromBufferAttribute(position,i).applyMatrix4(relative).toArray(pos,j);
            point.fromBufferAttribute(ns,i).applyNormalMatrix(normal).toArray(norm,j);
            tint.toArray(colors,j);
          }
          const length=g.index?g.index.count:position.count;
          for(let i=0;i<length;i++)idx.push(base+(g.index?g.index.getX(i):i));
          base+=position.count;
        }
        sets.delete(key);
      }
      const geom=own(new T.BufferGeometry());
      geom.setAttribute('position',new T.BufferAttribute(pos,3));
      geom.setAttribute('normal',new T.BufferAttribute(norm,3));
      geom.setAttribute('color',new T.BufferAttribute(colors,3));
      geom.setIndex(idx);
      if(!forgeMaterials.has(material)){
        const m=own(material.clone());
        m.vertexColors=true;
        m.onBeforeCompile=material.onBeforeCompile;
        m.customProgramCacheKey=material.customProgramCacheKey;
        forgeMaterials.set(material,m);
      }
      const mesh=new T.Mesh(geom,forgeMaterials.get(material));
      mesh.name='Caldera / Forged parts';
      mesh.receiveShadow=material===satin&&!b.low;
      mesh.castShadow=mesh.receiveShadow&&root!==board;
      root.add(mesh);
    }
  }
  function batch(root){
    const sets=new Map(), remove=[];
    root.updateWorldMatrix(true,true);
    const inv=root.matrixWorld.clone().invert();
    function visit(node){
      for(const m of node.children){
        if(movable.has(m))continue;
        if(m.isMesh&&m.userData.tint!==undefined){
          const k=m.geometry.id+'/'+m.material.id;
          if(!sets.has(k))sets.set(k,[]);
          sets.get(k).push(m);remove.push(m);
        } else visit(m);
      }
    }
    visit(root);
    if(sky&&gardens.combine(root,remove,inv,!b.low)){
      for(const m of remove)m.removeFromParent();
      return;
    }
    if(lava)forgeBatch(root,sets,inv);
    for(const list of sets.values()){
      const a=own(new T.InstancedMesh(list[0].geometry,list[0].material,list.length));
      list.forEach((m,i)=>{
        a.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));
        a.setColorAt(i,new T.Color(m.userData.tint));
      });
      if(a.material===satin){
        /* CX_TILE_SHADOW_P31 */
        const cxTileBatch =
          pirate &&
          root === board &&
          a.geometry === slab;

        a.receiveShadow = !b.low;

        if (cxTileBatch) {
          console.info('[CROWNIX] TILE P3.1', {
            realm: id,
            instances: a.count,
            receiveShadow: a.receiveShadow,
            geometryChanged: false
          });
        }
        a.castShadow=!b.low&&root!==board;
      }
      if(sky&&root===board&&a.geometry===slab)a.material=inlaidStone();
      if(a.material===shade||a.material===halo)a.raycast=()=>{};
      root.add(a);

      if(pirate && root===board && a.material===satin){
        a.material=cxOceanSatin;
      }
    }
    for(const m of remove)m.removeFromParent();
  }

  const surface=own(lava?caldera(b,own,()=>cxOceanDisposed):sky?royalSky(b,own,()=>cxOceanDisposed):horizon(['ocean','neon','royal','desert','wood','classic','dragon-board'].indexOf(id)));
  const gardens=sky?createSkyGardens(T,{
    own,board,vista,sky:surface.uniforms,low:b.low,
    invalidate:()=>{if(!cxOceanDisposed&&!b.disposed)b.dirty=true;}
  }):null;
  const floor=add(vista,new T.Mesh(own((pirate?new T.CircleGeometry(54,72):new T.PlaneGeometry(46,62))),surface),0,pirate?-.44:-3.4,0);
  if(sky){
    floor.frustumCulled=false;
    floor.renderOrder=100;
    floor.name='Sky Kingdom / Clouds';
  }
  if (pirate) {
    /* CX_PRO_HORIZON_DOME_V1 */
    const skyMat = own(new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: { time: { value: 0 } },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vDir;
        uniform float time;
        float h21(vec2 p){
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
                     mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y * 1.15, 0.0, 1.0);
          vec3 zenith = vec3(0.04, 0.13, 0.26);
          vec3 midSky = vec3(0.09, 0.26, 0.44);
          vec3 hz     = vec3(0.14, 0.37, 0.55);
          vec3 col = mix(hz, midSky, smoothstep(0.0, 0.32, h));
          col = mix(col, zenith, smoothstep(0.28, 0.88, h));

          // شمس ناعمة أعلى الأفق حتى لا تقطع حد الماء
          vec3 sunDir = normalize(vec3(0.24, 0.30, -1.0));
          float sd = max(0.0, dot(d, sunDir));
          float aboveHz = smoothstep(0.02, 0.22, d.y);
          col += vec3(0.32, 0.24, 0.14) * pow(sd, 10.0) * aboveHz;
          col += vec3(0.95, 0.88, 0.72) * pow(sd, 220.0) * 0.42 * aboveHz;
          // شريط ضباب أفق ناعم جداً لدمج السماء مع الماء
          float mistBand = exp(-abs(d.y) * 14.0);
          col = mix(col, hz, mistBand * 0.72);

          // غيوم ناعمة إجرائية خفيفة فوق الأفق
          if (d.y > 0.02) {
            vec2 uv = d.xz / (d.y + 0.18) * 1.35 + vec2(time * 0.012, time * 0.004);
            float cl = vnoise(uv) * 0.6 + vnoise(uv * 2.2 - vec2(time * 0.008, 0.0)) * 0.4;
            float mask = smoothstep(0.54, 0.82, cl) * smoothstep(0.02, 0.16, d.y) * (1.0 - smoothstep(0.45, 0.82, d.y));
            vec3 clCol = mix(vec3(0.62, 0.78, 0.90), vec3(1.0, 0.92, 0.78), pow(sd, 3.0));
            col = mix(col, clCol, mask * 0.34);
          }

          // أسفل خط الأفق يندمج مع لون البحر البعيد
          if (d.y < 0.0) {
            col = mix(hz, vec3(0.09, 0.28, 0.45), smoothstep(0.0, -0.45, d.y));
          }
          gl_FragColor = vec4(col, 1.0);
        }`
    }));
    const skyDome = new T.Mesh(own(new T.SphereGeometry(52, 32, 18)), skyMat);
    skyDome.renderOrder = -10;
    skyDome.frustumCulled = false;
    vista.add(skyDome);
    move(skyDome, (t) => { skyMat.uniforms.time.value = t; });
  }
  const ashFrame=lava?calderaRim(b,own,vista,surface):null;
  if(lava){
    floor.frustumCulled=false;floor.renderOrder=100;
    floor.name='Caldera / Horizon';
  }
  floor.rotation.x=-PI/2;
  const s=new T.Shape();
  s.moveTo(-.35,-.434);s.lineTo(.35,-.434);s.quadraticCurveTo(.434,-.434,.434,-.35);
  s.lineTo(.434,.35);s.quadraticCurveTo(.434,.434,.35,.434);
  s.lineTo(-.35,.434);s.quadraticCurveTo(-.434,.434,-.434,.35);
  s.lineTo(-.434,-.35);s.quadraticCurveTo(-.434,-.434,-.35,-.434);
  const slab=own(new T.ExtrudeGeometry(s,{depth:.17,bevelThickness:.06,bevelSize:.052,bevelSegments:2,curveSegments:3}));
  slab.rotateX(-PI/2);
  /* CX_OCEAN_SURFACE_5 20261226-220113-906 */
  const cxSmooth=pirate&&cxOceanQuality&&new URLSearchParams(location.search).get('surface')!=='off';
  // Only shade duplicated edge vertices. Keep face normals on flat caps.
  function cxBlendEdges(g,shore){
    const p=g.attributes.position,n=g.attributes.normal;
    const groups=new Map(),out=[];
    if(!p||!n||p.count!==n.count)return 0;
    const total=shore?81*6:p.count;
    if(shore&&p.count<total)return 0;
    for(let i=0;i<total;i++){
      if(shore && i%81!==0 && i%81!==80)continue;
      if(!shore && Math.abs(n.getY(i))>.99999)continue;
      const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100000)).join(',');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(i);
    }
    for(const ids of groups.values()){
      if(ids.length<2)continue;
      for(const i of ids){
        const a=new T.Vector3().fromBufferAttribute(n,i);
        const sum=new T.Vector3(),used=new Set();
        for(const j of ids){
          const v=new T.Vector3().fromBufferAttribute(n,j);
          if(a.dot(v)<.60)continue;
          const key=v.toArray().map(x=>Math.round(x*10000)).join(',');
          if(!used.has(key)){sum.add(v);used.add(key);}
        }
        if(used.size>1&&sum.lengthSq()>1e-8)out.push([i,sum.normalize()]);
      }
    }
    for(const [i,v] of out)n.setXYZ(i,v.x,v.y,v.z);
    if(out.length)n.needsUpdate=true;
    return out.length;
  }
  const cxBevel=cxSmooth?cxBlendEdges(slab,false):0;
  function tile([u,v],lane,safe,startColor){
    const x=u-7,z=v-7;
    box(board,rock,x,-.48,z,.974,.53,.974);
    part(board,slab,pirate?0x486651:trim,x,-.311,z,1.013,.69,1.013);
    part(board,slab,lane?teams[lane]:stone,x,-.186,z,.985,1,.985);
    if(lane){
      const arrow=group(board,x,.052,z);
      arrow.rotation.y=Math.atan2(-x,-z);
      if(sky){
        for(const sign of [-1,1])
          box(arrow,0xbc7325,.124*sign,-.005,0,.454,.011,.192).rotation.y=sign*.73;
      }
      for(const sign of [-1,1])box(arrow,0xfff8cf,.124*sign,0,0,.406,.023,.139,true).rotation.y=sign*.73;
    }else if(safe){
      const c=teams[startColor]||bronze;
      drum(board,bronze,x,.05,z,.277,.01,1,24);
      drum(board,c,x,.058,z,.237,.009,1,24);
      const star=form('safeStar',()=>{
        const path=new T.Shape();
        for(let j=0;j<10;j++){
          const angle=j*PI/5, r=j%2?.098:.225;
          path[j?'lineTo':'moveTo'](sin(angle)*r,cos(angle)*r);
        }
        path.closePath();
        return new T.ShapeGeometry(path).rotateX(-PI/2);
      });
      part(board,star,0xffefac,x,.069,z,1,1,1,true);
    }
  }
  L.TRACK.forEach((cell,i)=>tile(cell,null,L.SAFE.has(i),L.COLORS.find(c=>L.START[c]===i)));
  for(const c of L.COLORS)L.LANES[c].forEach(cell=>tile(cell,c));
  /* CX_CENTER_GLASS_V1 */
  if (pirate) {
    const glassGroup = group(board, 0, 0, 0);

    // خريطة انعكاس خفيفة وموفرة للأداء (بدون CubeCamera)
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 256;
    envCanvas.height = 128;
    const ectx = envCanvas.getContext('2d');
    const egrad = ectx.createLinearGradient(0, 0, 0, 128);
    egrad.addColorStop(0.0, '#d8f6ff');
    egrad.addColorStop(0.28, '#8ecae6');
    egrad.addColorStop(0.48, '#f5fbff');
    egrad.addColorStop(0.54, '#2f7c98');
    egrad.addColorStop(1.0, '#0c3547');
    ectx.fillStyle = egrad;
    ectx.fillRect(0, 0, 256, 128);
    const sunSpot = ectx.createRadialGradient(90, 32, 2, 90, 32, 42);
    sunSpot.addColorStop(0, 'rgba(255,252,240,0.92)');
    sunSpot.addColorStop(0.35, 'rgba(220,245,255,0.38)');
    sunSpot.addColorStop(1, 'rgba(220,245,255,0)');
    ectx.fillStyle = sunSpot;
    ectx.fillRect(0, 0, 256, 128);
    const glassEnv = own(new T.CanvasTexture(envCanvas));
    glassEnv.mapping = T.EquirectangularReflectionMapping;
    if ('colorSpace' in glassEnv && T.SRGBColorSpace) {
      glassEnv.colorSpace = T.SRGBColorSpace;
    }

    // لوح الزجاج الرئيسي في الوسط (فجوة 3×3 بين المربعات الملونة)
    const glassGeo = own(new T.BoxGeometry(3.01, 0.11, 3.01));
    const glassMat = own(new T.MeshPhysicalMaterial({
      color: 0xd9f4ff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.07,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 0.9,
      envMap: glassEnv,
      envMapIntensity: 0.85,
      depthWrite: false
    }));
    const glassPane = new T.Mesh(glassGeo, glassMat);
    glassPane.position.set(0, -0.033, 0); // السطح العلوي عند y = 0.022 تحت ظلال الحوافر
    glassGroup.add(glassPane);

    // طبقة لمعان انعكاسي مائل وخفيف فوق سطح الزجاج
    const sheenCanvas = document.createElement('canvas');
    sheenCanvas.width = 256;
    sheenCanvas.height = 256;
    const sctx = sheenCanvas.getContext('2d');
    const sgrad = sctx.createLinearGradient(0, 0, 256, 256);
    sgrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    sgrad.addColorStop(0.22, 'rgba(220,248,255,0.16)');
    sgrad.addColorStop(0.28, 'rgba(255,255,255,0.42)');
    sgrad.addColorStop(0.34, 'rgba(220,248,255,0.08)');
    sgrad.addColorStop(0.55, 'rgba(255,255,255,0.0)');
    sgrad.addColorStop(0.68, 'rgba(210,245,255,0.20)');
    sgrad.addColorStop(0.75, 'rgba(255,255,255,0.0)');
    sgrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    sctx.fillStyle = sgrad;
    sctx.fillRect(0, 0, 256, 256);
    const sheenTex = own(new T.CanvasTexture(sheenCanvas));
    if ('colorSpace' in sheenTex && T.SRGBColorSpace) {
      sheenTex.colorSpace = T.SRGBColorSpace;
    }
    const sheenGeo = own(new T.PlaneGeometry(2.88, 2.88));
    sheenGeo.rotateX(-PI / 2);
    const sheenMat = own(new T.MeshBasicMaterial({
      map: sheenTex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false
    }));
    const sheenMesh = new T.Mesh(sheenGeo, sheenMat);
    sheenMesh.position.set(0, 0.025, 0);
    glassGroup.add(sheenMesh);

    // حافة زجاجية مصقولة داخلية + إطار تثبيت خفيف حول المحيط (بدون تداخل في الزوايا)
    const rimMat = own(new T.MeshBasicMaterial({
      color: 0xdff9ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      toneMapped: false
    }));
    const frameMat = own(new T.MeshStandardMaterial({
      color: 0x3b5863,
      roughness: 0.35,
      metalness: 0.55
    }));
    const rimH = own(new T.BoxGeometry(2.956, 0.012, 0.032));
    const rimV = own(new T.BoxGeometry(0.032, 0.012, 2.892));
    const frmH = own(new T.BoxGeometry(3.034, 0.095, 0.038));
    const frmV = own(new T.BoxGeometry(0.038, 0.095, 2.958));
    for (const s of [-1, 1]) {
      const rh = new T.Mesh(rimH, rimMat);
      rh.position.set(0, 0.024, s * 1.462);
      const rv = new T.Mesh(rimV, rimMat);
      rv.position.set(s * 1.462, 0.024, 0);
      glassGroup.add(rh, rv);

      const fh = new T.Mesh(frmH, frameMat);
      fh.position.set(0, -0.029, s * 1.498);
      const fv = new T.Mesh(frmV, frameMat);
      fv.position.set(s * 1.498, -0.029, 0);
      glassGroup.add(fh, fv);
    }

    move(sheenMesh, (t) => {
      sheenMat.opacity = 0.21 + 0.05 * sin(t * 0.85);
    });
  }

  function gear(parent,x,y,z,r,rate){
    const g=group(parent,x,y,z);
    ring(g,bronze,0,0,0,r,.16);
    ring(g,gold,0,.12,0,r,.045);
    drum(g,bronze,0,0,0,r*.22,.29);
    orbit(32,r+.11,(x,z,a,i)=>{
      box(g,i%2?0xad6535:0xca8240,x,0,z,.13*r,.22,.32).rotation.y=a;
      if(i%4===0)box(g,0x96522f,x*.48,0,z*.48,.17,.13,r).rotation.y=a;
    });
    move(g,(t,p)=>g.rotation.y=t*rate+p*.48);
  }
  function flag(parent,c,x,z){
    const pole=group(parent,x,0,z);
    drum(pole,bronze,0,.76,0,.037,1.55);
    bar(pole,bronze,[-.115,1.53,0],[.84,1.53,0],.033);
    for(const a of [-.115,.84])ball(pole,gold,a,1.53,0,.067);
    const cloth=group(pole,0,1.54,0);
    if(sky){
      const response=gardens.flag(cloth,c);
      cloth.rotation.order='YXZ';cloth.rotation.x=-.68;
      move(cloth,(t,p)=>{response.value=p;});
      return;
    }
    const g=form('banner',()=>{
      const s=new T.Shape();
      s.moveTo(.02,0);s.lineTo(.76,0);s.lineTo(.76,-1.12);
      s.lineTo(.39,-.91);s.lineTo(.02,-1.12);s.closePath();
      return new T.ShapeGeometry(s);
    });
    part(cloth,g,gold,0,0,0);
    part(cloth,g,c,.026,-.037,.01,.93,.923,1);
    gem(cloth,brass,.39,-.435,.038,.104,.234,.041);
    for(const sign of [-1,1]){
      gem(cloth,gold,.39+.131*sign,-.46,.04,.07,.116,.044).rotation.z=-sign*.61;
    }
    box(cloth,brass,.39,-.545,.078,.283,.036,.024);
    cloth.rotation.order='YXZ';cloth.rotation.x=0;
    /* CX_OCEAN_FLAGS_104 */
    move(cloth,(t,p)=>{
      if(!pirate){
        cloth.rotation.y=.17*sin(t*3+x)+.48*p;
        return;
      }

      const wind=cxOceanWind(t);

      cloth.rotation.y=
        .12*sin(t*2.6+x)+.085*wind+.48*p;

      cloth.rotation.x=
        -0+.045*sin(t*1.9+x)+.035*wind;

      cloth.rotation.z=
        .018*sin(t*2.2+x);
    });
  }
  // A soft occlusion footprint survives when shadow maps are off. Project
  // onto the receiving surface, never attach the decal to a rocking model.
  const shade=own(new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      void main(){
        float r=max(0.,1.-dot(v,v));
        gl_FragColor=vec4(.027,.014,.072,r*r*.62);
      }`
  }));
  const plane=form('groundShade',()=>new T.PlaneGeometry(2,2).rotateX(-PI/2));
  // Local halos sample a single unit quad. Depth testing keeps a glow behind
  // nearby riders without running a separate bloom render pass.
  const halo=own(new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
    side:T.DoubleSide,
    vertexShader:`
      varying vec2 v;
      varying vec3 hue;
      void main(){
        v=uv*2.-1.;
        hue=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      varying vec3 hue;
      void main(){
        float r=max(0.,1.-length(v));
        gl_FragColor=vec4(hue,r*r*.88);
      }`
  }));
  function glow(parent,c,x,y,z,r){
    const o=part(parent,plane,c,x,y,z,r,1,r);
    o.material=halo;
  }
  function lamp(p,x,y,z,r){
    const g=group(p,x,y,z);g.scale.setScalar(r);
    drum(g,bronze,0,.29,0,.28,.63,.8,8);
    drum(g,gold,0,.6,0,.315,.106,1,8);
    drum(g,0xffa41c,0,.91,0,.203,.56,1,8,true);
    for(const d of [-1,1])bar(g,bronze,[d*.163,.63,.17],[d*.163,1.24,.17],.036);
    drum(g,bronze,0,1.33,0,.372,.37,.14,8);
    gem(g,brass,0,1.58,0,.055,.123,.055);
    glow(g,0xff7b15,0,1.27,.19,.77);
  }

  function footprint(parent,x,y,z,w,d,angle=0){
    const o=part(parent,plane,0xffffff,x,y,z,w,1,d);
    o.rotation.y=angle;o.material=shade;
    return o;
  }
  /* CX_OCEAN_SHADOW_6 20261226-220314-511 */
  const cxP6=pirate&&cxOceanQuality&&new URLSearchParams(location.search).get('shadow6')!=='off';
  const cxFeetShade=cxP6?own(shade.clone()):shade;
  if(cxP6){
    cxFeetShade.fragmentShader=shade.fragmentShader.replace('r*r*.62',
      '(0.34*r*r+0.29*r*r*r*r*r)');
  }
  const feet=own(new T.InstancedMesh(plane,cxFeetShade,16));
  let cxKey=null,cxSaved=null,cxActive=false,cxReported=false;
  function cxShadowFrame(show){
    if(!cxP6||show===cxActive)return;
    cxActive=show;
    if(!show){
      if(cxSaved){
        if(cxKey.radius===cxSaved.nextRadius)cxKey.radius=cxSaved.radius;
        if(cxKey.normalBias===cxSaved.nextBias)cxKey.normalBias=cxSaved.normalBias;
        cxKey.needsUpdate=true;
      }
      cxSaved=null;cxKey=null;
      return;
    }
    const keys=[];
    if(b.renderer.shadowMap.enabled&&b.renderer.shadowMap.type===T.PCFShadowMap){
      b.scene.traverseVisible(o=>{
        if(o.isDirectionalLight&&o.castShadow&&o.shadow)keys.push(o.shadow);
      });
    }
    if(keys.length===1){
      const k=keys[0];
      if(k.radius===2.6&&k.normalBias===.018&&k.bias===-.0006){
        cxKey=k;
        cxSaved={radius:k.radius,normalBias:k.normalBias,nextRadius:2.9,nextBias:.018*cxOceanScale};
        k.radius=cxSaved.nextRadius;k.normalBias=cxSaved.nextBias;
        k.needsUpdate=true;
      }
    }
    if(!cxReported){
      cxReported=true;
      console.info('[CROWNIX] Ocean P6',JSON.stringify({contact:true,pcfAdjusted:!!cxSaved,
        candidates:keys.length,radius:cxKey?.radius,normalBias:cxKey?.normalBias}));
    }
  }
  if(pirate&&!cxP6)console.info('[CROWNIX] Ocean P6 disabled',{low:b.low});
  feet.frustumCulled=false;
  feet.instanceMatrix.setUsage(T.DynamicDrawUsage);
  feet.raycast=()=>{};
  vista.add(feet);
  const at=new T.Vector3(), stamp=new T.Matrix4(), axis=new T.Vector3(0,1,0);
  /* CX_OCEAN_GPU_114 */
  function contacts(){
    let cxFeetChanged=false;
    const cxFeetBuffer=feet.instanceMatrix.array;
    let count=0;
    for(const rider of Object.values(b.tokens)){
      if(rider.pos!==-1||!rider.g?.visible)continue;
      const [x,z]=L.coord(rider.c,-1,rider.i);
      at.set(x-7.5,0,z-7.5).multiplyScalar(pirate?1.08:1).applyAxisAngle(axis,b.root.rotation.y);
      const k=pirate?1.08:1; stamp.makeScale(1.01*k,1,.75*k).setPosition(at.x-.05*k,.032*k,at.z+.39*k);
      if(pirate){
        const offset=count*16;
        const elements=stamp.elements;

        let different=false;

        for(let i=0;i<16;i++){
          if(cxFeetBuffer[offset+i]!==Math.fround(elements[i])){
            different=true;
            break;
          }
        }

        if(different){
          feet.setMatrixAt(count,stamp);
          cxFeetChanged=true;
        }

        count++;
      }else{
        feet.setMatrixAt(count++,stamp);
      }
    }
    feet.count=count;
    if(!pirate||cxFeetChanged){
      feet.instanceMatrix.needsUpdate=true;
    }
  }

  // A split leaf with a raised midrib, alternating cuts and a bent tip.
  function frond(){
    const xyz=[],triangles=[];
    for(let i=0;i<=22;i++){
      const u=i/22, y=.4*sin(u*PI)-.39*u*u, width=.182*Math.pow(sin(u*PI),.62);
      for(const sign of [-1,0,1]){
        const cut=i%3===0&&i>3 ? .59 : 1;
        xyz.push(sign*width*cut,y-Math.abs(sign)*width*.57,u*1.23+Math.abs(sign)*width*.31);
      }
      if(!i)continue;
      for(let j=0;j<2;j++){
        const a=(i-1)*3+j;
        triangles.push(a,a+3,a+1,a+1,a+3,a+4);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setIndex(triangles);geo.computeVertexNormals();return geo;
  }
  /* CX_OCEAN_WIND_103 */
  let cxWindTime=-1,cxWindValue=0;

  function cxOceanWind(t){
    if(t!==cxWindTime){
      cxWindTime=t;
      cxWindValue=
        .62*sin(t*.48)+
        .25*sin(t*1.17)+
        .13*sin(t*2.31);
    }
    return cxWindValue;
  }

  function palm(p,x,z,size){
    const tree=group(p,x,0,z);tree.scale.setScalar(size);
    const lean=Math.sign(x)||1;
    footprint(p,x,.005,z,.49,.42);
    for(let i=0;i<10;i++){
      const k=i/9;
      const bark=drum(tree,i%2?0x825029:0xa46737,.34*k*k*lean,.091+i*.18,0,.13-.051*k,.203,.83,10);
      bark.rotation.z=-k*.34*lean;
    }
    const fan=group(tree,.35*lean,1.79,0);
    for(let i=0;i<14;i++){
      const a=i*2.39996, length=(i<9?1:.72)*(x*sin(a)<0?.68:1);
      const leaf=part(fan,form('frond',frond),[0x3d8420,0x91be25,0x6ca516,0x27721b][i%4],0,0,0,1,1,length);
      leaf.rotation.order='YXZ';
      leaf.rotation.set(i<9?.13+.14*sin(i):-.53,a,.17*cos(i));
    }
    for(let i=0;i<3;i++)ball(fan,0x713c16,.14*cos(i*2.1),-.12,.14*sin(i*2.1),.115);
    move(fan,(t,p)=>{
      if(!pirate){
        fan.rotation.z=.095*sin(t*2+z)+.38*p;
        fan.rotation.y=.13*sin(t*1.32+x);
        return;
      }

      const wind=cxOceanWind(t);

      fan.rotation.z=
        .075*sin(t*1.7+z)+.055*wind+.38*p;

      fan.rotation.y=
        .095*sin(t*1.15+x)+.035*wind;

      fan.rotation.x=
        .035*sin(t*1.42+x+z)+.025*wind;
    });
  }
  function reefRock(p,x,y,z,r,h){
    const geom=form('reef',()=>{
      const g=new T.DodecahedronGeometry(1,1),v=g.attributes.position;
      for(let i=0;i<v.count;i++){
        const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
        const k=1+.1*sin(x*7+y*4)*cos(z*5-y*3);
        v.setXYZ(i,x*k-.09*y,Math.min(.75,y*k),z*k);
      }
      g.computeVertexNormals();return g;
    });
    const color=[0x716659,0x80848a,0x988e7e,0x4a5964][Math.floor(rand()*4)];
    part(p,geom,color,x,y,z,r,h,r*.79).rotation.y=rand()*TAU;
  }
  function brush(p,x,y,z,r){
    for(let i=0;i<7;i++){
      const leaf=part(p,form('frond',frond),[0x498120,0x88aa16,0x2f6b12][i%3],x,y,z,r*1.27,r,r);
      leaf.rotation.order='YXZ';leaf.rotation.set(-.17-i*.115,2.39996*i,0);
    }
  }


  // Keep the roof silhouette, but leave the arcade below the eaves open.
  // Column ends sit inside their plinths and capitals. Only their curved
  // sides need triangles. Every part joins the existing two facade batches.
  function palaceArcade(d,r){
    const grand=r>.4;
    const shaft=form('sky-pillar',()=>new T.CylinderGeometry(1,1,1,16,1,true));
    const arch=form('sky-ogive',()=>{
      const s=new T.Shape();
      s.moveTo(-.208,0);s.lineTo(.208,0);s.lineTo(.208,.555);
      s.bezierCurveTo(.208,.742,.087,.807,0,.935);
      s.bezierCurveTo(-.087,.807,-.208,.742,-.208,.555);
      s.closePath();
      const g=new T.ShapeGeometry(s,5);
      const {position,uv}=g.attributes;
      for(let i=0;i<position.count;i++)
        uv.setXY(i,position.getX(i)/.416+.5,position.getY(i)/.935);
      return g;
    });
    // The upper and lower friezes have continuous, wrapping carving UVs.
    drum(d,cream,0,.16,0,.968,.32).userData.carving=1;
    drum(d,gold,0,.354,0,.995,.068);
    const wall=form('sky-wall',()=>new T.CylinderGeometry(1,1,1,24,1,true));
    part(d,wall,0x152e5a,0,1.04,0,.537,1.36,.537);
    drum(d,cream,0,.485,0,.96,.202,1.04,24);
    drum(d,brass,0,.603,0,1,.056,1,24);
    orbit(8,.795,(x,z,a,i)=>{
      part(d,shaft,cream,x,1.132,z,.089,1.055,.089).userData.carving=2;
      part(d,shaft,gold,x,1.626,z,.137,.176,.137);
      const bay=group(d);
      bay.rotation.y=a+PI/8;
      bay.position.set(.546*sin(bay.rotation.y),0,.546*cos(bay.rotation.y));
      part(bay,arch,gold,0,.651,0,1,1.05,1);
      const pane=part(bay,arch,i%3?0xffcb70:0xff9a4a,0,.687,.012,.82,.934,1,true);
      pane.userData.bay=i+1;
      if(grand){
        // A pair of narrow balusters frames the opening of each bay.
        for(const sign of [-1,1])
          box(bay,cream,sign*.181,.745,.356,.054,.25,.069);
        box(bay,brass,0,1.597,.041,.091,.104,.059).rotation.z=PI/4;
      }
    });
    if(grand){
      const rail=form('sky-handrail',()=>new T.LatheGeometry(
        [[.886,.846],[.973,.846],[.973,.91],[.886,.91],[.886,.846]]
          .map(([x,y])=>new T.Vector2(x,y)),24));
      part(d,rail,gold,0,0,0);
    }
    drum(d,gold,0,1.706,0,.936,.057);
    drum(d,cream,0,1.816,0,.932,.164,1.053).userData.carving=1;
    drum(d,brass,0,1.928,0,1,.066);
    const cap=form('sky-cap',()=>new T.SphereGeometry(1,24,6,0,TAU,0,PI/2));
    part(d,cap,0x134fa6,0,1.95,0,.9,.84,.9);
    const rib=form('sky-rib',()=>new T.TorusGeometry(.9,.036,4,18,PI));
    for(let i=0;i<4;i++)part(d,rib,gold,0,1.95,0,1,.84/.9,1).rotation.y=i*PI/4;
    // End the finial just inside the dome instead of drawing its buried half.
    const jewel=form('sky-jewel',()=>new T.SphereGeometry(1,16,5,0,TAU,1.695/6,1.695*5/6));
    part(d,jewel,brass,0,2.78,0,.16,.16,.16);
    const spire=form('sky-spire',()=>new T.CylinderGeometry(0,1,1,28,1,true));
    part(d,spire,gold,0,2.97,0,.14,.66,.14);
  }

  function dome(p,x,y,z,r){
    const d=group(p,x,y,z);d.scale.setScalar(r);
    if(sky)palaceArcade(d,r);
    else{
      drum(d,cream,0,.15,0,1,.3);drum(d,gold,0,.34,0,.94,.08);
      orbit(8,.77,(a,b)=>{
        drum(d,cream,a,1.03,b,.107,1.39);
        drum(d,gold,a,1.63,b,.16,.18);
      });
      drum(d,brass,0,1.82,0,1,.22);
      ball(d,0x134fa6,0,1.95,0,.9,.84,.9);
      for(let i=0;i<4;i++)ring(d,gold,0,1.95,0,.89,.038).rotation.set(0,i*PI/4,0);
      drum(d,gold,0,2.97,0,.14,.66,0);ball(d,brass,0,2.78,0,.16);
    }
  }
  function falls(p,x,y,z,h,w){
    const fall=group(p,x,y,z);
    if(sky){
      // Brass cheeks frame the transition from spring to open water.
      gardens.waterfall(fall,w,h);
      for(const side of [-1,1]){
        bar(fall,bronze,[side*w*.48,.049,-.21],[side*w*.48,.031,.081],.042);
        gem(fall,0xbdeef7,side*w*.42,.039,.043,.053,.035,.055,true);
      }
      return;
    }
    const waterfall=form('cascade',()=>{
      const g=new T.PlaneGeometry(1,1,12,14),pos=g.attributes.position;
      for(let i=0;i<pos.count;i++){
        const u=pos.getX(i),v=.5-pos.getY(i);
        pos.setXYZ(i,u*(.83+.38*v*v),-v*v,.66*v+.06*sin(u*31));
      }
      g.computeVertexNormals();return g;
    });
    const curtain=part(fall,waterfall,0x6ab4d3,0,0,0,w,h,1,true);
    const mist=group(fall);
    for(let i=0;i<25;i++){
      const u=(rand()-.5)*w;
      const v=rand()*.64;
      bar(mist,i%3?0xb3ecff:0xffffff,[u,-h*v,.66*Math.sqrt(v)+.065],
        [u*1.04,-h*(v+.21),.66*Math.sqrt(v+.21)+.092],.008+.017*rand(),true);
      ball(fall,0xd7faff,u,-h+.07,.62+rand()*.32,.064+rand()*.116,.126,.163,true);
    }
    move(mist,(t,p)=>{
      /* CX_OCEAN_FALLS_105 */
      if(!pirate){
        const u=t*1.55%1;
        mist.position.set(0,-h*.19*u,.07*u);
        curtain.scale.x=w*(1+.07*sin(4*t)+p*.21);
        return;
      }

      const wind=cxOceanWind(t);

      const u=(
        t*1.55+.045*sin(t*1.8)
      )%1;

      mist.position.set(
        .018*wind*u,
        -h*.19*u,
        .07*u
      );

      curtain.scale.x=w*(
        1+.045*sin(3.8*t)+
        .022*sin(6.1*t)+p*.21
      );
    });
  }
  // CX_SKY_P107_BRIDGE. Use the existing span and local axis. A fixed deck
  // supports the path, with a separate tension curve on each side.
  function royalSpan(g,len){
    const along=u=>(u-.5)*len;
    const deck=u=>.178-.113*4*u*(1-u);
    for(let i=0;i<10;i++){
      const a=i/10,b=(i+1)/10,mid=(a+b)/2;
      const dy=deck(b)-deck(a),step=Math.hypot(len/10,dy);
      const beam=group(g,0,(deck(a)+deck(b))/2,along(mid));
      beam.rotation.x=-Math.atan2(dy,len/10);
      box(beam,i%2?0xffebc5:0xfff5e0,0,0,0,.886,.115,step+.007);
      box(beam,0x173e86,0,.065,0,.45,.018,step+.002);
      for(const side of [-1,1])box(beam,gold,side*.228,.065,0,.032,.021,step+.002);
      if(i===3||i===7)gem(beam,brass,0,.082,0,.086,.026,.076);
    }
    // Set the lane-end posts back from the board edge. Higher finials
    // face the island so the first safety star stays visible.
    for(const side of [-1,1]){
      const x=side*.408,at=t=>.181+.505*t;
      const cable=t=>.34-.141*t-.066*4*t*(1-t);
      for(const t of [0,1]){
        const z=along(at(t)),h=cable(t);
        box(g,cream,x,h*.5,z,.132,h+.047,.129);
        box(g,0xab6824,x,.061,z,.159,.106,.157);
        box(g,gold,x,h-.037,z,.155,.086,.155);
        gem(g,brass,x,h+.04,z,.085,.053,.085);
      }
      for(let i=0;i<6;i++){
        const a=i/6,b=(i+1)/6;
        bar(g,gold,[x,cable(a),along(at(a))],[x,cable(b),along(at(b))],.032);
        if(i>0){
          const bottom=deck(at(a))+.034,h=cable(a)-bottom;
          box(g,brass,x,bottom+h/2,along(at(a)),.029,h,.027);
        }
      }
      for(let i=0;i<5;i++){
        const a=i/5,b=(i+1)/5;
        bar(g,0xb37329,[x,deck(a)-.045,along(a)],[x,deck(b)-.045,along(b)],.043);
      }
    }
  }
  function bridge(x,z,sx,sz){
    const dx=sx-x,dz=sz-z;
    const dist=Math.hypot(dx,dz)||1;
    const ux=dx/dist,uz=dz/dist;
    const startR=2.25,endR=.42;
    const ax=x+ux*startR,az=z+uz*startR;
    const bx=sx-ux*endR,bz=sz-uz*endR;
    const length=Math.max(1.2,Math.hypot(bx-ax,bz-az));
    const step=length/10;
    const g=group(board,(ax+bx)*.5,-.21,(az+bz)*.5);
    g.rotation.y=Math.atan2(dx,dz);
    if(sky)return royalSpan(g,length);
    const sag=u=>.12-.209*sin(u*PI);
    for(let j=0;j<=10;j++){
      const u=j/10,v=(u-.5)*length;
      const plank=box(g,throne?cream:sky?j%2?0xeee1bf:0xf9f3d8:lava?0x493139:j%2?0xb87b44:0xd09859,0,sag(u),v,.87,.111,step+.01);
      plank.rotation.x=.28*cos(u*PI);
      if(sky){
        box(g,0x3055a2,0,sag(u)+.063,v,.388,.016,.174).rotation.x=plank.rotation.x;
        if(j%3===2)gem(g,brass,0,sag(u)+.081,v,.073,.022,.075);
      }
      for(const side of [-1,1]){
        if(j%5===0){
          drum(g,throne?gold:sky?cream:bronze,side*.422,sag(u)+.116,v,.078,.62);
          drum(g,sky?gold:0xd29a60,side*.422,sag(u)+.43,v,.079,.034);
        }
        if(j<10)bar(g,sky||throne?gold:lava?0x99818b:0x8a5436,[side*.42,.35+sag(u),v],
          [side*.42,.35+sag(u+.1),v+step],.028);
      }
    }
  }

  function turret(p,x,z,size){
    const g=group(p,x,0,z);g.scale.setScalar(size);
    drum(g,0x806275,0,.81,0,.49,1.8,.88,12);
    for(const h of [.07,.36,1.49,1.69])drum(g,h===1.49?gold:rock,0,h,0,.524,.102,1,12);
    orbit(6,.443,(x,z,a)=>{
      box(g,ink,x,1.01,z,.174,.51,.074).rotation.y=a;
      box(g,0xffbb50,x*1.062,1.01,z*1.062,.075,.38,.054,true).rotation.y=a;
    });
    drum(g,0x151e4a,0,2.25,0,.651,1.15,.048,12);
    for(const y of [1.72,2.04,2.32])ring(g,gold,0,y,0,(2.9-y)*.546,.029);
    gem(g,brass,0,2.88,0,.095,.26,.095);
  }
  function brazier(p,x,y,z,size){
    const g=group(p,x,y,z);g.scale.setScalar(size);
    drum(g,bronze,0,.38,0,.15,.79,.66,8);
    drum(g,gold,0,.84,0,.14,.27,2.5,8);
    ring(g,brass,0,.97,0,.36,.038);
    const fire=group(g,0,.99,0);
    drum(fire,0xff5a0b,0,.44,0,.267,.92,.03,7,true).rotation.z=.13;
    drum(fire,0xffaf1c,-.108,.28,.09,.17,.56,.04,6,true).rotation.z=.35;
    drum(fire,0xfff0a0,0,.24,.171,.14,.54,0,6,true).rotation.z=-.13;
    glow(fire,0xff830e,0,.31,.09,1.02);
    move(fire,(t,pulse)=>{
      fire.scale.y=1+.14*sin(13*t+x)+.13*cos(8*t+z)+pulse;
      fire.rotation.z=.19*sin(7*t+z);
    });
  }
  function camp(c){
    const [u,v]=L.BASE_ORIGIN[c], x=u-4.5,z=v-4.5;
    const island=group(board,x,0,z), tint=teams[c];
    const [su,sv]=L.TRACK[L.START[c]]; if(!clock&&!sea)bridge(x,z,su-7,sv-7);
    // Face the player at every quarter turn. The land and the riders stay in
    // board coordinates while tall decorations occupy the back of each camp.
    const decor=group(island);
    let anchor;
    move(decor,()=>decor.rotation.y=-b.root.rotation.y);
    if(sky){
      decor.userData.skyAssembly='Colonnade';
      anchor=gardens.camp(x,z,tint);
    }else if(lava||sea){
      orbit(23,1.91,(x,z,a,i)=>{
        const s=.43+rand()*.49;
        gem(island,rock,x,-1.03,z,s,1.02+rand()*.14,s);
      });
      drum(island,rock,0,-1.53,0,1.79,2.84,1.4,15);
    }
    if(clock)gear(island,0,-.65,0,2.62,(x*z>0?1:-1)*.14);
    if(pirate){
      // Sloping shore, with several elevation rings and a rock shelf beneath.
      const beach=form('island',()=>{
        const g=new T.CylinderGeometry(2.22,2.85,.58,80,5);
        const v=g.attributes.position;
        for(let i=0;i<v.count;i++){
          const x=v.getX(i),z=v.getZ(i),y=v.getY(i),a=Math.atan2(z,x);
          const f=1+.037*sin(a*5)+.024*cos(a*13)+.013*sin(a*21);
          v.setXYZ(i,x*f,y+.14*(1.-y*y/.0841),z*f);
        }
        g.computeVertexNormals();
        const seam=cxSmooth?cxBlendEdges(g,true):0;
        console.info('[CROWNIX] Ocean P5',JSON.stringify({
          enabled:cxSmooth,low:!!b.low,bevelNormals:cxBevel,shoreNormals:seam
        }));
        return g;
      });
      part(island,beach,0xf2ce91,0,-.313,0);
    }else if(!sky){
      drum(island,rock,0,-.42,0,2.56,.64,1.02,36);
      drum(island,throne?new T.Color(tint).multiplyScalar(.44).getHex():lava?0x483844:tint,0,-.101,0,2.57,.17,1,40);
    }
    if(sky){
      // CX_SKY_P107_GATE. The former full ring crossed the suspension deck.
      // Open only the approach computed from this team's actual start tile.
      const gate=group(island);
      const halfGap=Math.asin(.468/2.51);
      gate.rotation.y=Math.atan2(z-sv+7,su-7-x)+halfGap;
      const lip=form('sky-entry-rim',()=>new T.TorusGeometry(2.51,.077,6,44,TAU-2*halfGap));
      part(gate,lip,gold,0,-.01,0).rotation.x=-PI/2;
    }else if(!pirate)ring(island,lava?0x715051:gold,0,-.01,0,2.51,.077);
    if(clock||sea)ring(island,brass,0,-.01,0,2.21,.024);
    /* CX_CLEAR_BRIDGE_ROCKS */
    const cxBx=(su-7)-x,cxBz=(sv-7)-z,cxBLen=Math.hypot(cxBx,cxBz)||1;
    orbit(pirate?36:24,2.51,(x,z,a,i)=>{
      const cxRLen=Math.hypot(x,z)||1;
      if((x*cxBx+z*cxBz)/(cxRLen*cxBLen)>0.86)return;
      if(pirate){
        const distance=1+.049*sin(5*a)+.032*cos(9*a);
        if(i%9<5||i%4===1){
          const r=.104+rand()*.285;
          reefRock(island,x*distance,-.157,z*distance,r,r*1.31);
          reefRock(island,x*distance+.18,-.185,z*distance-.16,r*.49,r*.65);
          if(i%3===1)brush(island,x*.98,-.054,z*.98,.21+rand()*.138);
        }
      }else if(sky||clock||lava||throne){
        if(i%2===0){
          box(island,sky?cream:rock,x,.048,z,.26,.38,.25).rotation.y=a;
          box(island,lava?0x7e6260:gold,x,.25,z,.28,.074,.29).rotation.y=a;
        }
        if(sky&&i%2===0)gem(island,brass,x,.32,z,.072,.112,.072);
      }else{
        box(island,0x99aab9,x,-.035,z,.55,.26,.29).rotation.y=a;
        if(i%3===0)for(let j=-2;j<=2;j++){
          const coral=group(island,x,.05,z);
          coral.rotation.y=a;coral.rotation.x=j*.34;
          const h=.28+.4*rand();
          bar(coral,[0xff5b84,0x15f8ff,0x963dff][i%5%3],[0,0,0],[j*.07,h,0],.065,true);
        }
      }
    });
    if(sky||sea||clock||throne){
      orbit(16,2.06,(x,z,a,i)=>{
        const filigree=group(island,x,.013,z);
        filigree.rotation.y=a+PI*.25;
        for(const k of [-1,1]){
          box(filigree,brass,k*.091,0,0,.021,.018,.21);
          box(filigree,brass,0,0,k*.091,.21,.018,.021);
        }
      });
    }
    if(throne){
      drum(island,0x282239,0,-1.75,0,2.18,2.35,1.16,24);
      for(const h of [-.36,-.7,-1.33])ring(island,h===-.36?brass:bronze,0,h,0,h===-1.33?2.45:2.57,.06);
      orbit(12,2.39,(x,z,a,i)=>{
        box(island,0x635268,x,-1.53,z,.46,2.27,.39).rotation.y=a;
        if(i%3===0)box(island,gold,x,-.61,z,.51,.12,.445).rotation.y=a;
      });
      for(const side of [-1,1]){
        turret(decor,1.62*side,-1.96,.56);
        brazier(decor,side*2.33,-.03,.37,.67);
      }
      ring(island,brass,0,.009,0,2.26,.022);
      ring(island,gold,0,.011,0,1.91,.019);
    }
    if(pirate){palm(decor,-2.09,-1.29,.77);palm(decor,2.06,-1.29,.69)}
    if(sky){
      // With a low camera the nearest domes would project over the middle
      // lanes. Put the two foreground pavilions and standards on the outside
      // of the island, in screen-facing coordinates after each board turn.
      const pavilion=group(decor),standard=group(decor);
      pavilion.userData.skyAssembly='Pavilion';
      standard.userData.skyAssembly='Flagpole';
      const domeRadius=.52;
      dome(pavilion,0,0,0,domeRadius);
      flag(standard,teams[c],0,0);
      move(pavilion,()=>{
        const yaw=b.root.rotation.y;
        const fore=z*cos(yaw)-x*sin(yaw)>0;
        const side=x*cos(yaw)+z*sin(yaw)<0?-1:1;
        const open=fore&&b.canvas.width/b.canvas.height>.57;
        pavilion.scale.setScalar(open?.74:1);
        if(open){
          pavilion.position.set(2.23*side,0,-.35);
          standard.position.set(2.43*side,0,.66);
          standard.scale.x=side;
        }else{
          pavilion.position.set(0,0,-2.02);
          standard.position.set(-1.95,0,-1.97);
          standard.scale.x=1;
        }
        // decor cancels the board yaw, so its offset is in world axes.
        anchor.set(x*cos(yaw)+z*sin(yaw)+pavilion.position.x,
          z*cos(yaw)-x*sin(yaw)+pavilion.position.z,domeRadius*pavilion.scale.x);
      });
      movable.add(standard); // repositioned with the pavilion
      for(const sign of [-1,1]){
        // Small clipped topiary behind the stands leaves the feet exposed.
        for(let j=0;j<4;j++){
          const x=(1.91-.29*j)*sign, z=-1.37-.21*j;
          gem(decor,0x316133,x,.048,z,.24,.23,.21);
          gem(decor,0x739937,x,.165,z,.165,.16,.14);
        }
        drum(decor,cream,2.16*sign,.46,.85,.115,.91);
        gem(decor,brass,2.16*sign,1,.85,.153,.24,.153);
      }
    }
    if(sea){
      for(const side of [-1,1]){
        const bed=group(decor,side*1.52,.12,1.78);
        for(let j=0;j<8;j++){
          const a=(j-3.5)*.4;
          ball(bed,0xffab9c,sin(a)*.239,.13,-cos(a)*.27,.108,.151,.211).rotation.y=-a;
        }
        ball(bed,0xfffaff,0,.21,0,.166);
        glow(bed,0xffb785,0,.46,0,.59);
        for(let j=0;j<6;j++){
          const x=side*(.27+rand()*.51);
          const h=rand()*.41;
          gem(decor,j%2?0x20f2fa:0x7451ff,x,.21,2.36,.098,.23+h,.102,true).rotation.z=sin(j);
        }
        glow(decor,0x118aff,side*.58,.55,2.37,.73);
      }
      for(const k of [-1,1]){
        drum(decor,cream,k*1.8,.66,-1.68,.177,1.47,.87,10);
        drum(decor,brass,k*1.8,1.4,-1.68,.25,.13);
      }
      curve(decor,cream,[[-1.8,1.45,-1.68],[0,2.12,-2],[1.8,1.45,-1.68]],.13);
    }
    if(lava){
      for(const side of [-1,1])lamp(decor,side*2.36,0,.37,.73);
      drum(decor,tint,0,.35,-2,.64,.7,.92,10);
      drum(decor,tint,0,1.06,-2,.81,.74,0,10);
      ring(decor,gold,0,.72,-2,.79,.038);
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        bar(decor,brass,[0,1.45,-2],[sin(a)*.804,.72,-2+cos(a)*.804],.022);
      }
      box(decor,ink,0,.29,-1.4,.47,.65,.085);
      ball(decor,gold,0,1.45,-2,.092);
    }
    if(!sky&&!sea&&!clock)flag(decor,teams[c],lava?-1.95:-.4,-1.97);
    if(clock){
      for(const side of [-1,1])lamp(decor,side*2.2,.12,-1.17,.68);
      for(let i=0;i<3;i++)gem(decor,brass,(i-1)*.22,.12,2.44,.16,.14,i===1?.36:.24);
    }
  }
  L.COLORS.forEach(camp);

  const centre=group(vista);
  let captureAt=-100,captor;
  if(throne){
    const keep=group(vista,0,-1.47,-9.59);
    if(dragon){
      // Gate guardian faces the camera, outside the playable causeway.
      const guardian=group(keep,0,2.65,.36);
      const steel=0x362a44,ruby=0xff341d;
      ball(guardian,steel,0,.12,0,.84,.61,.84);
      gem(guardian,bronze,0,.24,.26,.61,.54,.96);
      gem(guardian,steel,0,.08,.84,.52,.41,.81);
      gem(guardian,ruby,0,.58,.41,.13,.14,.23,true);
      for(const s of [-1,1]){
        bar(guardian,gold,[s*.38,.34,-.29],[s*.85,.92,-1.04],.135);
        gem(guardian,brass,s*.89,.98,-1.14,.13,.26,.31).rotation.x=-.72;
        bar(guardian,gold,[s*.07,.46,.84],[s*.66,.52,.26],.087);
        gem(guardian,ruby,s*.38,.407,.75,.096,.072,.19,true).rotation.y=-s*.7;
        gem(guardian,ink,s*.19,.266,1.19,.09,.05,.117);
        const wing=group(guardian,s*.55,.12,-.31);
        wing.scale.x=s;
        for(let i=0;i<5;i++){
          const feather=gem(wing,i%2?0xb21b38:0x781633,1.04+i*.38,.13-i*.076,-.24-i*.098,1.08,.123,.48);
          feather.rotation.y=.34;feather.rotation.z=.21;
          bar(wing,bronze,[.12,.12,0],[1.98+i*.38,.28-i*.08,-.65-i*.107],.045);
        }
        bar(wing,gold,[0,.11,0],[1.27,.63,-1.04],.104);
        bar(wing,gold,[1.27,.63,-1.04],[3.96,.27,-1.34],.074);
        move(wing,(t,p)=>{wing.rotation.z=.08*sin(t*1.25)+p*.17});
      }
      move(guardian,(t,p)=>{guardian.position.y=2.65+.05*sin(t*1.25)+.12*p});
    }
    box(keep,rock,0,.11,0,18,3.46,1.13);
    for(const y of [.51,1.74])box(keep,bronze,0,y,.05,18,.14,1.31);
    for(let i=-15;i<=15;i++){
      box(keep,0x745466,i*.55,2,.01,.31,.45,1.15);
      if(Math.abs(i)>1&&i%2)box(keep,0xffb54c,i*.55,1.07,.586,.14,.66,.05,true);
    }
    const door=group(keep,0,.41,.66);
    box(door,ink,0,.66,0,1.71,1.96,.15);
    for(const side of [-1,1]){
      turret(keep,side*1.22,.52,1.21);
      turret(keep,side*4.51,-.17,1.35);
      turret(keep,side*7.44,.39,1.12);
      for(const x of [2.16,5.81])brazier(keep,x*side,1.1,.84,.86);
      flag(keep,0x9e132f,side*3.06-.38,-.21);
    }
    for(let i=-3;i<=3;i++)box(door,bronze,.18*i,.58,.11,.065,1.64,.09);
    for(let i=0;i<=12;i++){
      const a=PI*i/12;
      box(door,i===6?gold:0xb48e78,cos(a)*.83,1.13+sin(a)*.83,.14,.24,.21,.26).rotation.z=a;
    }
    for(let i=0;i<9;i++)box(keep,0x84546a,0,.79-.085*i,.93+.188*i,1.82+.08*i,.115,.215);
    for(const c of L.COLORS){
      const light=group(keep,0,1.84,1.31);
      for(const x of [-4,0,4])glow(light,teams[c],x,0,0,4.1);
      move(light,()=>{
        const age=time-captureAt;
        light.visible=captor===c&&age<1.65&&!motion.matches;
        if(light.visible)light.scale.z=.55+sin(PI*age/1.65);
      });
    }
    drum(centre,0x620d26,0,.088,0,1.12,.16,1,32);
    ring(centre,gold,0,.18,0,1.1,.076);
    const crown=group(centre,0,.29,0);
    drum(crown,bronze,0,.145,0,.68,.28,1.14,32);
    ball(crown,dragon?0x36243c:0xba132f,0,.27,0,.67,.49,.67);
    orbit(8,.756,(x,z,a,i)=>{
      const apex=i%2?.73:.97;
      const point=group(crown,x,.29,z);point.rotation.y=a;
      gem(point,gold,0,.22,0,.359,apex*.59,.111);
      ball(point,brass,0,apex*.74+.195,0,.091);
      gem(point,i%2&&!dragon?0x058fa6:0xf52443,0,.227,.097,.116,.196,.093,true);
      if(!(i%2))bar(point,brass,[0,.62,0],[0,.92,-.756],.041);
    });
    for(const y of [0,.27])ring(crown,brass,0,y,0,y?.76:.7,.057);
    gem(crown,0xff2447,0,1.33,0,.183,.215,.183,true);
    move(crown,(t,p)=>{crown.rotation.y=.42*t+p*1.51;crown.position.y=.35+.065*sin(t*2)+.31*p});
    for(const side of [-1,1]){
      turret(vista,side*6.21,9.72,1.46);
      brazier(vista,side*3.88,-.21,8.95,1.23);
    }
  }
  let scale=1;
  if(!pirate){
    drum(vista,rock,0,-.42,0,1.49,.85);
    ring(vista,lava?bronze:gold,0,0,0,1.38,.079);
    ring(vista,brass,0,.014,0,1.26,.03);
  }
  function ship(x,z,scale){
    const hull=group(vista,x,.02,z);hull.scale.setScalar(scale);
    hull.rotation.order='YXZ';hull.rotation.x=0;
    // Sections follow the sheer of the deck from the bowsprit to the raised stern.
    const sheer=u=>.26*u*u+.13*Math.max(0,u);
    const breadth=u=>.72*Math.sqrt(1-u*u);
    const hullShape=form('hull',()=>{
      const vertices=[],index=[];
      for(let j=0;j<=26;j++){
        const u=j/13-1;
        for(let k=0;k<=16;k++){
          const a=TAU*k/16;
          vertices.push(u*2.24,sheer(u)-.33+.44*cos(a),breadth(u)*sin(a));
          if(j&&k){
            const i=j*17+k;
            index.push(i-18,i-17,i-1,i-1,i-17,i);
          }
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setIndex(index);g.computeVertexNormals();return g;
    });
    part(hull,hullShape,0x50271d,0,0,0);
    const hullPoint=(u,h,side)=>[u*2.24,sheer(u)+h,breadth(u)*side];
    for(let i=0;i<24;i++){
      const u=i/12-1+.041;
      box(hull,i%2?0x9b5329:0x854322,2.24*u,sheer(u)+.09,0,.189,.053,breadth(u)*1.65)
        .rotation.z=.23*u;
    }
    for(const side of [-1,1]){
      for(let i=0;i<24;i++){
        const u=i/12-1,v=(i+1)/12-1;
        for(const [h,r,c,k] of [[-.55,.023,gold,.88],[-.21,.04,0xc78236,1],[.04,.044,gold,.83],[.23,.022,brass,.83]]){
          bar(hull,c,hullPoint(u,h,side*k),hullPoint(v,h,side*k),r);
        }
        bar(hull,bronze,hullPoint(u,.04,side*.83),hullPoint(u,.23,side*.83),.02);
      }
    }
    for(let j=-5;j<=5;j++){
      const u=j*.148;
      const [x,y,z]=hullPoint(u,-.367,1);
      box(hull,0x180f16,x,y,z,.171,.169,.067).rotation.y=.43*u;
      ball(hull,0x5d4a45,x,y,z+.06,.065);
      ball(hull,0x110e19,x,y,z+.09,.043);
    }
    box(hull,0x68321b,1.47,.54,0,1.01,.62,.98);
    for(const side of [-1,1]){
      for(let i=0;i<5;i++){
        box(hull,gold,1.07+i*.196,.545,side*.495,.151,.301,.044);
        box(hull,0xffdb87,1.07+i*.196,.545,side*.525,.101,.235,.03,true);
      }
    }
    for(let i=0;i<3;i++)box(hull,i===1?0x341b20:gold,1.47,.73+i*.081,0,1.12,.081,1.05);
    for(let j=0;j<7;j++)drum(hull,brass,.96+j*.17,.99,.489,.019,.2);
    box(hull,gold,1.47,1.09,.489,1.087,.046,.045);
    bar(hull,gold,[-1.76,.12,0],[-2.82,.96,0],.049);
    for(let i=-1;i<=1;i++){
      const mast=group(hull,i*1.14,i===1?.66:0,0),h=i?1.92:2.81;
      drum(mast,bronze,0,h/2,0,.047,h);
      drum(mast,gold,0,h*.64,0,.151,.063);
      const foot=i===1?-.37:.14;
      for(const side of [-1,1]){
        const anchor=i<0&&side<0?[-1.68,.96,0]:[side*.66,foot,.237];
        bar(mast,0x462220,[0,h,0],anchor,.012);
        bar(mast,bronze,[0,h*.62,0],[side*.39,foot,.399],.014);
      }


      for(let k=0;k<2;k++){
        const sail=group(mast,0,h*(k?.87:.59),0);
        const w=(i?.94:1.45)*(k?.68:1),v=h*(k?.24:.42);
        box(sail,gold,0,0,0,w+.19,.049,.07);
        const sheet=form('canvas',()=>{
          const g=new T.PlaneGeometry(1,1,10,8),pos=g.attributes.position;
          for(let v=0;v<pos.count;v++){
            const x=pos.getX(v), y=pos.getY(v);
            pos.setXYZ(v,x*(1-.24*y),y+.12*cos(x*PI),.19*cos(y*PI));
          }
          g.computeVertexNormals();return g;
        });
        part(sail,sheet,k?0x7c0e27:0xa60b28,0,-v*.54,0,w,v,1);
        if(!k){
          gem(sail,brass,0,-v*.46,.211,.113,.27,.053);
          for(const j of [-1,1])gem(sail,gold,j*.128,-v*.49,.215,.078,.158,.038).rotation.z=j*-.76;
          box(sail,brass,0,-v*.58,.222,.278,.037,.027);
          for(const side of [-1,1])bar(sail,gold,[side*w*.46,0,0],[side*w*.55,-v,.035],.011);
        }
        move(sail,(t,p)=>{
          sail.rotation.y=
            .19*sin(t*1.55+i+k*.7)+
            .065*sin(t*3.1+i)+.72*p;
          sail.rotation.z=
            .022*sin(t*1.2+i+k);
        });
      }
      const pennant=form('pennant',()=>{
        const shape=new T.Shape();
        shape.moveTo(0,0);shape.lineTo(.51,.022);shape.lineTo(.349,-.093);shape.lineTo(.5,-.21);shape.lineTo(0,-.172);shape.closePath();
        return new T.ShapeGeometry(shape);
      });
      part(mast,pennant,0xa2142d,0,h,0);
      ball(mast,brass,0,h+.012,0,.041);
    }
    move(hull,(t,p)=>{
      const cxHeave=
        .095*sin(t*1.6)+.035*sin(t*2.73);

      hull.position.set(
        x+.56*sin(t*.46)+.68*p,
        .02+cxHeave+p*.3,
        z+.095*sin(t*.53)
      );

      hull.rotation.x=
        -0+.035*sin(t*1.37);
      hull.rotation.z=
        .048*sin(t*1.8)+.018*sin(t*2.7)+p*.18;

      hull.rotation.y=
        .13+.19*sin(t*.6);

      surface.uniforms.cxShipPose.value.set(
        hull.position.x,
        hull.position.z,
        hull.rotation.y
      );
    });
  }
  if(pirate){
    for(const sign of [-1,1]){
      for(let i=0;i<8;i++){
        const r=.17+rand()*.46;
        reefRock(vista,sign*(2.2+rand()*1.57),-.3,8.17+rand(),r,r*1.81);
      }
    }
    ship(.09,-14.5,2.15);
    const headland=group(vista,-7,-.43,-10.7);
    const terraces=[[-1.36,.84,2.42,1.37],[-.73,-.51,3.44,1.27],[.46,-.18,3.45,1.31],[1.42,-.66,2.86,1.03],[2.54,-.68,1.93,1.22],[2.57,1.25,1.1,.67],[-1,1.74,1.51,.71],[.05,1.26,1.27,.74]];
    for(const [x,z,h,r] of terraces){
      reefRock(headland,x,0,z,r,h);
      brush(headland,x,h*.748,z,r*.69);
      for(let i=0;i<4;i++)reefRock(headland,x+rand()*.87,0,z+rand()*.78,.47*rand()+.23,.42+rand()*.51);
    }
    palm(headland,2.52,-.08,.94);
    palm(headland,-.71,.86,1.4);
    falls(headland,1.26,2.69,.84,2.68,1.14);
    falls(headland,.71,2.63,.87,2.62,.36);
    for(let j=0;j<9;j++){
      const x=4.95+.43*j,z=-10.34+.84*sin(j*1.67);
      reefRock(vista,x,-.42,z,.43+rand()*.58,.28+rand()*1.86);
      if(j>4&&j%2===0)brush(vista,x,.4,z,.67);
    }
    palm(vista,7.57,-10.17,1.16);
    const chest=group(centre,0,.016,0);chest.visible=false;chest.rotation.y=.48;chest.rotation.x=0;
    footprint(centre,0,-.41,0,1.32,.97,.48);
    box(chest,bronze,0,.05,0,1.46,.63,.91);
    box(chest,brass,0,.34,0,1.48,.073,.92);
    const lid=group(chest,0,.34,-.45);
    ball(lid,0xcc8327,0,0,.45,.83,.42,.47);
    for(const k of [-.59,-.34,.34,.59]){
      box(chest,gold,k,.04,.01,.077,.64,.94);
      ring(lid,brass,k,0,.45,.44,.045).rotation.set(0,PI/2,0);
    }
    for(let i=0;i<17;i++)ball(chest,i%3?gold:brass,rand()*1.27-.635,.389,rand()*.71-.36,.113,.06,.1,true);
    for(let row=0;row<3;row++)box(chest,0x41201b,0,row*.176-.18,.46,1.44,.022,.019);
    for(const x of [-.59,-.34,.34,.59])for(const y of [-.17,.21])ball(chest,brass,x,y,.48,.035);
    box(chest,brass,0,.21,.49,.251,.35,.083);ball(chest,ink,0,.2,.55,.065);
    move(lid,(t,p)=>lid.rotation.x=-1.53*p);
    move(chest,t=>chest.position.y=.075*sin(2*t));
  }
  if(sea){
    const octo=group(vista,-1.25,.69,-9.91);
    const iris=0x974ab9;
    ball(octo,iris,0,.72,0,1.87,1.67,1.45);
    for(let i=0;i<65;i++){
      const a=rand()*TAU,r=.91*Math.sqrt(rand());
      const radius=.025+.063*rand();
      const x=r*cos(a),z=r*sin(a);
      if(z>.11&&Math.abs(x)<.72)continue;
      ball(octo,i%3?0xbf76b2:0x703893,1.85*x,.72+1.67*Math.sqrt(1.-r*r),1.45*z,radius);
    }
    glow(octo,0xda76aa,0,2.45,-.62,1.61);
    for(const d of [-1,1]){
      ball(octo,0x47c5ce,d*.77,1.24,.99,.44);
      ball(octo,ink,d*.77+.045,1.419,1.12,.327);
      ball(octo,0xffffff,d*.77+.149,1.689,1.22,.094);
      for(let i=0;i<4;i++){
        const arm=group(octo,1.08*d,.02,i*.36-.6);
        const pts=[[0,0,0],[1.33*d,.37,i*.27],[d*(2.28+i*.55),1.1*sin(i*2),i*.34],[d*(2.74+i*.64),.65,i*.39-.5],[d*(2.39+i*.67),.91,i*.38-1]];
        const segment=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));
        const tube=new T.TubeGeometry(segment,24,1,8,false);
        const v=tube.attributes.position, sample=new T.Vector3();
        for(let n=0;n<=24;n++){
          const center=segment.getPointAt(n/24);
          for(let j=0;j<=8;j++){
            const k=n*9+j;
            sample.fromBufferAttribute(v,k).sub(center).multiplyScalar(.39-.322*n/24).add(center);
            v.setXYZ(k,sample.x,sample.y,sample.z);
          }
        }
        tube.computeVertexNormals();
        part(arm,own(tube),i%2?0x833ab7:0xb061c8,0,0,0);
        const path=segment;
        for(let j=1;j<10;j++){
          const v=path.getPointAt(j/10);ball(arm,0xff9dd4,v.x,v.y+.351-.032*j,v.z+.06,.121-.008*j);
        }
        move(arm,(t,p)=>arm.rotation.x=.23*sin(t*1.4+i)+p*.59);
      }
    }
    move(octo,(t,p)=>{octo.position.x=-1+.68*sin(t*.52);octo.position.y=.73+.26*sin(t*1.61)+p*.59});
    for(const i of [-1,1])dome(vista,i*6.42,-1,-9.03,.98);
    dome(vista,0,-.67,-8.59,.62);
    for(let i=-4;i<=4;i++){
      const petal=group(centre);petal.rotation.y=i*.47;
      ball(petal,0xffbb91,0,.21,-.61,.338,.25,.574).rotation.x=.42;
    }
    const pearl=group(centre);
    glow(pearl,0xffbbd5,0,.66,0,1.32);ball(pearl,0xffecf8,0,0,0,.68);ball(pearl,0xfff9ff,.22,.62,.13,.089);
    move(pearl,(t,p)=>pearl.position.y=.76+.07*cos(t*2.4)+p*.74);
    // Submerged arcade beneath the finishing spur.
    for(const side of [-1,1]){
      const reef=group(vista,side*3.53,-.96,8.77);
      dome(reef,0,0,0,.53);
      curve(reef,0x629fbc,[[0,.28,0],[-1.36*side,.41,0],[-2.84*side,-.63,0]],.164);
      for(let i=1;i<5;i++)drum(reef,0x547d9b,-i*side*.54,-.84,0,.123,2.12-.048*i*i);
    }
    const school=group(vista);
    for(let i=0;i<18;i++){
      const x=rand()*3,z=rand()*1.45;
      ball(school,0xffcb27,x,0,z,.179,.069,.078);
      gem(school,0xffae1b,x-.19,0,z,.081,.046,.102);
    }
    move(school,(t,p)=>school.position.set((t*1.18%24)-13+p*2,.68,-8.75+.44*cos(t*1.6)));
  }
  if(sky){
    // Faceted pendants and smaller pieces of the broken ledge hover below
    // the camps, in board space. No objects cross the playing surface.
    const drift=group(board);
    drift.name='Sky Kingdom / Shards';
    const crystal=form('quartz',()=>new T.OctahedronGeometry(1));
    for(const sx of [-1,1])for(const sz of [-1,1]){
      for(let i=0;i<5;i++){
        const a=.39+i*1.248+.21*sx*sz;
        const x=sx*(4.5+2.38*sin(a)),z=sz*(4.5+2.38*cos(a));
        const y=-1.48-.49*cos(3*a);
        gem(drift,0x796173,x,y,z,.159,.231,.166).rotation.z=a;
        gem(drift,0x948073,x+.16,y-.39,z+.079,.071,.12,.076);
        part(drift,crystal,0x4ccde9,x,y-.22,z,.101,.245,.107,true).rotation.z=.18*cos(a);
      }
    }
    move(drift,t=>{drift.position.y=.087*sin(t*.81);});
    // Reuse the three domes on each palace island with a single draw per
    // material. Their gardens, fountains and spillways stay independent.
    const palace=new T.Group(),sites=[];
    palace.userData.skyAssembly='Palace';
    const palaceRadius=.8;
    dome(palace,0,0,0,palaceRadius);
    for(const sign of [-1,1])dome(palace,sign*.88,.04,.49,.388);
    const mast=group(palace);
    mast.scale.setScalar(palaceRadius);
    drum(mast,brass,0,3.28,0,.028,.54,1,8);
    part(mast,form('sky-finial',()=>new T.OctahedronGeometry(1)),gold,0,3.55,0,.064,.094,.064);
    batch(palace);
    for(const side of [-1,1]){
      for(let j=0;j<3;j++){
        const x=side*(2.29+2.77*j),z=-10.63+1.39*(j%2)+side*.5;
        const citadel=group(vista,x,-.37,z);
        citadel.scale.setScalar([.658,1.08,.79][j]);
        gardens.palace(x,-.37,z,citadel.scale.x,palaceRadius);
        if(j<2){
          const dz=j===0?1.39:-1.39;
          // CX_SKY_P107_CROSSING. Suspended walkways between palace islands.
          const path=group(vista,x+side*1.385,-.27,z+dz*.5);
          path.rotation.y=Math.atan2(side*2.77,dz);
          const span=Math.hypot(2.77,dz),along=t=>(t-.5)*span;
          const curve=t=>-.205*4*t*(1-t);
          const rope=t=>.48-.493*4*t*(1-t);
          for(let k=0;k<10;k++){
            const a=k/10,b=(k+1)/10,dy=curve(b)-curve(a);
            const walk=box(path,k%2?0xffedc4:cream,0,(curve(a)+curve(b))*.5,
              along((a+b)*.5),.39,.096,Math.hypot(span/10,dy)+.004);
            walk.rotation.x=-Math.atan2(dy,span/10);
            for(const dir of [-1,1]){
              const x=dir*.181;
              bar(path,gold,[x,rope(a),along(a)],[x,rope(b),along(b)],.021);
              if(k%2===1)box(path,bronze,x,(rope(a)+curve(a))*.5,along(a),.027,rope(a)-curve(a),.027);
            }
          }
        }
        citadel.updateMatrix();
        sites.push(citadel.matrix);
        // Fountains flank the central palace. The moving jets have a common
        // origin at water level so the base never leaves the basin.
        if(j===1){
          const basin=group(citadel,.14,.11,1.035);
          drum(basin,cream,0,.04,0,.29,.098,1.12,16);
          drum(basin,gold,0,.097,0,.33,.04,1,16);
          drum(basin,0x4abeca,0,.12,0,.275,.02,1,16,true);
          const jets=group(basin,0,.129,0);
          orbit(4,.24,(x,z)=>{
            const point=u=>[u*x,1.03*u*(1-u),u*z];
            for(let k=0;k<5;k++)bar(jets,0xb2f9ff,point(k/5),point((k+1)/5),.021,true);
          });
          move(jets,t=>{jets.scale.y=1+.13*sin(2.7*t+side);});
        }
        falls(citadel,-.45,.135,1.37,3.32,.48);
      }
      falls(vista,side*4.6,-.018,7.09,3.33,.85);
      const blimp=group(vista);
      blimp.userData.skyAssembly='Airship';
      ball(blimp,0xefbc76,0,0,0,.78,.36,.37);
      for(const i of [-1,1])ring(blimp,bronze,i*.35,0,0,.332,.031).rotation.set(0,PI/2,0);
      box(blimp,bronze,0,-.27,.34,.43,.25,.28);
      for(const sign of [-1,1])gem(blimp,gold,-.72,sign*.17,sign*.14,.18,.124,.176);
      for(const k of [-1,1])bar(blimp,bronze,[k*.36,0,0],[k*.19,-.41,.23],.014);
      move(blimp,(t,p)=>{
        blimp.rotation.y=side<0?0:PI;
        blimp.position.set(side*(4.33+2.86*sin(t*.153+side*.74)+p),1.72+.16*sin(t*.54+side),-8.6+.42*cos(t*.34));
        blimp.rotation.z=.058*sin(t*.71+side);
      });
    }
    gardens.pennants(sites,palaceRadius);
    for(const part of palace.children){
      if(!part.isMesh)continue;
      const copies=own(new T.InstancedMesh(part.geometry,part.material,sites.length));
      copies.name='Sky Kingdom / Palaces';
      copies.castShadow=part.castShadow;
      copies.receiveShadow=part.receiveShadow;
      sites.forEach((m,i)=>copies.setMatrixAt(i,m));
      vista.add(copies);
    }
    centre.userData.skyAssembly='Diadem';
    // CX_SKY_P107_DIADEM. Keep the setting fixed, including when occupied.
    // The eight points, four arches and central jewel turn as a single piece.
    drum(vista,0x122f67,0,.017,0,1.228,.054,1,32);
    ring(vista,brass,0,.052,0,1.09,.026);
    orbit(16,.972,(x,z,a,i)=>{
      gem(vista,i%2?0xd69941:0xffdd84,x,.062,z,.064,.022,i%2?.078:.132).rotation.y=a;
    });
    drum(centre,0x8b4215,0,.149,0,.703,.173,1.05,32);
    drum(centre,0x163a77,0,.183,0,.738,.136,1,32);
    ball(centre,0x941638,0,.237,0,.669,.22,.669);
    ring(centre,brass,0,.238,0,.736,.046);
    ring(centre,gold,0,.101,0,.708,.052);
    orbit(8,.724,(x,z,a,i)=>{
      const point=group(centre,x,0,z);
      point.rotation.y=a;
      const tall=i%2===0,h=tall?.547:.417;
      gem(point,gold,0,.332,0,.271,h-.308,.11);
      gem(point,brass,0,.174,.054,.156,.114,.076);
      gem(point,tall?0xf12949:0x25dce4,0,.178,.11,.089,.073,.051,true);
      gem(point,brass,0,h,0,.066,.075,.066);
      if(!tall)return;
      gem(point,0xd41236,0,.379,.099,.062,.086,.033,true);
      for(const dir of [-1,1]){
        gem(point,brass,dir*.144,.399,0,.063,.104,.046).rotation.z=-dir*.71;
      }
      for(let k=0;k<5;k++){
        const at=t=>[0,.438+.206*sin(t*PI/2),-.724*(1.-cos(t*PI/2))];
        bar(point,brass,at(k/5),at((k+1)/5),.042);
      }
    });
    gem(centre,gold,0,.658,0,.178,.081,.178);
    gem(centre,0x4fe8ff,0,.761,0,.124,.141,.124,true);
    move(centre,(t,p)=>centre.rotation.y=.23*t+p*.89);
    gardens.finish();
  }

  if(clock){
    const dial=group(vista,0,-1.41,-11.83);
    drum(dial,0x142447,0,0,0,6,.44,1,60);
    for(const r of [1.5,3.71,4.13,5.78])ring(dial,gold,0,.23,0,r,.054);
    orbit(60,5.17,(x,z,a,i)=>{
      box(dial,i%5?gold:brass,x,.245,z,i%5?.047:.138,.08,i%5?.31:.96).rotation.y=a;
      if(i%5===0)gem(dial,brass,x*.62,.32,z*.62,.14,.12,.29).rotation.y=a;
    });
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      const symbol=group(dial,4.55*sin(a),.304,-4.55*cos(a));symbol.rotation.y=-a;
      const chars=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][j];
      [...chars].forEach((c,i)=>{
        const x=(i-(chars.length-1)/2)*.26;
        if(c==='I')box(symbol,brass,x,0,0,.051,.034,.5);
        else for(const sign of [-1,1])box(symbol,brass,x+(c==='V'?.053*sign:0),0,0,.051,.034,.54).rotation.y=.318*sign;
      });
    }
    orbit(16,.58,(x,z,a,i)=>gem(dial,brass,x,.56,z,.071,.054,i%2?.63:.37).rotation.y=a);
    glow(dial,0xff9834,0,1.14,0,1.33);
    for(const rate of [.18,-.051]){
      const hand=group(dial,0,.4,0);
      box(hand,brass,0,0,1.59,.124,.11,rate>0?5:3.6);gem(hand,gold,0,0,rate>0?4:3.4,.27,.11,.51);
      move(hand,(t,p)=>hand.rotation.y=rate*t+rate*13+p*PI);
    }
    ball(dial,gold,0,.55,0,.47);
    for(const side of [-1,1]){
      gear(vista,side*6.6,-1.7,-10,2.31,side*.27);lamp(vista,side*7.33,.12,-8.82,1.19);
      gear(vista,side*3.58,-1.92,10.23,2.46,-side*.33);
    }
    gear(vista,0,-2.22,11.91,3.61,.25);
    const pendulum=group(vista,0,-.42,7.17);
    box(pendulum,gold,0,0,.93,.13,.14,1.94);
    ball(pendulum,gold,0,0,1.94,.52);
    move(pendulum,(t,p)=>pendulum.rotation.y=(.43+.28*p)*sin(t*2));
    gear(centre,0,.09,0,1.35,.11);
    const hour=group(centre,0,.8,0);hour.rotation.x=0;
    for(const side of [-1,1]){
      drum(hour,gold,0,side*.92,0,.79,.17);
      drum(hour,brass,0,side*.81,0,.68,.07);
      drum(hour,0xffaf14,0,side*.34,0,.45,.64,.048,25,true).rotation.x=side>0?PI:0;
      curve(hour,0xfff3be,[[side*.54,.81,0],[side*.47,.39,0],[side*.09,0,0],[side*.47,-.39,0],[side*.54,-.81,0]],.031,true);
      drum(hour,gold,side*.69,0,0,.045,1.89);
    }
    glow(centre,0xff8b19,0,1.49,.47,1.073);
    move(hour,(t,p)=>hour.rotation.z=PI*(.5+.5*Math.tanh(7*sin(.48*t)))+p*PI);
  }
  if(lava){
    const cliff=group(vista);
    cliff.name='Caldera / Dragon wall';
    move(cliff,()=>{
      const q=b.camera.position;
      const horizontal=Math.hypot(q.x,q.z);
      const close=T.MathUtils.smoothstep(-q.z/Math.max(.001,horizontal),-.03,.52);
      const shallow=1-T.MathUtils.smoothstep(q.y/Math.max(.001,horizontal),1.04,2.56);
      cliff.position.y=-7.6*close*shallow;
      cliff.visible=cliff.position.y> -7.4;
    });
    const sources=[];
    const spillSites=[0,3,7,10,20,23,26,28];
    for(let i=0;i<31;i++){
      const x=i*.68-10,z=-11.84+rand()*2,h=1.3+rand()*3;
      const peak=group(cliff,x,-.79,z);
      for(let j=0;j<3;j++){
        const basalt=drum(peak,j%2?0x412232:rock,j*.23-.32,0,j*.51,.72,h*1.1+rand()*1.42,.53,6);
        basalt.rotation.z=.25*sin(i*3.1+j*.38);
        if(j===2&&spillSites.includes(i)){
          basalt.updateMatrix();
          const lip=new T.Vector3(0,.5,0).applyMatrix4(basalt.matrix).add(peak.position);
          sources.push({lip,tilt:basalt.rotation.z});
        }
      }
      // Preserve all downstream random choices from the old five bars.
      if(i%4===0)for(let n=0;n<5;n++)rand();
    }
    const pour=magmaFalls(own,cliff,vista,surface,sources);
    steps.push(()=>pour(motion.matches));
    const dragon=group(cliff,0,.77,-9.37);dragon.rotation.x=0;
    gem(dragon,0x332c40,0,0,0,1.77,1.87,1.05);
    gem(dragon,0x503b4e,0,.53,.76,.47,1.47,.52);
    for(const side of [-1,1]){
      curve(dragon,0x604a5b,[[side*.85,.7,0],[side*2.04,1.36,.09],[side*1.95,2.27,0]],.298);
      drum(dragon,0xb2a1a1,side*1.76,2.52,0,.31,1,0,9).rotation.z=side*.46;
      for(let j=0;j<3;j++)gem(dragon,0x532f45,side*1.22,.88-.65*j,.19,.38,.92,.46).rotation.z=-side*.93;
      glow(dragon,0xff3a09,side*.65,.15,1.23,.71);
      gem(dragon,0xff3205,side*.65,.025,.94,.49,.19,.15,true).rotation.z=side*.43;
      gem(dragon,0xffed4a,side*.65,.029,1.063,.29,.096,.077,true).rotation.z=side*.43;
      gem(dragon,0x44384e,side*.78,.45,.97,.98,.31,.27).rotation.z=side*.44;
      gem(dragon,0x5d3845,side*.37,-.55,1.14,.55,.39,.43);
      drum(dragon,cream,side*.47,-.95,1.12,.164,.62,0,8).rotation.x=PI;
    }
    gem(dragon,0xff4504,0,-1,.83,.74,.99,.46,true);
    const flame=group(dragon,0,-1.16,1.14);
    glow(flame,0xff4605,0,.15,.15,.94);
    gem(flame,0xffc02c,0,0,0,.359,.81,.266,true);
    move(flame,(t,p)=>flame.scale.y=.85+.23*sin(t*9)+p*2.2);
    move(dragon,(t,p)=>dragon.rotation.z=.063*sin(t*1.7)+.18*p);
    drum(centre,0xff5500,0,.037,0,1.1,.13,1,28,true);
    ring(centre,rock,0,.16,0,1.13,.18);
    orbit(10,1.22,(x,z,a)=>{
      box(centre,rock,x,.15,z,.32,.54,.42).rotation.y=a;
      gem(centre,0xffae1d,x,.44,z,.088,.115,.09,true);
    });
    const jewel=group(centre);
    part(jewel,own(new T.OctahedronGeometry(.63)),0xfc1036,0,0,0);
    glow(jewel,0xff4a0a,0,.47,0,1.24);
    move(jewel,(t,p)=>{jewel.rotation.y=t+p*3;jewel.position.y=.92+.15*sin(t*2.6)+p*.65});
  }

  // Drifting spray, bubbles, pollen, gold dust or cinders in the open spaces.
  const motes=group(vista);
  for(let i=0;i<(b.low?38:87);i++){
    const x=rand()*19-9.5,z=rand()*29-14.5;
    if(Math.abs(x)<1.62&&Math.abs(z)<7.66||Math.abs(z)<1.67)continue;
    const r=.016+rand()*.034;
    if(sky){
      // Leave a clear strip around all lanes throughout the drift cycle.
      if(Math.abs(x)<2.04||Math.abs(z)<2.32)continue;
      const petal=i%4===0;
      const dust=gem(motes,petal?0xffac68:0xffeb9f,x,.15+rand(),z,
        r*(petal?1.91:.76),r*(petal?.44:.76),r,true);
      dust.rotation.z=rand()*PI;
    }else if(sea)ring(motes,0x99faff,x,.1+rand()*1.4,z,.057,.012,true);
    else gem(motes,lava||clock?0xffba26:0xf6ffff,x,.15+rand(),z,r,r*(lava?2:1),r,true);
  }
  move(motes,(t,p)=>motes.position.set(.26*sin(t),.72*sin(t*.66)+p,.55*cos(t*.79)));
  const ripple=group(vista);
  ring(ripple,brass,0,0,0,.68,.034,true);
  orbit(10,.73,(x,z,a)=>gem(ripple,0xfff3b4,x,.02,z,.044,.057,.123,true).rotation.y=a);
  move(ripple,(t,p,age)=>{
    ripple.visible=age<.78;
    ripple.scale.setScalar(motion.matches?1:.29+age*1.91);
  });
  for(const g of movable)batch(g);
  batch(board);batch(vista);

  /* CX_OCEAN_SCALE_P2 */
  const cxOceanScale = pirate ? 1.08 : 1;
  const cxScaleGroups = [b.tokenGroup, b.fxGroup];

  if (pirate) {
    board.scale.setScalar(cxOceanScale);
    board.updateMatrixWorld(true);

    for (const group of cxScaleGroups) {
      group.scale.multiplyScalar(cxOceanScale);
      group.updateMatrixWorld(true);
    }

    console.info('[CROWNIX] OCEAN SCALE P2', {
      realm: id,
      scale: cxOceanScale,
      board: board.scale.toArray(),
      tokens: b.tokenGroup.scale.toArray(),
      background: vista.scale.toArray()
    });
  }
  let reset;
  const ray=new T.Raycaster();
  function touch(e){
    /* CX_OCEAN_EVENTS_11133 */
    if(cxOceanDisposed || b.disposed)return;
    /* CX_ENV_TOUCH_111553 */
    if(e.isPrimary===false ||
       e.button!==0 ||
       b.disposed ||
       document.hidden ||
       b._duelOn ||
       !vista.visible)return;

    const r=b.canvas.getBoundingClientRect();

    if(r.width<=0 || r.height<=0)return;

    const x=e.clientX-r.left;
    const y=e.clientY-r.top;

    if(!Number.isFinite(x) ||
       !Number.isFinite(y) ||
       x<0 || y<0 ||
       x>r.width || y>r.height)return;

    ray.setFromCamera({
      x:2*x/r.width-1,
      y:1-2*y/r.height
    },b.camera);
    const pt=ray.intersectObjects([board,vista],true).find(h=>h.object.parent!==ripple)?.point;
    if(!pt)return;
    hit=(performance.now()-start)/1000;
    if(motion.matches){
      clearTimeout(reset);
      reset=setTimeout(()=>{
        reset=0;
        if(cxOceanDisposed || b.disposed)return;
        hit=-100;
        b.dirty=true;
      },340);
    }
    // Compare in projection space so a tall mast, arch or waterfall can be
    // touched anywhere on its visible length without moving distant props.
    /* CX_OCEAN_INTERACTION_106 */
    if(pirate){
      const point=cxTouchPoint.copy(pt).project(b.camera);
      const rect=b.canvas.getBoundingClientRect();

      const sx=Math.max(1,rect.width)*.5;
      const sy=Math.max(1,rect.height)*.5;

      const radius=Math.max(
        1,Math.min(rect.width,rect.height)
      );

      const inner=radius*.115;
      const outer=radius*.255;

      for(const o of movable){
        o.userData.response=0;

        /* CX_OCEAN_PERFORMANCE_107 */
        let visible=true;
        for(let node=o;node;node=node.parent){
          if(!node.visible){
            visible=false;
            break;
          }
        }

        if(!visible)continue;

        o.getWorldPosition(cxTouchPivot).project(b.camera);

        if(cxTouchPivot.z < -1 || cxTouchPivot.z > 1){
          continue;
        }

        const dx=(point.x-cxTouchPivot.x)*sx;
        const dy=(point.y-cxTouchPivot.y)*sy;

        const d2=dx*dx+dy*dy;

        if(d2>=outer*outer)continue;

        o.userData.response=
          1-T.MathUtils.smoothstep(
            Math.sqrt(d2),inner,outer
          );
      }
    }else{
      const point=pt.clone().project(b.camera), pivot=new T.Vector3();
      for(const o of movable){
        o.getWorldPosition(pivot).project(b.camera);
        const d=Math.hypot((point.x-pivot.x)*470.5,(point.y-pivot.y)*836);
        o.userData.response=1-T.MathUtils.smoothstep(d,107,240);
      }
    }
    focus.value.set(pt.x,pt.y,pt.z,0);
    ripple.position.copy(pt).addScaledVector(ray.ray.direction,-.12);
    surface.uniforms.strike.value.set(pt.x,pt.z,hit);
    b.dirty=true;
  }
  b.canvas.addEventListener('pointerdown',touch,{passive:true});
  if(cxP7)window.addEventListener('crownix:ocean-light',cxToggleSun);
  else if(pirate)console.info('[CROWNIX] P7 low mode: bypass');
  return {
    sunPosition:sky?surface.uniforms.sunKey.value:null,
    frame(cine){
      if(cxOceanDisposed)return;
      /* CX_DUEL_ON_MAP */ vista.visible=board.visible=true;
      cxShadowFrame(!cine);
      if(cine){
        if(throne&&b.duelPair?.[0]){captor=b.duelPair[0].c;captureAt=(performance.now()-start)/1000}
        return;
      }
      time=(performance.now()-start)/1000;
      const age=time-hit, pulse=age<1.56?sin(PI*age/1.56):0;
      focus.value.w=motion.matches ? Number(age<.34) : (age<.83?sin(PI*age/.83):0);
      const t=motion.matches?0:time;
      contacts();
      const occupied=Object.values(b.tokens).some(piece=>piece.pos===L.FINISH);
      const target=occupied ? .46 : 1;
      scale=motion.matches?target:T.MathUtils.lerp(scale,target,.26);
      centre.scale.setScalar(scale*(sky?(v=>Number.isFinite(v)?Math.max(0.45,Math.min(1,v)):1)(gardens.fitCrown(centre,b.camera)):1));
      if(ashFrame)ashFrame(motion.matches);
      surface.uniforms.time.value=t;
      if(sky){
        gardens.updateWind();
        // Keep the cloud bank and the water glints aligned on rotation.
        const a=b.canvas.width/b.canvas.height||1;
        const wide=T.MathUtils.smoothstep(a,.62,1.58);
        surface.uniforms.aspect.value=a;
        const west=T.MathUtils.smoothstep(a,.97,1.65);
        surface.uniforms.sun.value.set(.488-.324*west,.844-.006*wide);
        surface.uniforms.sunKey.value.set(-1.2-9.8*west,18,-9);
        surface.uniforms.sunDrift.value=t*.0043;
      }
      if(motion.matches)surface.uniforms.strike.value.z=-100;
      for(const step of steps)step(t,motion.matches?0:pulse,age);
    },
    dispose(){
      /* CX_UNIFIED_DISPOSAL_122 */
      if(cxOceanDisposed)return;
      cxOceanDisposed=true;
      if (pirate) {
        for (const group of cxScaleGroups) {
          group.scale.divideScalar(cxOceanScale);
          group.updateMatrixWorld(true);
        }
      }
      clearTimeout(reset);
      if(pirate)reset=0;
      b.canvas.removeEventListener('pointerdown',touch);
      if(cxP7)window.removeEventListener('crownix:ocean-light',cxToggleSun);
      cxShadowFrame(false);
      board.removeFromParent();vista.removeFromParent();
      if(!pirate){
        for(const o of resources)o.dispose();
      }else{
        const cxResourceCount=resources.size;
        let cxReleased=0,cxFailed=0;

        for(const o of resources){
          try{
            o.dispose();
            cxReleased++;
          }catch(error){
            cxFailed++;
            console.warn(
              '[CROWNIX] Ocean resource disposal failed',
              error
            );
          }
        }

        resources.clear();
        movable.clear();
        shapes.clear();
        steps.length=0;
        board.clear();
        vista.clear();

        console.info('[CROWNIX] Ocean memory cleanup',{
          owned:cxResourceCount,
          released:cxReleased,
          failed:cxFailed,
          remaining:resources.size
        });
      }
    }
  };
}
