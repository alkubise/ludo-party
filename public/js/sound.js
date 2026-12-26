/* CROWNIX – realistic Foley bank. Short, compressed samples are fetched once
   and decoded into Web Audio buffers; no synthetic beeps for game effects. */
(function () {
  'use strict';
  var BASE = '/assets/audio/';
  var AMBIENCE_URL = BASE + 'realistic/ambience.json?v=2';
  var ctx = null, master = null, sfxGain = null, ambientGain = null, resumePending = null;
  var sfxOn = true, ambienceOn = true, ducked = false, unlocked = false;
  var ambientBuffer=null,ambientLoading=null,ambientSource=null,ambientRequest=0,ambientPending=false;
  var pageLive=true,focused=true,playbackEpoch=0;
  function foreground(){return pageLive&&focused&&!document.hidden;}

  /* CX_GAME_AUDIO_111565 */
  function cxAmbienceAllowed(){
    return foreground() &&
      document.body?.dataset.screen==='game' &&
      document.getElementById('screen-game')
        ?.classList.contains('active');
  }

  function cxSyncGameAudio(){
    if(!cxAmbienceAllowed()){
      if(ambientSource || ambientPending){
        stopAmbience();
      }
      return;
    }

    if(unlocked && ambienceOn){
      ensure();
      startAmbience();
    }
  }
  var buffers = Object.create(null), decoding = Object.create(null), bank = Object.create(null);
  var active = new Set(), last = Object.create(null), loadPromise = null;
  var loadedPacks=new Set(),nextFetchAt=0;
  var packs = ['ui','combat'].map(function(p){return BASE+'realistic/'+p+'.json?v='+ (p==='combat'?3:1);});

  function fetchBanks() {
    if (!loadPromise && Date.now()>=nextFetchAt) loadPromise = Promise.all(packs.filter(function(path){return !loadedPacks.has(path);}).map(function(path){
      return fetch(path,{cache:'force-cache'}).then(function(res){
        if(!res.ok)throw Error('Audio bank '+res.status);
        return res.json();
      }).then(function(data){Object.assign(bank,data);loadedPacks.add(path);}).catch(function(){});
    })).then(function(){if(loadedPacks.size<packs.length){nextFetchAt=Date.now()+5000;loadPromise=null;}});
    return loadPromise||Promise.resolve();
  }

  function ensure() {
    if (!unlocked || !foreground()) return false;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = foreground()?.55:0; master.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.gain.value = sfxOn?1:0;
      var limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-14;limiter.knee.value=10;limiter.ratio.value=5;
      limiter.attack.value=.003;limiter.release.value=.12;
      sfxGain.connect(limiter);limiter.connect(master);
      ambientGain = ctx.createGain(); ambientGain.gain.value = .105; ambientGain.connect(master);
      ctx.onstatechange=function(){if(ctx.state==='running'){if(!foreground())syncForeground();else startAmbience();}};
    }
    if (unlocked && foreground() &&
        ctx.state !== 'running' &&
        ctx.state !== 'closed' &&
        !resumePending) {
      try {
        resumePending = Promise.resolve(ctx.resume())
          .then(function () {
            resumePending = null;
            startAmbience();
          }, function () {
            resumePending = null;
          });
      } catch (e) {
        resumePending = null;
      }
    }
    return true;
  }
  function decode(key) {
    if(buffers[key])return Promise.resolve(buffers[key]);
    if(decoding[key])return decoding[key];
    decoding[key]=fetchBanks().then(function(){
      if(!bank[key]||!ctx)return null;
      var raw=atob(bank[key]),bytes=new Uint8Array(raw.length);
      for(var i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      return new Promise(function(resolve){
        var p=ctx.decodeAudioData(bytes.buffer,resolve,function(){resolve(null);});
        if(p&&p.then)p.then(resolve,function(){resolve(null);});
      }).then(function(buf){if(buf)buffers[key]=buf;return buf;});
    }).catch(function(){return null;}).then(function(buf){if(!buf)delete decoding[key];return buf;});
    return decoding[key];
  }
  function preload() {
    if (!unlocked || !foreground()) {
      fetchBanks();
      return;
    }
    if (!ensure()) return;
    fetchBanks().then(function(){Object.keys(bank).forEach(decode);});
  }
  // Never schedule stale audio after a scene is over. Cap simultaneous sources
  // on mobile, and avoid double-triggering the same event in adjacent frames.
  function sample(key, gain, rate, cooldown) {
    if(!sfxOn||!unlocked||!foreground())return;
    try{
      if(!ensure())return;
      var now=performance.now(),epoch=playbackEpoch;
      if(now-(last[key]??-Infinity)<(cooldown??65))return;
      last[key]=now;
      function start(buf){
        if(!buf||!sfxOn||!foreground()||epoch!==playbackEpoch||ctx.state!=='running'||performance.now()-now>300)return;
        if(active.size>=12)return;
        var src=ctx.createBufferSource(),g=ctx.createGain();
        src.buffer=buf;src.playbackRate.value=rate||1;g.gain.value=gain??.65;
        src.connect(g);g.connect(sfxGain);active.add(src);
        src.onended=function(){active.delete(src);try{src.disconnect();g.disconnect();}catch(e){}};
        src.start();
      }
      if(buffers[key])start(buffers[key]);else decode(key).then(start);
    }catch(e){/* audio must never block play */}
  }
  function vary(){return .96+Math.random()*.08;}
  let hoofIndex=0;
  function steel(kind,gain,rate){
    sample(kind+'-'+(1+Math.floor(Math.random()*4)),gain,rate);
  }
  var S={
    click:function(){sample('click',.52,vary(),75);},
    card:function(){sample('card',.65,vary());},
    select:function(){sample('select',.6,vary());},
    dice:function(){sample('throw',.62,1);},
    rattle:function(){sample('rattle',.58,1);},
    step:function(){sample('step',.42,vary());},
    hoof:function(){sample(['hoof','hoof2','hoof3','hoof4'][hoofIndex++%4],.60,.88*vary(),85);},
    gallop:function(){sample('gallop',.49,1.22*vary(),850);},
    shieldRaise:function(){sample('draw',.55,vary());},
    draw:function(){steel('strike',.55,1.25);},
    swing:function(){steel('strike',.75,1);},
    clash:function(){steel('clash',.9,.96+Math.random()*.1);},
    block:function(){sample('block',.78,vary());},
    strike:function(){steel('strike',1,1);},
    fall:function(){sample('fall',.7,vary());},
    capture:function(){sample('strike',.68,.9);},
    thud:function(n){sample('impact',.68/(1+(n||0)*.16),.94);},
    bow:function(){sample('bow',.72,vary());},
    arrow:function(){sample('arrow',.47,vary());},
    spear:function(){sample('spear',.75,vary());},
    impact:function(){sample('impact',.76,vary());},
    trap:function(){sample('trap',.67,vary());},
    wall:function(){sample('wall',.68,vary());},
    heal:function(){sample('heal',.58,vary());},
    horn:function(){sample('horn',.65,1,800);},
    horse:function(){sample('horse',.33,.96*vary(),6500);},
    home:function(){sample('confirm',.62,1);},
    turn:function(){sample('select',.5,1);},
    pop:function(){sample('click',.4,.85);},
    win:function(){sample('win',.68,1,700);},
    tick:function(){sample('tick',.36,1,650);},
    error:function(){sample('error',.58,1);},
    // Character bubbles remain text; do not fake speech using pitched beeps.
    character:function(){ }
  };
  // Fetch compressed assets early, without trying to play until a user gesture.
  fetchBanks();
  // Quiet instrumental score, with silence on load failure.
  function decodeAmbience(){
    if(ambientBuffer)return Promise.resolve(ambientBuffer);
    if(ambientLoading)return ambientLoading;
    ambientLoading=fetch(AMBIENCE_URL,{cache:'force-cache'})
      .then(function(r){if(!r.ok)throw Error('Ambience '+r.status);return r.json();})
      .then(function(data){
        var raw=atob(data.loop),bytes=new Uint8Array(raw.length);
        for(var i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
        return new Promise(function(resolve){
          var q=ctx.decodeAudioData(bytes.buffer,resolve,function(){resolve(null);});
          if(q&&q.then)q.then(resolve,function(){resolve(null);});
        });
      }).then(function(buf){ambientBuffer=buf;return buf;})
      .catch(function(){return null;})
      .then(function(buf){ambientLoading=null;return buf;});
    return ambientLoading;
  }
  function stopAmbience(){
    ambientRequest++;ambientPending=false;
    if(!ambientSource)return;
    var src=ambientSource;ambientSource=null;
    try{src.stop();src.disconnect();}catch(e){}
  }
  function stopEffects(){
    active.forEach(function(src){try{src.stop();}catch(e){}});
    active.clear();
  }
  function startAmbience(){
    if(!ambienceOn||!unlocked||!cxAmbienceAllowed()||!ctx||ctx.state!=='running'||ambientSource||ambientPending)return;
    var request=++ambientRequest;ambientPending=true;
    decodeAmbience().then(function(buf){
      if(request!==ambientRequest)return;
      ambientPending=false;
      if(!buf||!ambienceOn||!cxAmbienceAllowed()||ctx.state!=='running'||ambientSource)return;
      try{
        var src=ctx.createBufferSource();
        src.buffer=buf;src.loop=true;src.connect(ambientGain);
        ambientGain.gain.value=ducked?.037:.105;
        ambientSource=src;
        src.onended=function(){if(ambientSource===src)ambientSource=null;try{src.disconnect();}catch(e){}};
        src.start();
      }catch(e){ambientSource=null;}
    });
  }
  function setAmbience(v){
    ambienceOn=!!v;
    if(!ambienceOn){stopAmbience();return;}
    if(unlocked&&foreground()){ensure();startAmbience();}
  }
  function syncForeground(){
    if(!foreground()){
      // Silence first, even if a browser takes time to suspend Web Audio.
      playbackEpoch++;
      if(master)master.gain.value=0;
      stopAmbience();stopEffects();
      if(ctx&&ctx.state!=='closed')try{var p=ctx.suspend();if(p&&p.catch)p.catch(function(){});}catch(e){}
      return;
    }
    if(master)master.gain.value=.55;
    if(unlocked){ensure();startAmbience();}
  }
  function unlock(){
    if(!pageLive||document.hidden)return;
    focused=true;unlocked=true;
    try{ensure();preload();syncForeground();}catch(e){}
  }
  document.addEventListener('visibilitychange',function(){
    if(!document.hidden)focused=document.hasFocus?document.hasFocus():true;
    syncForeground();
  });
  window.addEventListener('blur',function(){focused=false;syncForeground();});
  window.addEventListener('focus',function(){focused=true;syncForeground();});
  window.addEventListener('pagehide',function(){pageLive=false;syncForeground();});
  window.addEventListener('pageshow',function(){pageLive=true;focused=document.hasFocus?document.hasFocus():true;syncForeground();});
  document.addEventListener('freeze',function(){pageLive=false;syncForeground();});
  document.addEventListener('resume',function(){pageLive=true;syncForeground();});
  document.addEventListener('pointerdown',unlock,{passive:true,capture:true});
  document.addEventListener('keydown',unlock,{capture:true});

  function cxInstallGameAudio(){
    const observer=new MutationObserver(
      cxSyncGameAudio
    );

    observer.observe(document.body,{
      attributes:true,
      attributeFilter:['data-screen']
    });

    const game=document.getElementById('screen-game');

    if(game){
      observer.observe(game,{
        attributes:true,
        attributeFilter:['class']
      });
    }

    cxSyncGameAudio();
  }

  if(document.readyState==='loading'){
    document.addEventListener(
      'DOMContentLoaded',
      cxInstallGameAudio,
      {once:true}
    );
  }else{
    cxInstallGameAudio();
  }

  window.Sound = Object.assign(S, {
    setSfx: function (v) {
      sfxOn=!!v;
      if(sfxGain)sfxGain.gain.value=sfxOn?1:0;
      if(!sfxOn){playbackEpoch++;stopEffects();}
      else preload();
    },
    setAmbience:setAmbience,
    // Compatibility for older cached clients: this controls ambience only.
    setMusic:setAmbience,
    duck:function(on){
      ducked=!!on;if(ambientGain)ambientGain.gain.value=on?.037:.105;
    },
    unlock:unlock
  });
})();
