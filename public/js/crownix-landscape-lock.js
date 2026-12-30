/* CROWNIX ORIENTATION CONTROLLER V2 (LANDSCAPE / PORTRAIT TOGGLE) */
(() => {
    'use strict';

    if (window.CrownixLandscapeLock && window.CrownixLandscapeLock.version === '2.0.0') return;

    const STORAGE_KEY = 'crownix.orientation';
    const root = document.documentElement;
    const mobile =
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const portraitMQ = matchMedia('(orientation: portrait)');

    let overlay = null;
    let pending = false;

    function getMode() {
        try {
            const v = localStorage.getItem(STORAGE_KEY);
            if (v === 'portrait' || v === 'landscape') return v;
        } catch (_) {}
        return 'landscape';
    }

    function isEnglish() {
        try {
            const p = JSON.parse(localStorage.getItem('ludo.prefs') || '{}');
            if (p.lang === 'en') return true;
            if (p.lang === 'ar') return false;
        } catch (_) {}
        return (root.lang || '').toLowerCase().startsWith('en');
    }

    function tr() {
        if (isEnglish()) {
            return {
                label: 'Display Mode',
                landscape: 'Landscape',
                portrait: 'Portrait',
                rotateToLand: 'Rotate to Landscape',
                rotateToPort: 'Rotate to Portrait',
                descLand: 'Selected mode is Landscape. Rotate your device or switch to Portrait.',
                descPort: 'Selected mode is Portrait. Rotate your device or switch to Landscape.',
                enterLand: 'Enter Landscape Mode',
                enterPort: 'Enter Portrait Mode',
                switchToPort: 'Switch to Portrait',
                switchToLand: 'Switch to Landscape'
            };
        }
        return {
            label: 'وضع العرض',
            landscape: 'أفقي',
            portrait: 'عمودي',
            rotateToLand: 'أدر هاتفك للوضع الأفقي',
            rotateToPort: 'أدر هاتفك للوضع العمودي',
            descLand: 'تم اختيار الوضع الأفقي. أدر هاتفك أو بدّل إلى الوضع العمودي.',
            descPort: 'تم اختيار الوضع العمودي. أدر هاتفك أو بدّل إلى الوضع الأفقي.',
            enterLand: 'تفعيل الوضع الأفقي',
            enterPort: 'تفعيل الوضع العمودي',
            switchToPort: 'التبديل للوضع العمودي',
            switchToLand: 'التبديل للوضع الأفقي'
        };
    }

    function createOverlay() {
        if (!mobile || overlay || !document.body) return;

        overlay = document.createElement('div');
        overlay.id = 'cx-landscape-lock-v1';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');

        const panel = document.createElement('div');
        panel.style.cssText = 'max-width:340px;padding:24px;text-align:center';

        const icon = document.createElement('div');
        icon.dataset.cxLockIcon = '1';
        icon.textContent = '\uD83D\uDCF1';
        icon.style.cssText = 'font-size:64px;margin-bottom:20px;transition:transform .25s ease';

        const title = document.createElement('h2');
        title.dataset.cxLockTitle = '1';

        const description = document.createElement('p');
        description.dataset.cxLockDescription = '1';
        description.style.cssText = 'line-height:1.7;opacity:.88;margin:14px 0 20px';

        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;flex-direction:column;gap:10px;align-items:stretch';

        const lockBtn = document.createElement('button');
        lockBtn.dataset.cxLockButton = '1';
        lockBtn.type = 'button';
        lockBtn.style.cssText =
            'min-height:46px;padding:10px 20px;border:1px solid #e5c17b;border-radius:12px;' +
            'background:linear-gradient(#b68b44,#65431e);color:#fff4d5;font-size:15px;font-weight:700;cursor:pointer';
        lockBtn.addEventListener('click', () => {
            lockOrientation(getMode(), true);
        });

        const switchBtn = document.createElement('button');
        switchBtn.dataset.cxSwitchButton = '1';
        switchBtn.type = 'button';
        switchBtn.style.cssText =
            'min-height:42px;padding:8px 18px;border:1px solid rgba(229,193,123,.45);border-radius:12px;' +
            'background:rgba(255,255,255,.07);color:#f6d99a;font-size:14px;font-weight:700;cursor:pointer';
        switchBtn.addEventListener('click', () => {
            setMode(getMode() === 'landscape' ? 'portrait' : 'landscape', true);
        });

        actions.append(lockBtn, switchBtn);
        panel.append(icon, title, description, actions);
        overlay.appendChild(panel);

        overlay.style.cssText =
            'position:fixed;inset:0;z-index:2147483647;' +
            'background:radial-gradient(ellipse,#1f2838,#0d1116);' +
            'color:#f6d99a;display:none;align-items:center;justify-content:center;' +
            'touch-action:manipulation;font-family:system-ui,sans-serif;' +
            'box-sizing:border-box;padding:16px;overscroll-behavior:none';

        document.body.appendChild(overlay);
    }

    function updateOverlayText() {
        if (!overlay) return;
        const mode = getMode();
        const t = tr();
        overlay.dir = isEnglish() ? 'ltr' : 'rtl';
        overlay.querySelector('[data-cx-lock-icon]').style.transform =
            mode === 'landscape' ? 'rotate(90deg)' : 'rotate(0deg)';
        overlay.querySelector('[data-cx-lock-title]').textContent =
            mode === 'landscape' ? t.rotateToLand : t.rotateToPort;
        overlay.querySelector('[data-cx-lock-description]').textContent =
            mode === 'landscape' ? t.descLand : t.descPort;
        overlay.querySelector('[data-cx-lock-button]').textContent =
            mode === 'landscape' ? t.enterLand : t.enterPort;
        overlay.querySelector('[data-cx-switch-button]').textContent =
            mode === 'landscape' ? t.switchToPort : t.switchToLand;
    }

    function ensureSettingsControl() {
        const modal = document.getElementById('modal-settings');
        if (!modal) return;
        const sheet = modal.querySelector('.sheet');
        if (!sheet) return;

        let row = document.getElementById('cx-orient-row');
        if (!row) {
            row = document.createElement('div');
            row.className = 'set-row';
            row.id = 'cx-orient-row';
            row.innerHTML =
                '<span id="cx-orient-label"></span>' +
                '<div class="seg" id="seg-orient">' +
                  '<button type="button" id="orient-landscape" data-orient="landscape"></button>' +
                  '<button type="button" id="orient-portrait" data-orient="portrait"></button>' +
                '</div>';

            const langRow = document.getElementById('lang-ar')?.closest('.set-row');
            if (langRow && langRow.parentNode === sheet) {
                langRow.insertAdjacentElement('afterend', row);
            } else {
                const h3 = sheet.querySelector('h3');
                if (h3) h3.insertAdjacentElement('afterend', row);
                else sheet.prepend(row);
            }

            row.querySelectorAll('button[data-orient]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (window.Sound?.click) window.Sound.click();
                    setMode(btn.dataset.orient, true);
                });
            });
        }
        syncUIControls();
    }

    function ensureMenuQuickButton() {
        const hud = document.querySelector('#screen-menu .cx-currencies');
        if (!hud || document.getElementById('btn-toggle-orient')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btn-toggle-orient';
        btn.className = 'cx-pill cx-pill--orient';
        btn.addEventListener('click', () => {
            if (window.Sound?.click) window.Sound.click();
            setMode(getMode() === 'landscape' ? 'portrait' : 'landscape', true);
        });
        hud.appendChild(btn);
        syncUIControls();
    }

    function syncUIControls() {
        const mode = getMode();
        const t = tr();

        const lbl = document.getElementById('cx-orient-label');
        if (lbl) lbl.textContent = t.label;

        const bLand = document.getElementById('orient-landscape');
        const bPort = document.getElementById('orient-portrait');
        if (bLand) {
            bLand.textContent = t.landscape;
            bLand.classList.toggle('on', mode === 'landscape');
            bLand.classList.toggle('active', mode === 'landscape');
            bLand.setAttribute('aria-pressed', String(mode === 'landscape'));
        }
        if (bPort) {
            bPort.textContent = t.portrait;
            bPort.classList.toggle('on', mode === 'portrait');
            bPort.classList.toggle('active', mode === 'portrait');
            bPort.setAttribute('aria-pressed', String(mode === 'portrait'));
        }

        const quickBtn = document.getElementById('btn-toggle-orient');
        if (quickBtn) {
            quickBtn.textContent = mode === 'landscape' ? ('\uD83D\uDCF1 ' + t.portrait) : ('\uD83D\uDDA5\uFE0F ' + t.landscape);
            quickBtn.title = t.label;
            quickBtn.setAttribute('aria-label', t.label);
        }
    }

    function notifyResize() {
        requestAnimationFrame(() => {
            window.dispatchEvent(new Event('resize'));
            setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
        });
    }

    function refresh() {
        const mode = getMode();
        if (root.dataset.cxOrientation !== mode) {
            root.dataset.cxOrientation = mode;
        }

        ensureSettingsControl();
        // CX_P04: orientation remains in settings.
        syncUIControls();

        if (!mobile) {
            root.dataset.cxLandscapeLock = mode + '-desktop';
            return;
        }

        createOverlay();
        if (!overlay) return;
        updateOverlayText();

        const isPort = portraitMQ.matches;
        const blocked = (mode === 'landscape' && isPort) || (mode === 'portrait' && !isPort);
        overlay.style.display = blocked ? 'flex' : 'none';
        root.dataset.cxLandscapeLock = blocked ? (mode + '-waiting-rotate') : (mode + '-ready');
    }

    async function lockOrientation(targetMode, userGesture = false) {
        if (!mobile || pending) return false;
        const mode = targetMode === 'portrait' ? 'portrait' : 'landscape';
        pending = true;
        try {
            const orientation = screen.orientation;
            if (!orientation || typeof orientation.lock !== 'function') return false;

            if (userGesture && !document.fullscreenElement && root.requestFullscreen) {
                try { await root.requestFullscreen(); } catch (_) {}
            }

            await orientation.lock(mode);
            return true;
        } catch (_) {
            return false;
        } finally {
            pending = false;
            refresh();
            notifyResize();
        }
    }

    function setMode(mode, userGesture = false) {
        const next = mode === 'portrait' ? 'portrait' : 'landscape';
        try { localStorage.setItem(STORAGE_KEY, next); } catch (_) {}
        root.dataset.cxOrientation = next;
        refresh();
        notifyResize();
        if (mobile) lockOrientation(next, userGesture);
        return next;
    }

    function recover() {
        refresh();
        if (mobile && !document.hidden) lockOrientation(getMode(), false);
    }

    function init() {
        root.dataset.cxOrientation = getMode();
        refresh();
        if (mobile) lockOrientation(getMode(), false);

        if (portraitMQ.addEventListener) portraitMQ.addEventListener('change', recover);
        else if (portraitMQ.addListener) portraitMQ.addListener(recover);

        window.addEventListener('orientationchange', refresh);
        window.addEventListener('resize', refresh);
        window.addEventListener('pageshow', recover);
        document.addEventListener('fullscreenchange', refresh);
        document.addEventListener('visibilitychange', recover);

        new MutationObserver(() => {
            syncUIControls();
            updateOverlayText();
        }).observe(root, { attributes: true, attributeFilter: ['lang'] });
    }

    window.CrownixLandscapeLock = {
        version: '2.0.0',
        getMode,
        setMode,
        toggle: () => setMode(getMode() === 'landscape' ? 'portrait' : 'landscape', true),
        lock: (userGesture) => lockOrientation(getMode(), userGesture),
        refresh,
        status: () => ({
            mobile,
            mode: getMode(),
            portrait: portraitMQ.matches,
            fullscreen: Boolean(document.fullscreenElement),
            lockSupported: typeof screen.orientation?.lock === 'function',
            state: root.dataset.cxLandscapeLock
        })
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
