/* CROWNIX LANDSCAPE LOCK V1 */
(() => {
    'use strict';

    if (window.CrownixLandscapeLock) return;

    const mobile =
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' &&
         navigator.maxTouchPoints > 1);

    if (!mobile) return;

    const portrait = matchMedia('(orientation: portrait)');
    const root = document.documentElement;

    let overlay = null;
    let pending = false;

    function createOverlay() {
        if (overlay || !document.body) return;

        overlay = document.createElement('div');
        overlay.id = 'cx-landscape-lock-v1';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');

        const panel = document.createElement('div');
        panel.style.cssText =
            'max-width:340px;padding:24px;text-align:center';

        const icon = document.createElement('div');
        icon.textContent = '\uD83D\uDCF1';
        icon.style.cssText =
            'font-size:64px;transform:rotate(90deg);margin-bottom:24px';

        const title = document.createElement('h2');
        title.dataset.cxLockTitle = '1';

        const description = document.createElement('p');
        description.dataset.cxLockDescription = '1';
        description.style.cssText =
            'line-height:1.8;opacity:.85;margin:16px 0';

        const button = document.createElement('button');
        button.dataset.cxLockButton = '1';
        button.type = 'button';

        button.style.cssText =
            'min-height:48px;padding:12px 24px;' +
            'border:1px solid #e5c17b;border-radius:12px;' +
            'background:linear-gradient(#b68b44,#65431e);' +
            'color:#fff4d5;font-size:16px;font-weight:700;' +
            'cursor:pointer';

        button.addEventListener('click', () => {
            lockLandscape(true);
        });

        panel.append(icon, title, description, button);
        overlay.appendChild(panel);

        overlay.style.cssText =
            'position:fixed;inset:0;z-index:2147483647;' +
            'background:radial-gradient(ellipse,#302419,#100c09);' +
            'color:#f6d99a;display:none;align-items:center;' +
            'justify-content:center;touch-action:manipulation;' +
            'font-family:system-ui,sans-serif;' +
            'box-sizing:border-box;padding:16px;' +
            'overscroll-behavior:none';

        document.body.appendChild(overlay);
    }

    function updateLanguage() {
        if (!overlay) return;

        const english = root.lang.toLowerCase().startsWith('en');

        overlay.dir = english ? 'ltr' : 'rtl';

        overlay.querySelector('[data-cx-lock-title]').textContent =
            english
            ? 'Rotate your device'
            : '\u0623\u062f\u0631 \u0647\u0627\u062a\u0641\u0643';

        overlay.querySelector('[data-cx-lock-description]').textContent =
            english
            ? 'CROWNIX is played in landscape mode.'
            : '\u0644\u0639\u0628\u0629 CROWNIX \u062a\u0639\u0645\u0644 \u0628\u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0623\u0641\u0642\u064a \u0641\u0642\u0637';

        overlay.querySelector('[data-cx-lock-button]').textContent =
            english
            ? 'Enter landscape mode'
            : '\u062a\u0634\u063a\u064a\u0644 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0623\u0641\u0642\u064a';
    }

    function refresh() {
        createOverlay();
        if (!overlay) return;

        updateLanguage();

        const blocked = portrait.matches;

        overlay.style.display = blocked ? 'flex' : 'none';

        root.dataset.cxLandscapeLock =
            blocked ? 'portrait-blocked' : 'landscape-ready';

        if (blocked && overlay.showModal && !overlay.open) {
            overlay.showModal();
        }
    }

    async function lockLandscape(userGesture = false) {
        if (pending) return false;
        pending = true;

        try {
            const orientation = screen.orientation;

            if (!orientation ||
                typeof orientation.lock !== 'function') {
                return false;
            }

            if (userGesture &&
                !document.fullscreenElement &&
                root.requestFullscreen) {

                try {
                    await root.requestFullscreen();
                } catch (_) {
                    // Manual rotation remains available.
                }
            }

            await orientation.lock('landscape');
            return true;

        } catch (_) {
            return false;

        } finally {
            pending = false;
            refresh();
        }
    }

    function recover() {
        refresh();
        if (!document.hidden) lockLandscape(false);
    }

    function init() {
        refresh();
        lockLandscape(false);

        if (portrait.addEventListener) {
            portrait.addEventListener('change', recover);
        } else if (portrait.addListener) {
            portrait.addListener(recover);
        }

        window.addEventListener('orientationchange', refresh);
        window.addEventListener('resize', refresh);
        window.addEventListener('pageshow', recover);

        document.addEventListener('fullscreenchange', refresh);
        document.addEventListener('visibilitychange', recover);

        new MutationObserver(updateLanguage).observe(root, {
            attributes: true,
            attributeFilter: ['lang']
        });
    }

    window.CrownixLandscapeLock = {
        version: '1.0.0',
        lock: lockLandscape,
        refresh,
        status: () => ({
            mobile,
            portrait: portrait.matches,
            fullscreen: Boolean(document.fullscreenElement),
            lockSupported:
                typeof screen.orientation?.lock === 'function',
            state: root.dataset.cxLandscapeLock
        })
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, {
            once: true
        });
    } else {
        init();
    }
})();