/* CX_SMART_BACK_FINAL_11149 */
(function(){
  'use strict';

  if(window.__cxBackGuardInstalled)return;
  window.__cxBackGuardInstalled=true;

  const key='cxMatchBackGuard';
  let leaving=false;

  function inMatch(){
    return document.body?.dataset.screen==='game' &&
      document.getElementById('screen-game')
        ?.classList.contains('active');
  }

  function arm(){
    if(!inMatch()||leaving)return;
    if(history.state?.[key]===true)return;

    try{
      history.pushState({
        ...(history.state||{}),
        [key]:true
      },'',location.href);
    }catch(e){
      console.warn('[CROWNIX] Back guard:',e);
    }
  }

  function confirmExit(){
    const english=
      document.documentElement.lang
        .toLowerCase().startsWith('en');

    return window.confirm(english
      ?'Exit temporarily? You can resume your match later.'
      :'هل تريد الخروج مؤقتاً؟ يمكنك استكمال المباراة لاحقاً.');
  }

  window.addEventListener('popstate',()=>{
    if(leaving||!inMatch())return;

    if(!confirmExit()){
      arm();
      return;
    }

    leaving=true;

    // Do not emit room:leave or battle:leave-room.
    location.replace('/?resume=manual');
  });

  function init(){
    const observer=new MutationObserver(arm);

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

    window.addEventListener('pageshow',arm);
    arm();
  }

  if(document.readyState==='loading'){
    document.addEventListener(
      'DOMContentLoaded',init,{once:true}
    );
  }else{
    init();
  }
})();