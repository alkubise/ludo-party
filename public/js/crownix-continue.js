/* CX_SMART_CONTINUE_111462 */
(function(){
  'use strict';

  const validSession=(key)=>{
    try{
      const s=JSON.parse(localStorage.getItem(key)
        ||sessionStorage.getItem(key)||'null');
      return !!(s && typeof s.code==='string'
        && typeof s.pid==='string'
        && s.code && s.pid);
    }catch{return false;}
  };

  function init(){
    if(document.getElementById('cx-continue-match'))return;

    const panel=document.createElement('div');
    panel.id='cx-continue-match';
    panel.hidden=true;

    Object.assign(panel.style,{
      position:'fixed',
      left:'50%',
      transform:'translateX(-50%)',
      bottom:'calc(env(safe-area-inset-bottom, 0px) + 92px)',
      width:'min(88vw, 340px)',
      zIndex:'1000',
      display:'none',
      flexDirection:'column',
      gap:'6px'
    });

    const entries=[
      {
        key:'ludo.session',
        ar:'استكمال مباراة Classic',
        en:'Continue Classic',
        run:()=>window.dispatchEvent(
          new Event('crownix:continue-classic')
        )
      },
      {
        key:'ludo.battle.session',
        ar:'استكمال مباراة Battle',
        en:'Continue Battle',
        run:()=>location.assign('/battle.html')
      }
    ];

    for(const item of entries){
      const button=document.createElement('button');
      button.type='button';
      button.className='btn primary';
      Object.assign(button.style,{
        width:'100%',
        minHeight:'44px',
        border:'1px solid #c5a05b',
        borderRadius:'10px',
        background:'#302416',
        color:'#f6d58e',
        fontWeight:'700',
        boxShadow:'0 3px 12px #0006'
      });
      button.addEventListener('click',item.run);
      panel.appendChild(button);
      item.button=button;
    }

    document.body.appendChild(panel);

    function refresh(){
      const menu=document.getElementById('screen-menu');
      const native=document.getElementById('cx-native');
      const screen=document.body.dataset.screen;

      const menuVisible=(!screen || screen==='menu') &&
        (menu?.classList.contains('active') ||
         native?.dataset.active==='true');

      const english=document.documentElement.lang
        .toLowerCase().startsWith('en');

      let available=false;

      for(const item of entries){
        const exists=validSession(item.key);
        item.button.hidden=!exists;
        item.button.style.display=exists?'block':'none';
        item.button.textContent=english?item.en:item.ar;
        available=available||exists;
      }

      panel.hidden=!(menuVisible&&available);
      panel.style.display=panel.hidden?'none':'flex';
    }

    const observer=new MutationObserver(refresh);

    observer.observe(document.body,{
      attributes:true,
      attributeFilter:['data-screen','class']
    });

    for(const id of ['screen-menu','cx-native']){
      const el=document.getElementById(id);
      if(el)observer.observe(el,{
        attributes:true,
        attributeFilter:['class','data-active','hidden']
      });
    }

    observer.observe(document.documentElement,{
      attributes:true,
      attributeFilter:['lang']
    });

    window.addEventListener('storage',refresh);
    window.addEventListener('focus',refresh);
    window.addEventListener('pageshow',refresh);
    document.addEventListener('visibilitychange',refresh);

    refresh();
  }

  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',init,{
      once:true
    });
  }else init();
})();