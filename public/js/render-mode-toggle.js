/* CROWNIX P04B - LINK EXISTING ORIENTATION CONTROLS */
(() => {
    'use strict';

    if (window.CrownixRenderToggle) return;

    const root = document.documentElement;
    const KEY = 'crownix.orientation';

    function getMode() {
        const controller = window.CrownixLandscapeLock;

        if (controller && typeof controller.getMode === 'function') {
            return controller.getMode() === 'portrait' ? '2d' : '3d';
        }

        try {
            return localStorage.getItem(KEY) === 'portrait' ? '2d' : '3d';
        } catch (_) {
            return '3d';
        }
    }

    function setMode(mode) {
        const next = mode === '2d' ? '2d' : '3d';
        const controller = window.CrownixLandscapeLock;

        if (!controller || typeof controller.setMode !== 'function') {
            console.error('[CROWNIX] Orientation controller unavailable');
            return getMode();
        }

        controller.setMode(
            next === '2d' ? 'portrait' : 'landscape',
            true
        );

        syncUI();
        return next;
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
        const obstacles=[...game.querySelectorAll('.pod,.rm-pad,.dock,.game-bar,#pu-bar')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>e.getBoundingClientRect());
        const inset=16, maxX=Math.max(inset,g.width-r.width-inset), maxY=Math.max(inset,g.height-r.height-inset);
        const xs=[(g.width-r.width)/2,inset,maxX], ys=[inset,64,112,maxY-64,maxY].map(y=>Math.max(inset,Math.min(maxY,y)));
        let best=null;
        for(const y of ys)for(const raw of xs){const x=Math.max(inset,Math.min(maxX,raw));let score=0;for(const o of obstacles)score+=Math.max(0,Math.min(g.left+x+r.width,o.right)-Math.max(g.left+x,o.left))*Math.max(0,Math.min(g.top+y+r.height,o.bottom)-Math.max(g.top+y,o.top));if(!best||score<best.score)best={x,y,score};}
        if(best){group.style.left=`${best.x}px`;group.style.top=`${best.y}px`;}
    }
    function syncUI() {
        const mode = getMode();
        const state=viewState();
        const reset=document.getElementById('cx-game-reset');
        if(reset)reset.disabled=!state.available||state.locked;

        ['2d', '3d'].forEach(value => {
            const btn = document.getElementById('cx-game-' + value);
            if (!btn) return;

            btn.disabled=state.locked;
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
        setInterval(()=>{syncUI();place();},350);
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