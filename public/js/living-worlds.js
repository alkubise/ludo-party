// Royal Memory scenery. The match, its projection and all picking of riders
// belong to Board3D. Only the local player sees these cosmetic interactions.
import * as T from '/vendor/three.module.js';

const PI=Math.PI, TAU=2*PI, {sin,cos}=Math;
const gold=0xf6ad36, bronze=0x804023, brass=0xffda76, ink=0x14172c, cream=0xffeed2;
const teams={red:0xd31932,green:0x009953,blue:0x085dda,yellow:0xffb209};
const palettes={
  ocean:[0xffdfaa,0xa07542,0x396566], neon:[0xe4e3ff,0xe69f5f,0x234265],
  royal:[0xfff3e6,gold,0xa695b8], desert:[0xedd6ac,bronze,0x311825],
  wood:[0xc6a89d,0x56404b,0x332432]
};

// Water, cloud banks, currents, hot basalt and midnight enamel, in world units.
function horizon(mode) {
  return new T.ShaderMaterial({
    uniforms:{time:{value:0},strike:{value:new T.Vector3(0,0,-100)}},
    defines:{REALM:mode},toneMapped:false,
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
          float shoal=clamp(1.25-length(p*vec2(.055,.094))+.44*n,0.,1.);
          float surf=length(abs(p-vec2(0.,.22))-4.5)-2.89;
          float edge=abs(surf+.09*sin(4.*t+6.*m)+.31*(fine-.5));
          float line=abs(noise(p*2.4+vec2(n,m)+t*.23)-.5);
          c=mix(vec3(.015,.17,.38),vec3(.02,.82,.83),shoal)*(.7+.35*m+.19*fine);
          c+=vec3(.12,.46,.39)*exp(-edge*1.8)+.18*exp(-line*42.);
          c+=.86*exp(-edge*13.)+.75*smoothstep(.76,.96,fine)*m;
        #elif REALM == 1
          float ray=pow(.5+.5*sin(p.x*3.+p.y*.38+2.*n+t*.26),5.);
          c=mix(vec3(.004,.058,.18),vec3(0.,.75,.87),clamp(.32-.039*p.y,0.,1.)*(.6*n+.5));
          c+=vec3(.06,.45,.56)*ray*(.65-.025*p.y)*(.3+.5*m);
        #elif REALM == 2
          float cloud=.66*noise(p*.37+vec2(t*.08,0))+.23*n+.11*m;
          c=mix(vec3(1.,.71,.61),vec3(.38,.55,.91),smoothstep(-14.,4.,p.y));
          c=mix(c,vec3(1.,.95,.92),smoothstep(.15,.67,cloud));
          c+=vec3(.38,.36,.07)*exp(-length(p+vec2(0.,13.))*.32);
        #elif REALM == 3
          c=vec3(.05,.09,.18)*(.52+n+m*.44)+vec3(.07,.12,.19)*pow(n,3.);
          c+=vec3(.46,.26,.1)*exp(-abs(length(p)-12.)*36.);
        #else
          float crust=abs(noise(p*.87+vec2(m,n)*.61+vec2(0.,-t*.19))-.5);
          float lava=exp(-crust*11.)+.61*exp(-abs(fine-.5)*30.);
          c=mix(vec3(.23,.052,.096),vec3(1.45,.23,.007),smoothstep(.18,.77,lava+.31*n));
          c+=vec3(.7,.72,.16)*pow(lava*.85,3.);
        #endif
        c*=1.-.34*smoothstep(7.,17.,length(p));
        gl_FragColor=vec4(c+rip*.5,1.);
      }`
  });
}

export function createWorld(b,id) {
  const L=window.Ludo, [stone,trim,rock]=palettes[id];
  const pirate=id==='ocean', sea=id==='neon', sky=id==='royal', clock=id==='desert', lava=id==='wood';
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const steps=[], resources=new Set(), movable=new Set(), shapes=new Map();
  const own=o=>{resources.add(o);return o};
  let seed=734, start=performance.now(), hit=-100, time=0;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const add=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o};
  const group=(p,...xyz)=>add(p,new T.Group(),...xyz);
  const board=group(b.root), vista=group(b.scene);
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
  const satin=own(new T.MeshPhongMaterial({color:0xffffff,shininess:29,specular:0x242333}));
  // Mineral grain and baked contact shading. Use the same shader for all
  // opaque instances, including on phones without a shadow map.
  const focus={value:new T.Vector4(0,0,0,0)};
  satin.onBeforeCompile=shader=>{
    shader.uniforms.focusPoint=focus;
    shader.vertexShader='varying vec3 worldPt;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nworldPt=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='uniform vec4 focusPoint; varying vec3 worldPt;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec2 rp=worldPt.xz;',
      'vec2 delta=abs(rp)-4.5;',
      'float grit=fract(sin(dot(floor((rp+worldPt.y*.3)*59.),vec2(41.2,18.4)))*43758.545);',
      'float marble=sin(6.*rp.x+5.*rp.y+sin(rp.x*3.)+sin(rp.y*3.+grit*.3));',
      'float edge=length(delta);',
      'float occlusion=1.-.43*smoothstep(1.74,2.64,edge);',
      'if(edge<2.84&&abs(worldPt.y)<.027)diffuseColor.rgb*=occlusion*(.83+.18*marble);',
      'float rim=max(abs(fract(rp.x+.5)-.5),abs(fract(rp.y+.5)-.5));',
      'if(edge>2.84&&abs(worldPt.y-.04)<.023)diffuseColor.rgb*=1.-.45*smoothstep(.34,.485,rim);',
      'diffuseColor.rgb*=.89+.19*grit+.065*marble;',
      'float halo=1.-smoothstep(.05,1.45,distance(worldPt,focusPoint.xyz));',
      'diffuseColor.rgb+=vec3(.82,.47,.095)*halo*focusPoint.w;'
    ].join('\n'));
  };
  const shine=own(new T.MeshBasicMaterial({toneMapped:false}));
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
  // Bake stationary descendants by shape. One upload per batch, independent
  // transforms only for articulated parts and the two coordinate systems.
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
    for(const list of sets.values()){
      const a=own(new T.InstancedMesh(list[0].geometry,list[0].material,list.length));
      list.forEach((m,i)=>{
        a.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));
        a.setColorAt(i,new T.Color(m.userData.tint));
      });
      root.add(a);
    }
    for(const m of remove)m.removeFromParent();
  }

  const surface=own(horizon(['ocean','neon','royal','desert','wood'].indexOf(id)));
  const floor=add(vista,new T.Mesh(own(new T.PlaneGeometry(46,62)),surface),0,pirate?-.44:-3.4,0);
  floor.rotation.x=-PI/2;
  const s=new T.Shape();
  s.moveTo(-.35,-.434);s.lineTo(.35,-.434);s.quadraticCurveTo(.434,-.434,.434,-.35);
  s.lineTo(.434,.35);s.quadraticCurveTo(.434,.434,.35,.434);
  s.lineTo(-.35,.434);s.quadraticCurveTo(-.434,.434,-.434,.35);
  s.lineTo(-.434,-.35);s.quadraticCurveTo(-.434,-.434,-.35,-.434);
  const slab=own(new T.ExtrudeGeometry(s,{depth:.17,bevelThickness:.06,bevelSize:.052,bevelSegments:2,curveSegments:3}));
  slab.rotateX(-PI/2);
  function tile([u,v],lane,safe,startColor){
    const x=u-7,z=v-7;
    box(board,rock,x,-.48,z,1,.53,1);
    part(board,slab,trim,x,-.35,z,1.035,.68,1.035);
    part(board,slab,lane?teams[lane]:stone,x,-.186,z);
    if(lane){
      const arrow=group(board,x,.052,z);
      arrow.rotation.y=Math.atan2(-x,-z);
      for(const sign of [-1,1])box(arrow,0xfff8cf,.124*sign,0,0,.384,.023,.095,true).rotation.y=sign*.73;
    }else if(safe){
      const c=teams[startColor]||bronze;
      drum(board,c,x,.055,z,.238,.015,1,30);
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        box(board,brass,x+.086*sin(a),.065,z+.086*cos(a),.084,.012,.205,true).rotation.y=a;
      }
    }
  }
  L.TRACK.forEach((cell,i)=>tile(cell,null,L.SAFE.has(i),L.COLORS.find(c=>L.START[c]===i)));
  for(const c of L.COLORS)L.LANES[c].forEach(cell=>tile(cell,c));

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
    drum(pole,bronze,0,.85,0,.042,1.8);gem(pole,brass,0,1.82,0,.095,.17,.095);
    const cloth=group(pole,0,1.33,0);
    box(cloth,c,.32,0,0,.64,.77,.046);
    for(const y of [-.36,.36])box(cloth,gold,.32,y,0,.65,.05,.058);
    gem(cloth,brass,.32,0,.04,.12,.22,.05);
    cloth.rotation.x=-.58;
    move(cloth,(t,p)=>cloth.rotation.y=.25*sin(t*3+x)+p);
  }
  function palm(p,x,z,size){
    const tree=group(p,x,0,z);tree.scale.setScalar(size);
    tree.rotation.y=x;
    for(let i=0;i<8;i++)drum(tree,i%2?0x734022:0x96542a,.005*i*i,.104+i*.214,0,.136-i*.005,.25,.86,8);
    const fan=group(tree,.27,1.74,0);
    orbit(9,.5,(x,z,a,i)=>{
      const leaf=group(fan);leaf.rotation.y=a;
      for(let k=0;k<3;k++){
        gem(leaf,[0x21741d,0x76ab19,0x3b951b][i%3],0,.16+.13*(i%2)-.074*k*k,.21+k*.32,.161-k*.018,.073,.35).rotation.x=.31*k-.18;
      }
    });
    ball(fan,0x784321,0,-.06,.104,.13);
    move(fan,(t,p)=>fan.rotation.z=.095*sin(t*2+z)+.38*p);
  }
  function dome(p,x,y,z,r){
    const d=group(p,x,y,z);d.scale.setScalar(r);
    drum(d,cream,0,.15,0,1,.3);drum(d,gold,0,.34,0,.94,.08);
    orbit(8,.77,(a,b)=>{
      drum(d,cream,a,1.03,b,.107,1.39);
      drum(d,gold,a,1.63,b,.16,.18);
    });
    drum(d,brass,0,1.82,0,1,.22);
    ball(d,0x134fa6,0,1.95,0,.9,.84,.9);
    for(let i=0;i<4;i++){
      const arch=ring(d,gold,0,1.95,0,.89,.038);
      arch.rotation.set(0,i*PI/4,0);
    }
    drum(d,gold,0,2.97,0,.14,.66,0);ball(d,brass,0,2.78,0,.16);
  }
  function falls(p,x,y,z,h,w){
    const fall=group(p,x,y,z);
    box(fall,0x58b9ea,0,-h/2,0,w,h,.14);
    const mist=group(fall);
    for(let i=0;i<14;i++){
      const u=(rand()-.5)*w;
      box(mist,i%3?0x9ddfff:0xffffff,u,-rand()*h*.76,.1,.017+rand()*.04,h*.25,.04,true);
      ball(fall,0xc2eeff,u,-h,.1+rand()*.21,.08+rand()*.12,.09,.18);
    }
    move(mist,(t,p)=>mist.position.y=-.13*h*(t*2%1)-p*.18);
  }
  function bridge(x,z){
    const g=group(board,x*.5,-.28,z*.5);
    g.rotation.y=Math.atan2(x,z);
    const length=1.48;g.translateZ(.36);
    for(let j=0;j<11;j++){
      const f=j/10, v=(f-.5)*length;
      box(g,sky?0x69ccff:lava?0x493139:j%2?0xb97637:0xcc924f,0,.11*f*f,v,.88,.12,.192);
      for(const side of [-1,1]){
        if(j%5===0)drum(g,sky?cream:bronze,side*.43,.1,v,.07,.5);
        bar(g,sky?gold:lava?0x99818b:0x834627,[side*.43,.34-.12*sin(f*TAU),v],[side*.43,.34-.12*sin((f+.1)*TAU),v+.2],.038);
      }
    }
  }
  function camp(c){
    const [u,v]=L.BASE_ORIGIN[c], x=u-4.5,z=v-4.5;
    const island=group(board,x,0,z), tint=teams[c];
    if(!clock&&!sea)bridge(x,z);
    // Face the player at every quarter turn. The land and the riders stay in
    // board coordinates while tall decorations occupy the back of each camp.
    const decor=group(island);
    move(decor,()=>decor.rotation.y=-b.root.rotation.y);
    if(sky||lava||sea){
      orbit(23,1.91,(x,z,a,i)=>{
        const s=.43+rand()*.49;
        gem(island,rock,x,-1.03,z,s,1.02+rand()*.14,s);
      });
      drum(island,rock,0,-1.53,0,sky?.38:1.79,2.84,sky?6.5:1.4,15);
    }
    if(clock)gear(island,0,-.65,0,2.62,(x*z>0?1:-1)*.14);
    drum(island,rock,0,-.42,0,2.56,.64,1.02,36);
    drum(island,pirate?stone:sky?0x69963c:lava?0x483844:tint,0,-.101,0,2.57,.17,1,40);
    if(!pirate)ring(island,lava?0x715051:gold,0,-.01,0,2.51,.077);
    if(clock||sea)ring(island,brass,0,-.01,0,2.21,.024);
    orbit(pirate?36:24,2.51,(x,z,a,i)=>{
      if(pirate){
        gem(island,[rock,0x79806b,0xb9a184][i%3],x,-.18,z,.19+rand()*.36,.24+rand()*.15,.41);
        if(i%4===0)for(let j=-1;j<=1;j++)gem(island,j?0x539414:0x9abc29,x,.11,z,.08,.3,.097).rotation.z=j*.89;
      }else if(sky||clock||lava){
        if(i%2===0){
          box(island,sky?cream:rock,x,.048,z,.26,.38,.25).rotation.y=a;
          box(island,lava?0x7e6260:gold,x,.25,z,.28,.074,.29).rotation.y=a;
        }
        if(sky&&i%3===1)for(let j=0;j<5;j++)ball(island,j%2?0xff86b5:0xf34e7f,x+rand()*.32-.16,rand()*.24,z+rand()*.23,.098);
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
    if(sky||sea||clock){
      orbit(16,2.06,(x,z,a,i)=>{
        const filigree=group(island,x,.013,z);
        filigree.rotation.y=a+PI*.25;
        for(const k of [-1,1]){
          box(filigree,brass,k*.091,0,0,.021,.018,.21);
          box(filigree,brass,0,0,k*.091,.21,.018,.021);
        }
      });
    }
    if(pirate){palm(decor,-2.09,-1.43,.87);palm(decor,2.02,-1.52,.76)}
    if(sky)dome(decor,0,0,-2.02,.52);
    if(sea){
      for(const k of [-1,1]){
        drum(decor,cream,k*1.8,.66,-1.68,.177,1.47,.87,10);
        drum(decor,brass,k*1.8,1.4,-1.68,.25,.13);
      }
      curve(decor,cream,[[-1.8,1.45,-1.68],[0,2.12,-2],[1.8,1.45,-1.68]],.13);
    }
    if(lava){
      drum(decor,tint,0,.35,-2,.64,.7,.92,10);
      drum(decor,tint,0,1.06,-2,.81,.74,0,10);
      ring(decor,gold,0,.72,-2,.79,.038);
      box(decor,ink,0,.29,-1.4,.47,.65,.085);
      ball(decor,gold,0,1.45,-2,.092);
    }
    if(!sea&&!clock)flag(decor,teams[c],sky||lava?-1.95:-.4,-2);
    if(clock){
      for(let i=0;i<3;i++)gem(decor,brass,(i-1)*.22,.12,2.44,.16,.14,i===1?.36:.24);
    }
  }
  L.COLORS.forEach(camp);

  const centre=group(vista);
  let scale=1;
  if(!pirate){
    drum(vista,rock,0,-.42,0,1.49,.85);
    ring(vista,lava?bronze:gold,0,0,0,1.38,.079);
    ring(vista,brass,0,.014,0,1.26,.03);
  }
  function ship(x,z,scale){
    const hull=group(vista,x,.02,z);hull.scale.setScalar(scale);
    hull.rotation.order='YXZ';hull.rotation.x=-.67;
    for(let i=0;i<5;i++){
      const width=2.18-i*.115;
      ball(hull,i%2?0x4e251a:0x683522,0,-i*.155,0,width,.19,.69-i*.068);
      ball(hull,gold,0,-i*.155+.075,0,width+.025,.052,.703-i*.068);
    }
    for(let j=-4;j<=4;j++)ball(hull,ink,j*.35,-.26,.68-.018*j*j,.094);
    box(hull,bronze,1.36,.34,0,.97,.62,1.04);
    for(let i=0;i<4;i++)box(hull,brass,1.03+i*.218,.39,.54,.123,.23,.059);
    box(hull,gold,1.36,.652,0,1.07,.099,1.15);
    bar(hull,gold,[-1.76,0,0],[-2.82,.79,0],.052);
    for(let i=-1;i<=1;i++){
      const mast=group(hull,i*1.1,i===1?.44:0,0),h=i?1.89:2.64;
      drum(mast,bronze,0,h/2,0,.046,h);
      bar(mast,bronze,[0,h,0],[-1.64,-.02,0],.018);
      bar(mast,bronze,[0,h,0],[1.28,-.02,0],.018);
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
        part(sail,sheet,k?0x9e1631:0xc41931,0,-v*.54,0,w,v,1);
        if(!k){
          gem(sail,brass,0,-v*.46,.211,.113,.27,.053);
          for(const j of [-1,1])gem(sail,gold,j*.14,-v*.49,.215,.078,.173,.038).rotation.z=j*-.76;
        }
        move(sail,(t,p)=>sail.rotation.y=.26*sin(t*2+i)+.72*p);
      }
      box(mast,0xd01735,.21,h,0,.47,.17,.023);
    }
    move(hull,(t,p)=>{
      hull.position.set(x+.56*sin(t*.46)+.68*p,.16*sin(t*1.6)+p*.3,z);
      hull.rotation.z=.058*sin(t*2)+p*.18;hull.rotation.y=.13+.19*sin(t*.6);
    });
  }
  if(pirate){
    for(const sign of [-1,1]){
      for(let i=0;i<8;i++){
        const r=.17+rand()*.46;
        gem(vista,i%2?0x526264:0x848985,sign*(2.2+rand()*1.57),-.19,8.37+rand(),r,r*1.32,r);
      }
    }
    ship(.48,-9.04,1.05);
    for(const side of [-1,1]){
      const cliff=group(vista,7.44*side,-.27,-10.34);
      for(let i=0;i<21;i++){
        const x=rand()*4-2,z=rand()*4-2,h=rand()*(side===1?1.5:3.5);
        gem(cliff,i%2?0x64787f:0x7b7964,x,0,z,.99,h,.99);
        if(i%3===0)gem(cliff,0x417b17,x,h*.74,z,.67,.34,.79);
      }
      palm(cliff,.36,-.14,1.42);
      if(side<0)falls(cliff,1.13,2.92,2.15,2.92,1.11);
    }
    const chest=group(centre,0,.016,0);chest.rotation.y=.48;
    box(chest,bronze,0,.05,0,1.46,.63,.91);
    box(chest,brass,0,.34,0,1.48,.073,.92);
    const lid=group(chest,0,.34,-.45);
    ball(lid,0xc98124,0,0,.45,.83,.42,.47);
    for(const k of [-.59,-.34,.34,.59]){
      box(chest,gold,k,.04,.01,.077,.64,.94);
      ring(lid,brass,k,0,.45,.44,.045).rotation.set(0,PI/2,0);
    }
    for(let i=0;i<17;i++)ball(chest,i%3?gold:brass,rand()*1.27-.635,.389,rand()*.71-.36,.113,.06,.1,true);
    box(chest,brass,0,.21,.49,.251,.35,.083);ball(chest,ink,0,.2,.55,.065);
    move(lid,(t,p)=>lid.rotation.x=-1.53*p);
    move(chest,t=>chest.position.y=.075*sin(2*t));
  }
  if(sea){
    const octo=group(vista,-1.25,.69,-9.91);
    const iris=0x974ab9;
    ball(octo,iris,0,.72,0,1.97,1.76,1.49);
    for(const d of [-1,1]){
      ball(octo,0x81eefc,d*.77,1.24,.99,.39);
      ball(octo,ink,d*.77+.055,1.35,1.06,.31);
      ball(octo,0xffffff,d*.77+.14,1.56,1.18,.09);
      for(let i=0;i<4;i++){
        const arm=group(octo,1.08*d,.02,i*.36-.6);
        const pts=[[0,0,0],[1.33*d,.37,i*.27],[d*(2.28+i*.55),1.1*sin(i*2),i*.34],[d*(2.74+i*.64),.65,i*.39-.5],[d*(2.39+i*.67),.91,i*.38-1]];
        curve(arm,i%2?0x833ab7:0xb061c8,pts,.28-i*.023);
        const path=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));
        for(let j=1;j<10;j++){
          const v=path.getPoint(j/10);ball(arm,0xff9dd4,v.x,v.y+.18,v.z+.093,.096);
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
    ball(pearl,0xffecf8,0,0,0,.68);ball(pearl,0xfff9ff,.22,.62,.13,.089);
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
    for(const side of [-1,1]){
      for(let j=0;j<3;j++){
        const x=side*(2.44+2.51*j),z=-10.54+1.38*(j%2);
        const citadel=group(vista,x,-.37,z);
        drum(citadel,rock,0,-1.5,0,.19,2.87,8,11);
        drum(citadel,0x7ea53a,0,0,0,1.46,.27);
        dome(citadel,0,0,0,.8);
        for(const sign of [-1,1])dome(citadel,sign*.88,.04,.49,.388);
        falls(citadel,-.45,0,1.28,3.18,.35);
      }
      falls(vista,side*4.6,-.13,7,3.35,.62);
      const blimp=group(vista);
      ball(blimp,0xefbc76,0,0,0,.78,.36,.37);
      for(const i of [-1,1])ring(blimp,bronze,i*.35,0,0,.332,.031).rotation.set(0,PI/2,0);
      box(blimp,bronze,0,-.27,.34,.43,.25,.28);
      move(blimp,(t,p)=>blimp.position.set(side*(4+sin(t*.63)+p),1.55,-9.27+.51*sin(t)));
    }
    dome(centre,0,0,0,.73);
    for(let i=0;i<4;i++)dome(centre,.69*cos(i*PI/2),0,.69*sin(i*PI/2),.247);
    move(centre,(t,p)=>centre.rotation.y=.08*sin(t*.81)+p*.9);
  }

  if(clock){
    const dial=group(vista,0,-1.41,-11.83);
    drum(dial,0x142447,0,0,0,6,.44,1,60);
    for(const r of [1.5,3.71,4.13,5.78])ring(dial,gold,0,.23,0,r,.054);
    orbit(60,5.17,(x,z,a,i)=>{
      box(dial,i%5?gold:brass,x,.245,z,i%5?.047:.138,.08,i%5?.31:.96).rotation.y=a;
      if(i%5===0)gem(dial,brass,x*.62,.32,z*.62,.14,.12,.29).rotation.y=a;
    });
    for(const rate of [.18,-.051]){
      const hand=group(dial,0,.4,0);
      box(hand,brass,0,0,1.59,.124,.11,rate>0?5:3.6);gem(hand,gold,0,0,rate>0?4:3.4,.27,.11,.51);
      move(hand,(t,p)=>hand.rotation.y=rate*t+rate*13+p*PI);
    }
    ball(dial,gold,0,.55,0,.47);
    for(const side of [-1,1]){
      gear(vista,side*6.6,-1.7,-10,2.31,side*.27);
      gear(vista,side*3.58,-1.92,10.23,2.46,-side*.33);
    }
    gear(vista,0,-2.22,11.91,3.61,.25);
    const pendulum=group(vista,0,-.42,7.17);
    box(pendulum,gold,0,0,.93,.13,.14,1.94);
    ball(pendulum,gold,0,0,1.94,.52);
    move(pendulum,(t,p)=>pendulum.rotation.y=(.43+.28*p)*sin(t*2));
    gear(centre,0,.09,0,1.35,.11);
    const hour=group(centre,0,.8,0);hour.rotation.x=-.92;
    for(const side of [-1,1]){
      drum(hour,gold,0,side*.92,0,.79,.17);
      drum(hour,brass,0,side*.81,0,.68,.07);
      drum(hour,0xffaf14,0,side*.34,0,.45,.64,.048,25,true).rotation.x=side>0?PI:0;
      curve(hour,0xfff3be,[[side*.54,.81,0],[side*.47,.39,0],[side*.09,0,0],[side*.47,-.39,0],[side*.54,-.81,0]],.031,true);
      drum(hour,gold,side*.69,0,0,.045,1.89);
    }
    move(hour,(t,p)=>hour.rotation.z=PI*(.5+.5*Math.tanh(7*sin(.48*t)))+p*PI);
  }
  if(lava){
    for(let i=0;i<31;i++){
      const x=i*.68-10,z=-11.84+rand()*2,h=1.3+rand()*3;
      gem(vista,i%2?rock:0x482232,x,-.78,z,1.34,h,1.44);
      if(i%4===0){
        const fall=group(vista,x,.18,z+1.01);
        box(fall,0xff4207,0,0,0,.48,4.84,.21,true);
        box(fall,0xffc33a,0,0,.114,.104,4.73,.069,true);
        move(fall,(t,p)=>fall.scale.x=.86+.16*sin(t*4+i)+p);
      }
    }
    const dragon=group(vista,0,.77,-9.37);dragon.rotation.x=-.76;
    gem(dragon,0x332c40,0,0,0,1.77,1.87,1.05);
    gem(dragon,0x503b4e,0,.53,.76,.47,1.47,.52);
    for(const side of [-1,1]){
      curve(dragon,0x604a5b,[[side*.85,.7,0],[side*2.04,1.36,.09],[side*1.95,2.27,0]],.298);
      drum(dragon,0xb2a1a1,side*1.76,2.52,0,.31,1,0,9).rotation.z=side*.46;
      for(let j=0;j<3;j++)gem(dragon,0x532f45,side*1.22,.88-.65*j,.19,.38,.92,.46).rotation.z=-side*.93;
      gem(dragon,0xff3205,side*.65,.025,.94,.49,.19,.15,true).rotation.z=side*.43;
      gem(dragon,0xffed4a,side*.65,.029,1.063,.29,.096,.077,true).rotation.z=side*.43;
      gem(dragon,0x44384e,side*.78,.45,.97,.98,.31,.27).rotation.z=side*.44;
      gem(dragon,0x5d3845,side*.37,-.55,1.14,.55,.39,.43);
      drum(dragon,cream,side*.47,-.95,1.12,.164,.62,0,8).rotation.x=PI;
    }
    gem(dragon,0xff4504,0,-1,.83,.74,.99,.46,true);
    const flame=group(dragon,0,-1.16,1.14);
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
    move(jewel,(t,p)=>{jewel.rotation.y=t+p*3;jewel.position.y=.92+.15*sin(t*2.6)+p*.65});
  }

  // Drifting spray, bubbles, pollen, gold dust or cinders in the open spaces.
  const motes=group(vista);
  for(let i=0;i<(b.low?38:87);i++){
    const x=rand()*19-9.5,z=rand()*29-14.5;
    if(Math.abs(x)<1.62&&Math.abs(z)<7.66||Math.abs(z)<1.67)continue;
    const r=.016+rand()*.034;
    if(sea)ring(motes,0x99faff,x,.1+rand()*1.4,z,.057,.012,true);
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
  let reset;
  const ray=new T.Raycaster();
  function touch(e){
    if(e.button!==0||b._duelOn||!vista.visible)return;
    const r=b.canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},b.camera);
    const pt=ray.intersectObjects([board,vista],true).find(h=>h.object.parent!==ripple)?.point;
    if(!pt)return;
    hit=(performance.now()-start)/1000;
    if(motion.matches){
      clearTimeout(reset);
      reset=setTimeout(()=>{hit=-100;b.dirty=true},340);
    }
    // Compare in projection space so a tall mast, arch or waterfall can be
    // touched anywhere on its visible length without moving distant props.
    const point=pt.clone().project(b.camera), pivot=new T.Vector3();
    for(const o of movable){
      o.getWorldPosition(pivot).project(b.camera);
      const d=Math.hypot((point.x-pivot.x)*470.5,(point.y-pivot.y)*836);
      o.userData.response=1-T.MathUtils.smoothstep(d,107,240);
    }
    focus.value.set(pt.x,pt.y,pt.z,0);
    ripple.position.copy(pt).addScaledVector(ray.ray.direction,-.12);
    surface.uniforms.strike.value.set(pt.x,pt.z,hit);
    b.dirty=true;
  }
  b.canvas.addEventListener('pointerdown',touch,{passive:true});
  return {
    frame(cine){
      vista.visible=board.visible=!cine;
      if(cine)return;
      time=(performance.now()-start)/1000;
      const age=time-hit, pulse=age<1.56?sin(PI*age/1.56):0;
      focus.value.w=motion.matches ? Number(age<.34) : (age<.83?sin(PI*age/.83):0);
      const t=motion.matches?0:time;
      const occupied=Object.values(b.tokens).some(piece=>piece.pos===L.FINISH);
      const target=occupied ? .46 : 1;
      scale=motion.matches?target:T.MathUtils.lerp(scale,target,.26);
      centre.scale.setScalar(scale);
      surface.uniforms.time.value=t;
      if(motion.matches)surface.uniforms.strike.value.z=-100;
      for(const step of steps)step(t,motion.matches?0:pulse,age);
    },
    dispose(){
      clearTimeout(reset);
      b.canvas.removeEventListener('pointerdown',touch);
      board.removeFromParent();vista.removeFromParent();
      for(const o of resources)o.dispose();
    }
  };
}
