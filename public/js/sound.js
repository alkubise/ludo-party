/* CROWNIX – realistic Foley bank. Short, compressed samples are fetched once
   and decoded into Web Audio buffers; no synthetic beeps for game effects. */
(function () {
  'use strict';
  var BASE = '/assets/audio/';
  var MUSIC_URL = BASE + 'music/bards-tale.mp3';
  var ctx = null, master = null, sfxGain = null, musicGain = null, musicTimer = null, step = 0;
  var sfxOn = true, musicOn = false, musicEl = null, musicFailed = false;
  var buffers = Object.create(null), decoding = Object.create(null), bank = Object.create(null);
  var active = new Set(), last = Object.create(null), loadPromise = null;
  var loadedPacks=new Set(),nextFetchAt=0;
  var packs = ['ui','combat'].map(function(p){return BASE+'realistic/'+p+'.json?v=1';});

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
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.gain.value = sfxOn?1:0;
      var limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-14;limiter.knee.value=10;limiter.ratio.value=5;
      limiter.attack.value=.003;limiter.release.value=.12;
      sfxGain.connect(limiter);limiter.connect(master);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.5; musicGain.connect(master);
    }
    if (ctx.state === 'suspended') {var resume=ctx.resume();if(resume&&resume.catch)resume.catch(function(){});}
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
    if (!ensure()) return;
    fetchBanks().then(function(){Object.keys(bank).forEach(decode);});
  }
  // Never schedule stale audio after a scene is over. Cap simultaneous sources
  // on mobile, and avoid double-triggering the same event in adjacent frames.
  function sample(key, gain, rate, cooldown) {
    if(!sfxOn)return;
    try{
      if(!ensure())return;
      var now=performance.now();
      if(now-(last[key]??-Infinity)<(cooldown??65))return;
      last[key]=now;
      function start(buf){
        if(!buf||!sfxOn||ctx.state!=='running'||performance.now()-now>300)return;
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
  var S={
    click:function(){sample('click',.52,vary(),75);},
    card:function(){sample('card',.65,vary());},
    select:function(){sample('select',.6,vary());},
    dice:function(){sample('throw',.62,1);},
    rattle:function(){sample('rattle',.58,1);},
    step:function(){sample('step',.42,vary());},
    hoof:function(){sample('hoof',.53,vary(),100);},
    gallop:function(){sample('gallop',.62,vary(),300);},
    draw:function(){sample('draw',.55,vary());},
    swing:function(){sample('swing',.62,vary());},
    clash:function(){sample('clash',.78,vary());},
    block:function(){sample('block',.78,vary());},
    strike:function(){sample('strike',.75,vary());},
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
    horse:function(){sample('horse',.48,vary(),350);},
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
  function tone(f, dur, o) {
    o = o || {};
    var t0 = ctx.currentTime + (o.when || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    var v = o.gain == null ? 0.2 : o.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(o.dest || master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }

  // ---- music: one CC0 loop, streamed by an audio element so the whole file
  // is never decoded into memory. The synth loop covers a failed load. ----
  function startMusic() {
    if (musicFailed) { synthMusic(); return; }
    if (!musicEl) {
      musicEl = new Audio();
      musicEl.src = MUSIC_URL;
      musicEl.loop = true;
      musicEl.preload = 'auto';
      musicEl.volume = 0.45;
      musicEl.addEventListener('error', function () { musicFailed = true; if (musicOn) synthMusic(); });
    }
    var p = musicEl.play();
    if (p && p.catch) p.catch(function () { /* needs a user gesture; retried on unlock */ });
    stopSynthMusic();
  }
  function stopMusic() {
    if (musicEl) { try { musicEl.pause(); } catch (e) { /* optional */ } }
    stopSynthMusic();
  }
  function synthMusic() {
    if (musicTimer) return;
    try { if (!ensure()) return; } catch (e) { return; }
    musicTimer = setInterval(musicTick, 420);
  }
  function stopSynthMusic() { clearInterval(musicTimer); musicTimer = null; }

  var NOTES = [262, 294, 330, 392, 440, 523, 440, 392]; // gentle C-major pentatonic loop
  function musicTick() {
    if (!ctx || !musicOn || ctx.state !== 'running') return;
    var n = NOTES[step % NOTES.length];
    tone(n / 2, 0.5, { type: 'triangle', gain: 0.05, dest: musicGain });
    if (step % 4 === 0) tone(n / 4, 0.9, { type: 'sine', gain: 0.06, dest: musicGain });
    step++;
  }
  function applyMusic() {
    if (musicOn) { preload(); startMusic(); }
    else stopMusic();
  }

  window.Sound = Object.assign(S, {
    setSfx: function (v) {
      sfxOn=!!v;
      if(sfxGain)sfxGain.gain.value=sfxOn?1:0;
      if(!sfxOn){active.forEach(function(src){try{src.stop();}catch(e){}});active.clear();}
      else preload();
    },
    setMusic: function (v) { musicOn = !!v; applyMusic(); },
    // Lower the music while a duel plays, then bring it back.
    duck: function (on) {
      if (musicEl) { try { musicEl.volume = on ? 0.16 : 0.45; } catch (e) { /* optional */ } }
      try { if (musicGain) musicGain.gain.value = on ? 0.16 : 0.5; } catch (e) { /* optional */ }
    },
    unlock: function () { try { ensure(); preload(); if (musicOn) startMusic(); } catch (e) { /* optional */ } }
  });
})();
