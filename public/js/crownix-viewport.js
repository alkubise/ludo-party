/* CX_DYNAMIC_VIEWPORT_11152 */
(function(){
  'use strict';

  if(window.CrownixViewport)return;

  const root=document.documentElement;
  const vv=window.visualViewport;
  const standalone=matchMedia('(display-mode: standalone)');
  const portrait=matchMedia('(orientation: portrait)');

  let frame=0;
  let state=null;
  let signature='';
  let probe=null;

  function safeArea(){
    if(!probe)return {top:0,right:0,bottom:0,left:0};

    const css=getComputedStyle(probe);

    return {
      top:parseFloat(css.paddingTop)||0,
      right:parseFloat(css.paddingRight)||0,
      bottom:parseFloat(css.paddingBottom)||0,
      left:parseFloat(css.paddingLeft)||0
    };
  }

  function measure(){
    frame=0;

    if(document.hidden)return;

    const layoutWidth=root.clientWidth||innerWidth;
    const layoutHeight=root.clientHeight||innerHeight;

    const width=Math.max(1,Math.round(vv?.width||innerWidth));
    const height=Math.max(1,Math.round(vv?.height||innerHeight));
    const scale=vv?.scale||1;
    const safe=safeArea();
    const usableWidth=Math.max(0,width-safe.left-safe.right);
    const usableHeight=Math.max(0,height-safe.top-safe.bottom);

    const active=document.activeElement;
    const editing=!!active?.matches(
      'input,textarea,[contenteditable="true"]'
    );

    const keyboardLikely=
      editing &&
      Math.abs(scale-1)<0.05 &&
      layoutHeight-height>120;

    const next={
      width,
      height,
      usableWidth,
      usableHeight,
      aspectRatio:usableWidth/Math.max(1,usableHeight),
      layoutWidth,
      layoutHeight,
      offsetTop:Math.round(vv?.offsetTop||0),
      offsetLeft:Math.round(vv?.offsetLeft||0),
      dpr:devicePixelRatio||1,
      scale,
      safe,
      orientation:portrait.matches
        ?'portrait':'landscape',
      standalone:standalone.matches ||
        navigator.standalone===true,
      keyboardLikely,
      visualViewport:!!vv
    };

    const key=JSON.stringify(next);

    if(key===signature)return;

    signature=key;
    state=next;

    const values={
      '--cx-board-edge':Math.max(1,Math.floor(Math.min(usableWidth,usableHeight*(width>height ? .72:.69)))),
      '--cx-usable-width':usableWidth,
      '--cx-usable-height':usableHeight,
      '--cx-live-width':width,
      '--cx-live-height':height,
      '--cx-layout-width':layoutWidth,
      '--cx-layout-height':layoutHeight,
      '--cx-live-offset-top':next.offsetTop,
      '--cx-live-offset-left':next.offsetLeft,
      '--cx-live-safe-top':safe.top,
      '--cx-live-safe-right':safe.right,
      '--cx-live-safe-bottom':safe.bottom,
      '--cx-live-safe-left':safe.left
    };

    for(const [name,value] of Object.entries(values)){
      root.style.setProperty(name,value+'px');
    }

    root.dataset.cxOrientation=next.orientation;
    root.dataset.cxStandalone=String(next.standalone);
    root.dataset.cxKeyboard=String(keyboardLikely);

    window.dispatchEvent(new CustomEvent(
      'crownix:viewport-change',
      {detail:structuredCopy(next)}
    ));
  }

  function structuredCopy(value){
    return JSON.parse(JSON.stringify(value));
  }

  function schedule(){
    if(frame||document.hidden)return;
    frame=requestAnimationFrame(measure);
  }

  function init(){
    probe=document.createElement('div');

    probe.setAttribute('aria-hidden','true');

    probe.style.cssText=[
      'position:fixed',
      'width:0',
      'height:0',
      'visibility:hidden',
      'pointer-events:none',
      'padding-top:env(safe-area-inset-top,0px)',
      'padding-right:env(safe-area-inset-right,0px)',
      'padding-bottom:env(safe-area-inset-bottom,0px)',
      'padding-left:env(safe-area-inset-left,0px)'
    ].join(';');

    document.body.appendChild(probe);

    window.addEventListener('resize',schedule,{passive:true});
    window.addEventListener('orientationchange',schedule,{passive:true});
    window.addEventListener('pageshow',schedule);

    document.addEventListener('visibilitychange',schedule);
    document.addEventListener('focusin',schedule);
    document.addEventListener('focusout',schedule);

    vv?.addEventListener('resize',schedule,{passive:true});
    vv?.addEventListener('scroll',schedule,{passive:true});

    for(const media of [standalone,portrait]){
      if(media.addEventListener){
        media.addEventListener('change',schedule);
      }else if(media.addListener){
        media.addListener(schedule);
      }
    }

    schedule();
  }

  window.CrownixViewport=Object.freeze({
    getState:()=>state?structuredCopy(state):null,
    refresh:schedule,
    version:'P12.1'
  });

  if(document.readyState==='loading'){
    document.addEventListener(
      'DOMContentLoaded',init,{once:true}
    );
  }else{
    init();
  }
})();