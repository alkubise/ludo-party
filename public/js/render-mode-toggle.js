/* CROWNIX P04B - P12.2 RENDER CONTROL */
(() => {
    'use strict';

    if (window.CrownixRenderToggle) return;

    const root = document.documentElement;
    const getMode=window.CXDisplay.get;
    let changing=false;
    function notice(ar,en){
        const box=document.getElementById('toasts');
        if(!box)return;
        const item=document.createElement('div');
        item.className='toast';
        item.textContent=root.lang.startsWith('en')?en:ar;
        box.appendChild(item);
        if(document.querySelector('#king[open]') && item.showPopover){
            item.popover='manual';
            item.style.cssText='position:fixed;inset:auto 0 8%;margin:auto;max-width:88vw;text-align:center;pointer-events:none;background:#172331;color:#fff4d5;border:1px solid #d5b46a;border-radius:12px;padding:12px';
            item.showPopover();
        }
        setTimeout(()=>item.remove(),5500);
    }
    function blocked(){
        return changing||viewState().locked||!!window.cxDisplayBusy?.();
    }
    async function setMode(mode) {
        if(!['2d','3d'].includes(mode)||blocked())return getMode();
        if(mode===getMode())return window.CXDisplay.set(mode);
        if(window.CXDisplay.forced&&mode==='3d')return getMode();
        const change=window.CrownixBattleSetRenderMode||window.CrownixSetRenderMode;
        if(!change)return getMode();
        changing=true;
        try { await change(mode); }
        catch(err){console.error('CROWNIX display',err)}
        finally {
            changing=false;syncUI();
            if(mode==='3d'&&getMode()==='2d')notice('تعذّر تشغيل 3D الآن. يمكنك إعادة المحاولة من الإعدادات.','Could not start 3D. Try again in Settings.');
        }
        return getMode();
    }

    function viewState(reset=false) {
        const detail={available:false,locked:false,reset,done:false};
        window.dispatchEvent(new CustomEvent('cx:p05c-view',{detail}));
        return detail;
    }
    function syncUI() {
        const mode = getMode();
        const state=viewState();
        const reset=document.getElementById('cx-game-reset');
        if(reset){reset.hidden=mode==='2d'||!state.available;reset.disabled=state.locked}
        const locked=changing||state.locked||!!window.cxDisplayBusy?.();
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
            'justify-content:center;flex-wrap:wrap;' +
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

                if(!blocked()){group.closest("dialog")?.close();setMode(mode)}
            });

            group.appendChild(btn);
        });

        const reset=document.createElement('button');
        reset.type='button';reset.id='cx-game-reset';reset.textContent='↻';
        reset.setAttribute('aria-label','Reset view');reset.title='Reset view';
        reset.style.cssText='min-width:44px;min-height:44px;border:1px solid #806a40;border-radius:12px;background:#172331;color:#d5b46a;font-size:22px;touch-action:manipulation;';
        reset.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();viewState(true);group.closest("dialog")?.close();syncUI();});
        group.appendChild(reset);
        const slot=document.querySelector('#modal-settings .sheet h3');
        if(slot)slot.after(group);else game.append(group);
        group.hidden=!slot;
        document.addEventListener('cx:board-menu',e=>{
          const dialog=e.detail;
          group.hidden=false;
          dialog.prepend(group);
          dialog.addEventListener('close',()=>{
            if(slot)slot.after(group);else game.append(group);
            group.hidden=!slot;
          },{once:true});
          syncUI();
        });
        syncUI();
    }

    function init() {
        mount();
        if(!window.CXDisplay.forced&&!window.CXDisplay.internal){
            const menu=document.getElementById('king');
            const loader=document.getElementById('cx-loading');
            const observer=new MutationObserver(hint);
            function hint(){
                if(document.hidden||loader?.dataset.active==='true'||(menu&&(!menu.open||menu.dataset.page!=='home')))return;
                observer.disconnect();
                document.removeEventListener('visibilitychange',hint);
                if(getMode()==='2d')notice('بدأت اللعبة بوضع 2D. لتجربة الخرائط ثلاثية الأبعاد، اختر 3D من الإعدادات.','Started in 2D. Select 3D in Settings to try the 3D maps.');
            };
            for(const el of [menu,loader])if(el)observer.observe(el,{attributes:true,attributeFilter:['open','data-page','data-active']});
            document.addEventListener('visibilitychange',hint);
            hint();
        }
        setInterval(()=>{if(!document.hidden&&(document.body.dataset.screen==='game'||document.querySelector('#modal-settings:not([hidden])'))){syncUI()}},350);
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
