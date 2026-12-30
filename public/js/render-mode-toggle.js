/* CROWNIX P04B - P12.2 RENDER CONTROL */
(() => {
    'use strict';

    if (window.CrownixRenderToggle) return;

    const root = document.documentElement;
    const getMode=window.CXDisplay.get;
    let changing=false;
    function blocked(){
        return changing||viewState().locked||!!window.cxDisplayBusy?.();
    }
    async function setMode(mode) {
        if(!['2d','3d'].includes(mode)||blocked()||mode===getMode())return getMode();
        if(window.CXDisplay.forced&&mode==='3d')return getMode();
        const change=window.CrownixBattleSetRenderMode||window.CrownixSetRenderMode;
        if(!change)return getMode();
        changing=true;
        try { await change(mode); }
        catch(err){console.error('CROWNIX display',err)}
        finally {changing=false;syncUI();place()}
        return getMode();
    }

    function viewState(reset=false) {
        const detail={available:false,locked:false,reset,done:false};
        window.dispatchEvent(new CustomEvent('cx:p05c-view',{detail}));
        return detail;
    }
    function place() {
        const group=document.getElementById('cx-game-view-controls');
        const game=document.getElementById('screen-game');
        if(!group||!game||!game.getClientRects().length)return;
        const g=game.getBoundingClientRect(), r=group.getBoundingClientRect();
        if(!r.width||!g.width)return;
        const obstacles=[...game.querySelectorAll('.pod,.rm-pad,.dock,.game-bar,#pu-bar,.board-frame:not(.gl-board),#keep-scene button')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>e.getBoundingClientRect());
        const safe=window.CrownixViewport?.getState()?.safe||{}; const inset=Math.max(8,safe.left||0,safe.right||0,safe.top||0), maxX=Math.max(inset,g.width-r.width-inset), maxY=Math.max(inset,g.height-r.height-Math.max(inset,safe.bottom||0));
        const xs=[(g.width-r.width)/2,inset,maxX], ys=[inset,64,112,maxY-64,maxY].map(y=>Math.max(inset,Math.min(maxY,y)));
        let best=null;
        for(const y of ys)for(const raw of xs){const x=Math.max(inset,Math.min(maxX,raw));let score=0;for(const o of obstacles)score+=Math.max(0,Math.min(g.left+x+r.width,o.right)-Math.max(g.left+x,o.left))*Math.max(0,Math.min(g.top+y+r.height,o.bottom)-Math.max(g.top+y,o.top));if(!best||score<best.score)best={x,y,score};}
        if(best){group.style.left=`${best.x}px`;group.style.top=`${best.y}px`;}
    }
    function syncUI() {
        const mode = getMode();
        const state=viewState();
        const reset=document.getElementById('cx-game-reset');
        if(reset){reset.hidden=mode==='2d'||!state.available;reset.disabled=state.locked}
        const locked=changing||state.locked||!!window.cxDisplayBusy?.();
        for(const el of document.querySelectorAll('#cx-settings-mode [data-choice]')){
          el.disabled=locked||(el.dataset.choice==='3d'&&window.CXDisplay.forced);
          el.setAttribute('aria-pressed',String(el.dataset.choice===mode));
        }

        ['2d', '3d'].forEach(value => {
            const btn = document.getElementById('cx-game-' + value);
            if (!btn) return;

            btn.disabled=locked||(value==='3d'&&window.CXDisplay.forced);
            const active = mode === value;

            btn.setAttribute('aria-pressed', String(active));
            btn.style.background = active
                ? 'linear-gradient(#b68b44,#65431e)'
                : '#172331';

            btn.style.color = active ? '#fff4d5' : '#d5b46a';
            btn.style.borderColor = active ? '#ffe58f' : '#806a40';
        });
    }

    function mount() {
        const game = document.getElementById('screen-game');
        if (!game) return;

        document.getElementById('btn-g-render')?.remove();

        if (document.getElementById('cx-game-view-controls')) {
            syncUI();
            return;
        }

        const group = document.createElement('div');

        group.id = 'cx-game-view-controls';
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', 'Display Mode');

        group.style.cssText =
            'position:absolute;left:50%;top:16px;' +
            'z-index:80;display:flex;gap:4px;pointer-events:auto;';

        ['2d', '3d'].forEach(mode => {
            const btn = document.createElement('button');

            btn.type = 'button';
            btn.id = 'cx-game-' + mode;
            btn.textContent = mode.toUpperCase();

            btn.style.cssText =
                'min-width:44px;min-height:44px;' +
                'border:1px solid #d5b46a;' +
                'border-radius:12px;font-weight:900;' +
                'font-size:12px;cursor:pointer;' +
                'touch-action:manipulation;pointer-events:auto;';

            btn.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();

                if (window.Sound?.click) window.Sound.click();

                if(!viewState().locked)setMode(mode);
            });

            group.appendChild(btn);
        });

        const reset=document.createElement('button');
        reset.type='button';reset.id='cx-game-reset';reset.textContent='↻';
        reset.setAttribute('aria-label','Reset view');reset.title='Reset view';
        reset.style.cssText='min-width:44px;min-height:44px;border:1px solid #806a40;border-radius:12px;background:#172331;color:#d5b46a;font-size:22px;touch-action:manipulation;';
        reset.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();viewState(true);syncUI();});
        group.appendChild(reset);
        game.appendChild(group);
        syncUI();
    }

    function init() {
        mount();
        const slot=document.querySelector('#modal-settings .sheet h3');
        if(slot){
          const row=document.createElement('div');
          row.id='cx-settings-mode';row.className='set-row';
          row.textContent=document.documentElement.lang==='en'?'Board display':'عرض اللوحة';
          for(const mode of ['2d','3d']){
            const btn=document.createElement('button');btn.type='button';btn.dataset.choice=mode;
            btn.textContent=mode.toUpperCase();btn.onclick=()=>setMode(mode);row.append(btn);
          }
          slot.after(row);
        }
        syncUI();
        window.addEventListener('crownix:viewport-change',place);
        setInterval(()=>{if(!document.hidden&&(document.body.dataset.screen==='game'||document.querySelector('#modal-settings:not([hidden])'))){syncUI();place()}},350);
        new MutationObserver(syncUI).observe(root, {
            attributes: true,
            attributeFilter: ['data-cx-orientation']
        });

        window.addEventListener('resize', syncUI);
        window.addEventListener('orientationchange', syncUI);
        window.addEventListener('pageshow', mount);
        window.addEventListener('storage', syncUI);
    }

    window.CrownixRenderToggle = Object.freeze({
        getMode,
        setMode,
        toggle: () => setMode(getMode() === '3d' ? '2d' : '3d')
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, {
            once: true
        });
    } else {
        init();
    }
})();